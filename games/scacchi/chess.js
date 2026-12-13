/* The rules of chess. Used by the page and by the computer player (worker.js), so it is written to be fast.
   Squares are rank*16 + file (a1 = 0, h8 = 119): off the board whenever sq & 0x88. Pieces are 1 to 6, +8 when black.
   A move is one number: from, to, piece taken, promotion, and a flag (1 en passant, 2 castling, 3 double pawn step). */
self.Chess = (() => {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, NONE = 127;
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const CH = '.PNBRQK..pnbrqk';
  const STEP = {[N]: [33, 31, 18, 14, -33, -31, -18, -14], [B]: [17, 15, -17, -15], [R]: [16, 1, -16, -1], [Q]: [17, 15, -17, -15, 16, 1, -16, -1], [K]: [17, 15, -17, -15, 16, 1, -16, -1]};
  const from = m => m & 127, to = m => m >> 7 & 127, taken = m => m >> 14 & 15, promo = m => m >> 18 & 7, flag = m => m >> 21 & 3;
  const mk = (f, t, c, p, g) => f | t << 7 | c << 14 | p << 18 | g << 21;
  const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1), square = n => n.charCodeAt(0) - 97 + (n.charCodeAt(1) - 49) * 16;
  const uci = m => name(from(m)) + name(to(m)) + ['', '', 'n', 'b', 'r', 'q'][promo(m)];

  // fixed random numbers, so the same position has the same key everywhere
  let seed = 0x2545F491; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = Int32Array.from({length: 16 * 128}, rnd), Z2 = Int32Array.from({length: 16 * 128}, rnd);
  const C1 = Int32Array.from({length: 16}, rnd), C2 = Int32Array.from({length: 16}, rnd), E1 = Int32Array.from({length: 128}, rnd), E2 = Int32Array.from({length: 128}, rnd), S1 = rnd(), S2 = rnd();
  // what is left of the castling rights when a piece leaves or reaches a square
  const KEEP = new Uint8Array(128).fill(15); KEEP[0] = 13; KEEP[7] = 14; KEEP[4] = 12; KEEP[112] = 7; KEEP[119] = 11; KEEP[116] = 3;

  // worth of the pieces and of their squares, for the middlegame and the endgame. White's point of view, rank 8 first
  const VAL_MG = [0, 88, 325, 340, 480, 980, 0], VAL_EG = [0, 112, 300, 318, 535, 960, 0], PHASE = [0, 0, 1, 1, 2, 4, 0];
  const T = {
    [P]: ['0 0 0 0 0 0 0 0 70 74 74 78 78 74 74 70 18 24 32 40 40 32 24 18 4 8 12 30 30 10 6 4 -2 0 10 26 26 2 -2 -4 0 -2 2 8 8 -4 2 2 0 4 4 -18 -18 10 8 0 0 0 0 0 0 0 0 0',
          '0 0 0 0 0 0 0 0 110 106 98 92 92 98 106 110 60 58 48 42 42 48 58 60 26 22 14 8 8 14 22 26 10 8 2 -2 -2 2 8 10 2 4 0 2 2 0 4 2 8 8 6 8 8 4 4 4 0 0 0 0 0 0 0 0'],
    [N]: ['-90 -45 -28 -20 -20 -28 -45 -90 -38 -18 12 14 14 12 -18 -38 -16 14 28 38 38 28 14 -16 -6 10 24 36 36 24 10 -6 -10 6 18 24 24 18 6 -10 -20 2 14 14 14 16 2 -20 -30 -18 0 6 6 0 -18 -30 -70 -24 -26 -18 -18 -26 -24 -70',
          '-60 -36 -18 -14 -14 -18 -36 -60 -30 -12 -6 4 4 -6 -12 -30 -18 -4 12 18 18 12 -4 -18 -10 4 20 26 26 20 4 -10 -12 0 18 24 24 18 0 -12 -20 -4 4 16 16 4 -4 -20 -32 -16 -6 0 0 -6 -16 -32 -46 -36 -20 -14 -14 -20 -36 -46'],
    [B]: ['-24 -10 -20 -20 -20 -20 -10 -24 -18 4 -4 -8 -8 -4 4 -18 -6 14 18 18 18 18 14 -6 -4 6 16 30 30 16 6 -4 -2 10 12 24 24 12 10 -2 2 14 14 12 12 14 14 2 4 18 10 4 4 10 20 4 -22 -4 -12 -10 -10 -12 -4 -22',
          '-14 -12 -8 -6 -6 -8 -12 -14 -8 -2 0 -4 -4 0 -2 -8 0 0 4 2 2 4 0 0 -2 6 10 10 10 10 6 -2 -4 4 10 12 12 10 4 -4 -8 0 6 8 8 6 0 -8 -10 -8 -4 0 0 -4 -8 -12 -18 -10 -14 -6 -6 -14 -10 -18'],
    [R]: ['14 18 14 20 20 14 18 14 14 18 30 34 34 30 18 14 -4 8 12 16 16 12 8 -4 -14 -6 4 10 10 4 -6 -14 -22 -14 -8 0 0 -8 -12 -20 -26 -14 -10 -6 -6 -4 -10 -24 -28 -12 -10 -4 -4 0 -10 -36 -12 -8 4 12 12 8 -18 -14',
          '12 12 14 12 12 14 12 12 12 14 12 8 8 12 14 12 8 8 6 4 4 6 8 8 6 6 8 4 4 6 4 4 4 4 6 2 2 0 0 -2 -2 0 -4 -2 -2 -6 -4 -8 -4 -6 -2 0 0 -6 -6 -4 -6 2 2 0 0 -2 0 -10'],
    [Q]: ['-16 0 12 16 16 16 14 10 -18 -28 -2 0 -4 24 14 22 -10 -8 4 10 18 30 26 28 -16 -16 -8 -8 0 8 2 4 -6 -14 -6 -6 -2 0 4 0 -10 2 -4 -2 -2 4 10 4 -18 -4 8 4 8 10 -2 0 -2 -10 -4 8 -8 -14 -18 -28',
          '-6 12 16 20 20 16 12 10 -12 14 24 30 36 24 20 2 -14 6 12 34 34 26 16 8 2 16 20 32 38 30 36 26 -10 20 16 32 26 26 28 18 -12 -16 12 6 8 14 10 6 -16 -18 -20 -12 -12 -18 -24 -22 -24 -20 -16 -28 -8 -24 -16 -30'],
    [K]: ['-60 -30 -30 -40 -40 -30 -30 -60 -40 -30 -34 -44 -44 -34 -30 -40 -36 -30 -38 -50 -50 -38 -30 -36 -40 -34 -42 -56 -56 -42 -34 -40 -44 -34 -42 -54 -54 -42 -36 -46 -20 -16 -28 -42 -42 -28 -14 -22 4 6 -10 -44 -44 -14 12 10 -14 32 14 -40 2 -22 30 16',
          '-62 -32 -18 -14 -14 -6 -2 -24 -14 14 14 14 14 26 18 8 8 18 24 20 20 34 32 10 -8 20 26 30 30 30 24 2 -18 0 22 28 28 22 6 -12 -20 -2 12 22 22 14 4 -10 -28 -10 4 12 12 4 -6 -18 -52 -34 -20 -12 -28 -14 -24 -44']
  };
  const MG = new Int16Array(16 * 128), EG = new Int16Array(16 * 128);       // white adds, black takes away
  for (let p = P; p <= K; p++){
    const [mg, eg] = T[p].map(t => t.split(' ').map(Number));
    for (let s = 0; s < 128; s++) if (!(s & 0x88)){
      const w = (7 - (s >> 4)) * 8 + (s & 7), b = (s >> 4) * 8 + (s & 7);
      MG[p * 128 + s] = VAL_MG[p] + mg[w]; EG[p * 128 + s] = VAL_EG[p] + eg[w];
      MG[(p + 8) * 128 + s] = -VAL_MG[p] - mg[b]; EG[(p + 8) * 128 + s] = -VAL_EG[p] - eg[b];
    }
  }

  class Pos {
    constructor(fen = START){
      this.b = new Uint8Array(128); this.kings = [0, 0]; this.n = 0;
      for (const k of ['sc', 'se', 'sh', 's1', 's2', 'sm', 'sg', 'sp']) this[k] = new Int32Array(2048);
      const [rows, side, castle, ep, half, full] = fen.split(' ');
      rows.split('/').forEach((row, i) => { let f = 0; for (const c of row){ if (c > '0' && c < '9') f += +c; else { const s = (7 - i) * 16 + f++, p = CH.indexOf(c); this.b[s] = p; if ((p & 7) === K) this.kings[p >> 3] = s; } } });
      this.side = side === 'b' ? 8 : 0; this.castle = [...'KQkq'].reduce((a, c, i) => a | (castle.includes(c) ? 1 << i : 0), 0);
      this.half = +half || 0; this.full = +full || 1; this.ep = NONE; this.h1 = this.h2 = this.mg = this.eg = this.phase = 0;
      for (let s = 0; s < 128; s++){ const p = this.b[s]; if (p){ const i = p * 128 + s; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.mg += MG[i]; this.eg += EG[i]; this.phase += PHASE[p & 7]; } }
      this.h1 ^= C1[this.castle]; this.h2 ^= C2[this.castle]; if (this.side){ this.h1 ^= S1; this.h2 ^= S2; }
      if (ep && ep !== '-') this.setEp(square(ep));
    }
    // only when a pawn can really take: otherwise two equal positions would look different when counting repetitions
    setEp(s){
      const d = this.side ? 16 : -16, p = P + this.side;
      if ((!(s + d - 1 & 0x88) && this.b[s + d - 1] === p) || (!(s + d + 1 & 0x88) && this.b[s + d + 1] === p)){ this.ep = s; this.h1 ^= E1[s]; this.h2 ^= E2[s]; }
    }
    put(p, s){ const i = p * 128 + s; this.b[s] = p; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.mg += MG[i]; this.eg += EG[i]; }
    lift(p, s){ const i = p * 128 + s; this.b[s] = 0; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; this.mg -= MG[i]; this.eg -= EG[i]; }
    make(m){
      const n = this.n++, f = m & 127, t = m >> 7 & 127, cap = m >> 14 & 15, pr = m >> 18 & 7, g = m >> 21 & 3, side = this.side, pc = this.b[f];
      this.sc[n] = this.castle; this.se[n] = this.ep; this.sh[n] = this.half; this.s1[n] = this.h1; this.s2[n] = this.h2; this.sm[n] = this.mg; this.sg[n] = this.eg; this.sp[n] = this.phase;
      if (this.ep !== NONE){ this.h1 ^= E1[this.ep]; this.h2 ^= E2[this.ep]; this.ep = NONE; }
      if (cap){ this.lift(cap, g === 1 ? t + (side ? 16 : -16) : t); this.phase -= PHASE[cap & 7]; }
      this.lift(pc, f); this.put(pr ? pr + side : pc, t);
      if (pr) this.phase += PHASE[pr];
      if ((pc & 7) === K){ this.kings[side >> 3] = t; if (g === 2){ const r = t > f ? t + 1 : t - 2, q = t > f ? t - 1 : t + 1; this.lift(R + side, r); this.put(R + side, q); } }
      const c = this.castle & KEEP[f] & KEEP[t];
      if (c !== this.castle){ this.h1 ^= C1[this.castle] ^ C1[c]; this.h2 ^= C2[this.castle] ^ C2[c]; this.castle = c; }
      this.half = cap || (pc & 7) === P ? 0 : this.half + 1; if (side) this.full++;
      this.side = side ^ 8; this.h1 ^= S1; this.h2 ^= S2;
      if (g === 3) this.setEp(side ? t + 16 : t - 16);
    }
    unmake(m){
      const n = --this.n, f = m & 127, t = m >> 7 & 127, cap = m >> 14 & 15, g = m >> 21 & 3, side = this.side ^= 8, b = this.b;
      b[f] = m >> 18 & 7 ? P + side : b[t]; b[t] = 0;
      if (cap) b[g === 1 ? t + (side ? 16 : -16) : t] = cap;
      if ((b[f] & 7) === K){ this.kings[side >> 3] = f; if (g === 2){ const r = t > f ? t + 1 : t - 2, q = t > f ? t - 1 : t + 1; b[r] = R + side; b[q] = 0; } }
      if (side) this.full--;
      this.castle = this.sc[n]; this.ep = this.se[n]; this.half = this.sh[n]; this.h1 = this.s1[n]; this.h2 = this.s2[n]; this.mg = this.sm[n]; this.eg = this.sg[n]; this.phase = this.sp[n];
    }
    // skip a turn (the computer uses it while thinking)
    pass(){
      const n = this.n++; this.sc[n] = this.castle; this.se[n] = this.ep; this.sh[n] = this.half; this.s1[n] = this.h1; this.s2[n] = this.h2; this.sm[n] = this.mg; this.sg[n] = this.eg; this.sp[n] = this.phase;
      if (this.ep !== NONE){ this.h1 ^= E1[this.ep]; this.h2 ^= E2[this.ep]; this.ep = NONE; } this.side ^= 8; this.h1 ^= S1; this.h2 ^= S2; this.half = 0;
    }
    unpass(){ const n = --this.n; this.side ^= 8; this.ep = this.se[n]; this.half = this.sh[n]; this.h1 = this.s1[n]; this.h2 = this.s2[n]; }
    attacked(s, by){
      const b = this.b, d = by ? 16 : -16;
      if (!(s + d - 1 & 0x88) && b[s + d - 1] === P + by) return true;
      if (!(s + d + 1 & 0x88) && b[s + d + 1] === P + by) return true;
      const kn = STEP[N]; for (let i = 0; i < 8; i++){ const q = s + kn[i]; if (!(q & 0x88) && b[q] === N + by) return true; }
      const all = STEP[Q];
      for (let i = 0; i < 8; i++){
        const dd = all[i], slider = i < 4 ? B : R; let q = s + dd;
        if (q & 0x88) continue;
        if (b[q] === K + by) return true;
        while (!(q & 0x88)){ const p = b[q]; if (p){ if (p === slider + by || p === Q + by) return true; break; } q += dd; }
      }
      return false;
    }
    check(){ return this.attacked(this.kings[this.side >> 3], this.side ^ 8); }
    // moves that may still leave the king in check; only captures and queenings when `quick`
    gen(list, quick){
      const b = this.b, side = this.side, them = side ^ 8; let n = 0;
      for (let s = 0; s < 120; s++){
        if (s & 8){ s += 7; continue; }
        const pc = b[s]; if (!pc || (pc & 8) !== side) continue;
        const k = pc & 7;
        if (k === P){
          const d = side ? -16 : 16, last = side ? 0 : 7, t = s + d, q = t >> 4 === last;
          if (!b[t]){
            if (q){ list[n++] = mk(s, t, 0, Q, 0); if (!quick){ list[n++] = mk(s, t, 0, N, 0); list[n++] = mk(s, t, 0, R, 0); list[n++] = mk(s, t, 0, B, 0); } }
            else if (!quick){ list[n++] = mk(s, t, 0, 0, 0); if (s >> 4 === (side ? 6 : 1) && !b[t + d]) list[n++] = mk(s, t + d, 0, 0, 3); }
          }
          for (let i = -1; i < 2; i += 2){
            const c = t + i; if (c & 0x88) continue; const x = b[c];
            if (x && (x & 8) === them){ if (q){ list[n++] = mk(s, c, x, Q, 0); if (!quick){ list[n++] = mk(s, c, x, N, 0); list[n++] = mk(s, c, x, R, 0); list[n++] = mk(s, c, x, B, 0); } } else list[n++] = mk(s, c, x, 0, 0); }
            else if (c === this.ep) list[n++] = mk(s, c, P + them, 0, 1);
          }
          continue;
        }
        const st = STEP[k], slide = k > N && k < K;
        for (let i = 0; i < st.length; i++){
          let t = s + st[i];
          while (!(t & 0x88)){
            const x = b[t];
            if (x){ if ((x & 8) === them) list[n++] = mk(s, t, x, 0, 0); break; }
            if (!quick) list[n++] = mk(s, t, 0, 0, 0);
            if (!slide) break; t += st[i];
          }
        }
        if (k === K && !quick){
          const c = side ? this.castle >> 2 : this.castle & 3, home = side ? 116 : 4;
          if (c && s === home && !this.attacked(home, them)){
            if (c & 1 && !b[home + 1] && !b[home + 2] && !this.attacked(home + 1, them)) list[n++] = mk(home, home + 2, 0, 0, 2);
            if (c & 2 && !b[home - 1] && !b[home - 2] && !b[home - 3] && !this.attacked(home - 1, them)) list[n++] = mk(home, home - 2, 0, 0, 2);
          }
        }
      }
      return n;
    }
    // true if the side that has just moved left its own king in check
    illegal(){ return this.attacked(this.kings[(this.side ^ 8) >> 3], this.side); }
    moves(){
      const l = [], n = this.gen(l), out = [];
      for (let i = 0; i < n; i++){ this.make(l[i]); if (!this.illegal()) out.push(l[i]); this.unmake(l[i]); }
      return out;
    }
    // how many times this position was on the board before
    seen(){ let k = 0; for (let i = this.n - 2; i >= 0 && i >= this.n - this.half; i -= 2) if (this.s1[i] === this.h1 && this.s2[i] === this.h2) k++; return k; }
    bare(){                                                             // nobody has enough left to give mate
      let minor = 0, bishops = 0, colours = 0;
      for (let s = 0; s < 128; s++){ if (s & 0x88) continue; const k = this.b[s] & 7; if (k === P || k === R || k === Q) return false; if (k === N) minor++; if (k === B){ bishops++; colours |= 1 << ((s >> 4) + s & 1); } }
      return minor + bishops < 2 || (!minor && colours !== 3);
    }
    // null while the game goes on, otherwise {win: 0 | 8 | null, why}
    result(){
      if (!this.moves().length) return this.check() ? {win: this.side ^ 8, why: 'matto'} : {win: null, why: 'stallo'};
      if (this.bare()) return {win: null, why: 'materiale'};
      if (this.seen() >= 2) return {win: null, why: 'ripetizione'};
      if (this.half >= 100) return {win: null, why: '50 mosse'};
      return null;
    }
    find(text){ return this.moves().find(m => uci(m) === text); }
    fen(){
      const rows = []; for (let r = 7; r >= 0; r--){ let o = '', e = 0; for (let f = 0; f < 8; f++){ const p = this.b[r * 16 + f]; if (p){ o += (e || '') + CH[p]; e = 0; } else e++; } rows.push(o + (e || '')); }
      return `${rows.join('/')} ${this.side ? 'b' : 'w'} ${[...'KQkq'].filter((c, i) => this.castle >> i & 1).join('') || '-'} ${this.ep === NONE ? '-' : name(this.ep)} ${this.half} ${this.full}`;
    }
    // the move as written by players; `signs` are the five letters for N B R Q K
    san(m, signs = 'NBRQK'){
      const f = from(m), t = to(m), k = this.b[f] & 7; let s;
      if (flag(m) === 2) s = t > f ? 'O-O' : 'O-O-O';
      else if (k === P) s = (taken(m) ? name(f)[0] + 'x' : '') + name(t) + (promo(m) ? '=' + [...signs][promo(m) - 2] : '');
      else {
        const same = this.moves().filter(x => to(x) === t && from(x) !== f && (this.b[from(x)] & 7) === k);
        const file = same.some(x => (from(x) & 7) === (f & 7)), rank = same.some(x => from(x) >> 4 === f >> 4);
        s = [...signs][k - 2] + (same.length ? (!file ? name(f)[0] : !rank ? name(f)[1] : name(f)) : '') + (taken(m) ? 'x' : '') + name(t);
      }
      this.make(m); if (this.check()) s += this.moves().length ? '+' : '#'; this.unmake(m);
      return s;
    }
  }
  return {Pos, START, P, N, B, R, Q, K, NONE, STEP, VAL_MG, from, to, taken, promo, flag, name, square, uci};
})();
