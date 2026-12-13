/* The computer player: it looks ahead (alpha-beta search), judges the positions it reaches, and then an opponent's
   character bends the choice. Everything is measured in hundredths of a pawn. */
self.Brain = (() => {
  const {P, N, B, R, Q, K, STEP, VAL_MG, from, to, taken, promo, flag} = Chess;
  const MATE = 30000, INF = 32000;
  const BITS = 19, SIZE = 1 << BITS, MASK = SIZE - 1;                     // memory of the positions already studied
  const tKey = new Int32Array(SIZE), tMove = new Int32Array(SIZE), tScore = new Int16Array(SIZE), tDepth = new Int8Array(SIZE), tFlag = new Uint8Array(SIZE);
  const MAXPLY = 64, lists = Array.from({length: MAXPLY + 2}, () => new Int32Array(256)), ranks = Array.from({length: MAXPLY + 2}, () => new Int32Array(256));
  const killer = new Int32Array(MAXPLY * 2 + 4), hist = new Int32Array(16 * 128);
  let pos, nodes = 0, maxNodes = 0, deadline = 0, stop = false;

  /* ---------- judging a position ---------- */
  const PASS_MG = [0, 4, 8, 14, 32, 60, 100, 0], PASS_EG = [0, 12, 20, 38, 68, 115, 180, 0];
  const MOB = [0, 0, 4, 5, 3, 1, 0], MOBE = [0, 0, 3, 4, 4, 3, 0], MOB0 = [0, 0, 4, 6, 6, 12, 0];
  const ATT = [0, 0, 20, 18, 30, 55, 0], DANGER = [0, 0, 45, 75, 92, 98, 100, 100, 100];
  const wp = new Int8Array(10), bp = new Int8Array(10), wLow = new Int8Array(10), bHigh = new Int8Array(10), wHigh = new Int8Array(10), bLow = new Int8Array(10);
  function evaluate(){
    const b = pos.b; let mg = pos.mg, eg = pos.eg, wb = 0, bb = 0, pawns = 0;
    wp.fill(0); bp.fill(0); wLow.fill(9); bLow.fill(9); wHigh.fill(-1); bHigh.fill(-1);
    for (let s = 16; s < 112; s++){ if (s & 8){ s += 7; continue; } const p = b[s], f = (s & 7) + 1, r = s >> 4;
      if (p === P){ wp[f]++; pawns++; if (r < wLow[f]) wLow[f] = r; if (r > wHigh[f]) wHigh[f] = r; }
      else if (p === P + 8){ bp[f]++; pawns++; if (r > bHigh[f]) bHigh[f] = r; if (r < bLow[f]) bLow[f] = r; } }
    const wk = pos.kings[0], bk = pos.kings[1]; let wa = 0, wn = 0, ba = 0, bn = 0;        // attackers around each king
    for (let s = 0; s < 120; s++){
      if (s & 8){ s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const k = p & 7, black = p & 8, f = (s & 7) + 1, r = s >> 4, sg = black ? -1 : 1;
      if (k === P){
        const own = black ? bp : wp;
        if (own[f] > 1){ mg -= 6 * sg; eg -= 11 * sg; }
        if (!own[f - 1] && !own[f + 1]){ mg -= 11 * sg; eg -= 13 * sg; }
        const free = black ? wLow[f] >= r && wLow[f - 1] >= r && wLow[f + 1] >= r : bHigh[f] <= r && bHigh[f - 1] <= r && bHigh[f + 1] <= r;
        if (free){
          const a = black ? 7 - r : r, front = b[s + (black ? -16 : 16)], mine = black ? bk : wk, his = black ? wk : bk, t = s + (black ? -16 : 16);
          let e = PASS_EG[a]; if (front) e = e * .6 | 0;
          if (a > 2) e += (dist(his, t) * 5 - dist(mine, t) * 3) * (a - 2);
          mg += PASS_MG[a] * sg; eg += e * sg;
        }
        continue;
      }
      if (k === K) continue;
      const st = STEP[k], slide = k !== N, ek = black ? wk : bk; let mob = 0, hit = 0;
      for (let i = 0; i < st.length; i++){
        let t = s + st[i];
        while (!(t & 0x88)){
          const x = b[t]; if (NEAR[t - ek + 128]) hit++;
          if (x){ if ((x & 8) !== black) mob++; break; }
          const g = black ? -16 : 16; if (k !== Q && ((!(t + g - 1 & 0x88) && b[t + g - 1] === P + (black ^ 8)) || (!(t + g + 1 & 0x88) && b[t + g + 1] === P + (black ^ 8)))){ if (!slide) break; t += st[i]; continue; }
          mob++; if (!slide) break; t += st[i];
        }
      }
      mg += (mob - MOB0[k]) * MOB[k] * sg; eg += (mob - MOB0[k]) * MOBE[k] * sg;
      if (hit){ if (black){ ba += ATT[k] * Math.min(hit, 3); bn++; } else { wa += ATT[k] * Math.min(hit, 3); wn++; } }
      if (k === B){ if (black) bb++; else wb++; }
      else if (k === R){ const own = black ? bp : wp, opp = black ? wp : bp; if (!own[f]){ mg += (opp[f] ? 11 : 24) * sg; eg += (opp[f] ? 6 : 10) * sg; } if (r === (black ? 1 : 6)){ mg += 14 * sg; eg += 18 * sg; } }
    }
    if (wb > 1){ mg += 26; eg += 42; } if (bb > 1){ mg -= 26; eg -= 42; }
    mg += shelter(wk, 0) - shelter(bk, 8);
    mg += (wa * DANGER[wn] - ba * DANGER[bn]) / 100 | 0;
    const ph = Math.min(24, pos.phase); let v = (mg * ph + eg * (24 - ph)) / 24 | 0;
    // ahead but with nothing to queen: hard to win. And with mate in reach, drive the bare king to the edge
    const up = v > 0 ? 0 : 8;
    if (!(up ? bp : wp).some(Boolean) && Math.abs(v) < 480) v = v / 4 | 0;
    if (!pawns && ph <= 12 && Math.abs(v) > 350){ const lo = up ? wk : bk, f = lo & 7, r = lo >> 4; v += (Math.max(3 - f, f - 4) + Math.max(3 - r, r - 4)) * 12 * (up ? -1 : 1) + (14 - 2 * dist(wk, bk)) * 5 * (up ? -1 : 1); }
    v = v * (100 - Math.min(99, pos.half) * .5) / 100 | 0;
    return (pos.side ? -v : v) + 10;
  }
  const dist = (a, c) => Math.max(Math.abs((a & 7) - (c & 7)), Math.abs((a >> 4) - (c >> 4)));
  const NEAR = new Uint8Array(256); for (const d of STEP[K]) NEAR[128 + d] = 1; NEAR[128] = 1;
  function shelter(k, side){                                             // pawns in front of the castled king
    const b = pos.b, d = side ? -16 : 16, f = k & 7, r = side ? 7 - (k >> 4) : k >> 4, own = side ? bp : wp, opp = side ? wp : bp; let v = 0;
    if (r > 1 || (f > 2 && f < 5)) return r > 1 ? -30 : 0;
    for (let i = -1; i < 2; i++){ const s = k + d + i; if (s & 0x88) continue; if (b[s] === P + side) v += 14; else if (!(s + d & 0x88) && b[s + d] === P + side) v += 8; else v -= 8; if (!own[(s & 7) + 1] && !opp[(s & 7) + 1]) v -= 12; }
    return v;
  }

  /* ---------- looking ahead ---------- */
  const VICTIM = [0, 100, 320, 330, 500, 900, 2000];
  function order(list, rank, n, best, ply){
    const b = pos.b, k1 = killer[ply * 2], k2 = killer[ply * 2 + 1];
    for (let i = 0; i < n; i++){
      const m = list[i], c = m >> 14 & 7, p = m >> 18 & 7, f = m & 127;
      rank[i] = m === best ? 1e9 : c ? 1e7 + VICTIM[c] * 16 - VICTIM[b[f] & 7] + (p === Q ? 9000 : 0) : p ? (p === Q ? 1.5e7 : -1e6) : m === k1 ? 9e6 : m === k2 ? 8.9e6 : hist[b[f] * 128 + (m >> 7 & 127)];
    }
  }
  function pick(list, rank, n, i){ let j = i; for (let x = i + 1; x < n; x++) if (rank[x] > rank[j]) j = x; if (j !== i){ const m = list[i], r = rank[i]; list[i] = list[j]; rank[i] = rank[j]; list[j] = m; rank[j] = r; } return list[i]; }
  function spent(){ if (nodes >= maxNodes || ((nodes & 2047) === 0 && Date.now() > deadline)) stop = true; return stop; }

  // only captures, until the position is quiet
  function quiet(alpha, beta, ply){
    nodes++; if (spent()) return 0;
    const inCheck = ply < MAXPLY && pos.check(); let best = -INF;
    if (!inCheck || ply >= MAXPLY){ best = evaluate(); if (best >= beta || ply >= MAXPLY) return best; if (best > alpha) alpha = best; }
    const list = lists[ply], rank = ranks[ply], n = pos.gen(list, !inCheck), stand = best; let any = 0; order(list, rank, n, 0, ply);
    for (let i = 0; i < n; i++){
      const m = pick(list, rank, n, i);
      if (!inCheck && !promo(m)){
        const v = VICTIM[taken(m) & 7], a = VICTIM[pos.b[from(m)] & 7];
        if (stand + v + 180 < alpha) continue;
        if (a > v + 50 && guarded(to(m))) continue;                       // a big piece for a small one that is defended
      }
      pos.make(m); if (pos.illegal()){ pos.unmake(m); continue; } any++;
      const v = -quiet(-beta, -alpha, ply + 1); pos.unmake(m);
      if (stop) return 0;
      if (v > best){ best = v; if (v > alpha){ alpha = v; if (v >= beta) break; } }
    }
    return inCheck && !any ? -MATE + ply : best;
  }
  const guarded = s => { const b = pos.b, d = pos.side ? 16 : -16, g = -d, e = P + (pos.side ^ 8); return (!(s + g - 1 & 0x88) && b[s + g - 1] === e) || (!(s + g + 1 & 0x88) && b[s + g + 1] === e); };

  function search(depth, alpha, beta, ply, canPass){
    if (ply && (pos.half >= 100 || pos.seen() || (pos.phase < 3 && pos.bare()))) return 0;
    const inCheck = pos.check(); if (inCheck) depth++;
    if (depth <= 0 || ply >= MAXPLY) return quiet(alpha, beta, ply);
    nodes++; if (spent()) return 0;
    const pv = beta - alpha > 1, at = pos.h1 & MASK; let best = 0;
    if (tKey[at] === pos.h2 && tFlag[at]){
      best = tMove[at]; let v = tScore[at]; const f = tFlag[at];
      if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply;
      if (!pv && tDepth[at] >= depth && (f === 1 || (f === 2 && v >= beta) || (f === 3 && v <= alpha))) return v;
    }
    const still = inCheck ? -INF : evaluate();
    if (!pv && !inCheck && Math.abs(beta) < MATE - 200){
      if (depth < 5 && still - 85 * depth >= beta) return still;
      if (canPass && depth > 2 && still >= beta && pos.phase - 0 > 2 && hasPieces()){
        pos.pass(); const v = -search(depth - 3 - (depth > 6 ? 1 : 0), -beta, -beta + 1, ply + 1, false); pos.unpass();
        if (stop) return 0; if (v >= beta) return Math.abs(v) > MATE - 200 ? beta : v;
      }
    }
    if (!best && depth > 4 && pv){ search(depth - 2, alpha, beta, ply, false); if (stop) return 0; if (tKey[at] === pos.h2) best = tMove[at]; }
    const list = lists[ply], rank = ranks[ply], n = pos.gen(list, false), a0 = alpha; let top = -INF, topMove = 0, count = 0;
    order(list, rank, n, best, ply); killer[ply * 2 + 2] = killer[ply * 2 + 3] = 0;
    for (let i = 0; i < n; i++){
      const m = pick(list, rank, n, i), calm = !taken(m) && !promo(m), pc = pos.b[from(m)];
      pos.make(m); if (pos.illegal()){ pos.unmake(m); continue; } count++;
      const gives = pos.check();
      if (!pv && !inCheck && !gives && calm && count > 1 && top > -MATE + 200 && ((depth < 4 && still + 110 * depth + 60 <= alpha) || (depth < 4 && count > 6 + depth * depth * 3))){ pos.unmake(m); continue; }
      let v;
      if (count === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let cut = 0;
        if (depth > 2 && count > 3 && calm && !inCheck && !gives){ cut = 1 + (count > 8 ? 1 : 0) + (depth > 7 && count > 16 ? 1 : 0); if (pv && cut) cut--; if (rank[i] >= 8.9e6) cut = Math.max(0, cut - 1); }
        v = -search(depth - 1 - cut, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && cut) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake(m); if (stop) return 0;
      if (v > top){
        top = v; topMove = m;
        if (v > alpha){ alpha = v; if (v >= beta){
          if (calm){ if (killer[ply * 2] !== m){ killer[ply * 2 + 1] = killer[ply * 2]; killer[ply * 2] = m; } const h = pc * 128 + to(m); hist[h] += depth * depth; if (hist[h] > 5e5) for (let x = 0; x < hist.length; x++) hist[x] >>= 1; }
          break;
        } }
      }
    }
    if (!count) return inCheck ? -MATE + ply : 0;
    tKey[at] = pos.h2; tMove[at] = topMove; tDepth[at] = depth; tFlag[at] = top >= beta ? 2 : top > a0 ? 1 : 3; tScore[at] = top > MATE - 200 ? top + ply : top < -MATE + 200 ? top - ply : top;
    return top;
  }
  function hasPieces(){ const s = pos.side; for (let q = 0; q < 120; q++){ if (q & 8){ q += 7; continue; } const p = pos.b[q]; if (p && (p & 8) === s && (p & 7) > P && (p & 7) < K) return true; } return false; }

  // every legal move with its score, best first. Moves more than `margin` below the best are only known to be worse
  function study(position, {depth = 4, nodes: limit = 1e9, ms = 4000, margin = 0}){
    pos = position; nodes = 0; maxNodes = limit; deadline = Date.now() + ms; stop = false; killer.fill(0); for (let i = 0; i < hist.length; i++) hist[i] >>= 3;
    let root = pos.moves().map(m => ({m, v: 0, exact: true})), done = 0;
    if (root.length === 1 && !margin) return {root, depth: 0, nodes};
    for (const r of root){ pos.make(r.m); r.v = pos.result() ? (pos.check() ? MATE - 1 : 0) : -quiet(-INF, INF, 1); pos.unmake(r.m); }
    root.sort((a, b) => b.v - a.v);
    for (let d = 1; d <= depth && !stop; d++){
      let best = -INF; const next = [];
      for (const r of root){
        const floor = best === -INF ? -INF : best - margin; pos.make(r.m); let v, exact = true;
        if (floor === -INF) v = -search(d - 1, -INF, INF, 1, true);
        else { v = -search(d - 1, -floor - 1, -floor, 1, true); if (!stop && v > floor) v = -search(d - 1, -INF, -floor, 1, true); else exact = false; }
        pos.unmake(r.m); if (stop) break;
        next.push({m: r.m, v, exact}); if (v > best) best = v;
      }
      // out of time halfway: what was finished counts only if the move that led the last round was looked at again
      if (stop){ if (next.length > 1){ const seen = new Set(next.map(x => x.m)), top = [...next].sort((a, b) => b.v - a.v); root = top.concat(root.filter(r => !seen.has(r.m)).map(r => ({m: r.m, v: Math.min(r.v, top[top.length - 1].v), exact: false}))); } break; }
      root = next.sort((a, b) => b.v - a.v || (b.exact - a.exact)); done = d;
      if (Math.abs(best) > MATE - 200 && MATE - Math.abs(best) <= d) break;
    }
    return {root, depth: done, nodes};
  }
  const glance = () => evaluate();

  /* ---------- an opponent chooses ----------
     who.depth / who.nodes  how far it looks
     who.noise              how loosely it picks among good moves
     who.miss               how often it doesn't see the reply to a move of its own (that's how pieces get left hanging)
     who.taste              what it likes: see taste() */
  function choose(position, who, random = Math.random){
    const margin = who.noise * 5 + (who.taste ? 45 : 0);
    const {root, depth, nodes} = study(position, {depth: who.depth, nodes: who.nodes, ms: who.ms, margin});
    if (root.length === 1) return {m: root[0].m, v: root[0].v, depth, nodes};
    const best = root[0].v; let pickd = root[0], top = -Infinity;
    for (const r of root){
      let v = r.v, seen = true;
      if (who.miss && random() < who.miss && v < MATE - 200){ pos.make(r.m); v = -glance(); pos.unmake(r.m); seen = false; }
      if (seen && v > MATE - 200) v += 1000;                              // a mate it has seen, it plays
      else if (seen && !r.exact && v < best - margin) continue;
      if (who.taste) v += taste(r.m, who.taste);
      if (who.noise) v += -Math.log(-Math.log(random() || 1e-9)) * who.noise;
      if (v > top){ top = v; pickd = r; }
    }
    return {m: pickd.m, v: pickd.v, depth, nodes};
  }
  function taste(m, t){
    const b = pos.b, f = from(m), q = to(m), k = b[f] & 7, his = pos.kings[(pos.side ^ 8) >> 3], fwd = (q - f >> 4) * (pos.side ? -1 : 1); let v = 0;
    if (t.attack && k !== K){ v += (dist(f, his) - dist(q, his)) * 6 * t.attack; pos.make(m); if (pos.check()) v += 18 * t.attack; pos.unmake(m); if (k === P && Math.abs((q & 7) - (his & 7)) < 3 && pos.phase > 10) v += fwd * 7 * t.attack; }
    if (t.grab && taken(m)) v += 22 * t.grab;
    if (t.solid){ if (flag(m) === 2) v += 45 * t.solid; if (k === P && pos.phase > 10) v += (fwd === 1 ? 6 : -10) * t.solid; if (k > P && q >> 4 === (pos.side ? 3 : 4)) v -= 10 * t.solid; }
    if (t.queen && k === Q) v += 30 * t.queen;
    if (t.pawns && k === P) v += 14 * t.pawns;
    return v;
  }
  const forget = () => { tFlag.fill(0); hist.fill(0); };
  return {study, choose, forget, MATE, evaluate: p => { pos = p; return evaluate(); }};
})();
