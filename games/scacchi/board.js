/* The wooden board: it draws the pieces and the marks, and turns taps and drags into moves.
   const b = new Board(element, move => …); then b.show(position, {…}) every time something changes.
     you    the side at the bottom, 0 white or 8 black
     legal  the moves allowed now: an empty list locks the board
     last   the move to highlight, 'e2e4'; hint: one or two squares, 'e2' or 'e2e4'
     sign   {s: square, ok: true | false}: a tick or a cross on that square
     early  true while the opponent thinks: you may choose one move in advance, kept in board.pre ('e2e4') until used or cancelled */
const LETTER = ['', 'P', 'N', 'B', 'R', 'Q', 'K'], art = p => `pieces/${Look.set}/${p > 8 ? 'b' : 'w'}${LETTER[p & 7]}.svg`;
/* how the board looks, chosen in Aspetto: the wood and the pieces */
const Look = {set: 'cburnett', board: 'legno'};
try { Object.assign(Look, JSON.parse(localStorage.getItem('sala-giochi.scacchi.look')) || {}); } catch (e) {}
document.documentElement.dataset.board = Look.board;
class Board {
  constructor(el, move){
    el.innerHTML = '<div class="marks"></div><div class="men"></div><div class="signs"></div><div class="promo" hidden></div>';
    [this.marksEl, this.menEl, this.signsEl, this.promoEl] = el.children;
    Object.assign(this, {el, move, men: [], pos: null, you: 0, legal: [], last: '', hint: '', sign: null, picked: -1, drag: null, asked: 0, early: false, pre: '', frame: 0});   // men: {el, p, s}
    el.addEventListener('pointerdown', e => this.down(e)); el.addEventListener('pointermove', e => this.slide(e));
    el.addEventListener('pointerup', e => this.drop(e)); el.addEventListener('pointercancel', e => this.drop(e));
    this.promoEl.onclick = () => { if (this.justAsked()) return; this.promoEl.hidden = true; this.picked = -1; this.drawMen(); this.drawMarks(); };
  }
  show(pos, {you = this.you, legal = [], last = '', hint = '', sign = null, early = false} = {}){
    Object.assign(this, {pos, you, legal, last, hint, sign, early, picked: -1}); this.promoEl.hidden = true; this.drawMen(); this.drawMarks();
  }
  // take everything off, so the next position appears at once and nothing slides in from the one before
  clear(){ this.men.forEach(m => m.el.remove()); this.men = []; this.drag = null; this.picked = -1; this.pre = ''; this.promoEl.hidden = true; }

  /* ---------- drawing ---------- */
  xy(s){ return this.you ? [7 - (s & 7), s >> 4] : [s & 7, 7 - (s >> 4)]; }
  place(el, s){ const [x, y] = this.xy(s); el.style.transform = `translate3d(${x * 100}%,${y * 100}%,0)`; }
  drawMen(){
    const b = this.pos.b, want = [], spare = this.men, stay = []; this.men = [];
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && b[s]) want.push({p: b[s], s});
    for (const w of want){ const i = spare.findIndex(m => m.s === w.s && m.p === w.p); if (i >= 0){ this.men.push(spare.splice(i, 1)[0]); w.done = true; } }
    for (const w of want) if (!w.done){                                 // the same kind of piece from elsewhere slides here
      const i = spare.findIndex(m => m.p === w.p);
      if (i >= 0){ const m = spare.splice(i, 1)[0]; m.s = w.s; this.men.push(m); stay.push(m); }
      else { const el = document.createElement('div'); el.className = 'man new'; el.style.backgroundImage = `url(${art(w.p)})`; this.menEl.append(el); this.men.push({el, p: w.p, s: w.s}); }
    }
    for (const m of spare){ const gone = m.el; if (stay.length && this.men.some(x => x.s === m.s)){ gone.classList.add('gone'); setTimeout(() => gone.remove(), 260); } else gone.remove(); }
    stay.forEach(m => { m.el.style.zIndex = 2; setTimeout(() => m.el.style.zIndex = '', 260); });
    for (const m of this.men) if (!this.drag || this.drag.man !== m) this.place(m.el, m.s);
  }
  drawMarks(){
    const o = [], at = s => { const [x, y] = this.xy(s); return `left:${x * 12.5}%;top:${y * 12.5}%`; }, mark = (s, c) => o.push(`<i class="${c}" style="${at(s)}"></i>`), {pos, picked, drag} = this;
    for (const [text, c] of [[this.last, 'last'], [this.hint, 'hint']]) for (let i = 0; i + 1 < Math.min(4, text.length); i += 2) mark(Chess.square(text.slice(i)), c);
    if (pos.check()) mark(pos.kings[pos.side >> 3], 'bad');
    if (this.pre){ mark(Chess.square(this.pre), 'pre'); mark(Chess.square(this.pre.slice(2)), 'pre'); }
    if (picked >= 0){ mark(picked, this.legal.length ? 'sel' : 'pre'); for (const t of this.legal.length ? new Set(this.legal.filter(m => Chess.from(m) === picked).map(Chess.to)) : this.reach(picked)) mark(t, this.legal.length ? (pos.b[t] ? 'ring' : 'dot') : 'spot'); }
    if (drag && drag.over >= 0 && drag.moved) mark(drag.over, 'over');
    for (let i = 0; i < 8; i++){ const f = this.you ? 7 - i : i, r = this.you ? i + 1 : 8 - i; o.push(`<span class="co" style="left:${i * 12.5 + 12.5}%;bottom:2px;transform:translateX(calc(-100% - 2px))">${'abcdefgh'[f]}</span><span class="co" style="top:calc(${i * 12.5}% + 2px);left:2px">${r}</span>`); }
    this.marksEl.innerHTML = o.join('');
    this.signsEl.innerHTML = this.sign ? `<i class="${this.sign.ok ? 'yes' : 'no'}" style="${at(this.sign.s)}"><svg viewBox="0 0 24 24"><path d="${this.sign.ok ? 'm6.500 12.500 3.800 3.800 7.200-8.300' : 'M7.500 7.500l9 9m0-9-9 9'}"/></svg></i>` : '';
  }

  reach(f){
    const p = this.pos.b[f], k = p & 7, out = new Set(), add = t => { if (!(t & 0x88) && t !== f) out.add(t); };
    if (k === Chess.P){ const d = this.you ? -16 : 16; add(f + d); add(f + d - 1); add(f + d + 1); if (f >> 4 === (this.you ? 6 : 1)) add(f + 2 * d); }
    else for (const st of Chess.STEP[k]){ let t = f + st; while (!(t & 0x88)){ add(t); if (k === Chess.N || k === Chess.K) break; t += st; } }
    if (k === Chess.K && f === (this.you ? 116 : 4)){ add(f + 2); add(f - 2); }
    return [...out];
  }
  // a move chosen in advance: tap it again, or anywhere that is not one, to cancel it
  early1(s){
    if (this.picked >= 0 && this.picked !== s && this.reach(this.picked).includes(s)){ this.pre = Chess.name(this.picked) + Chess.name(s); this.picked = -1; this.drawMarks(); Lib.vibrate(); return true; }
    return false;
  }

  /* ---------- tap or drag ---------- */
  justAsked(){ return performance.now() - this.asked < 350; }           // the tap that brought the pawn there also lands on the box it opens
  attempt(f, t){
    const ways = this.legal.filter(m => Chess.from(m) === f && Chess.to(m) === t); if (!ways.length) return false;
    if (ways.length === 1){ this.move(ways[0]); return true; }
    const box = this.promoEl; box.hidden = false; this.asked = performance.now();
    box.replaceChildren(...[5, 4, 3, 2].map(k => { const b = document.createElement('button'); b.type = 'button'; b.ariaLabel = {5: 'Donna', 4: 'Torre', 3: 'Alfiere', 2: 'Cavallo'}[k]; b.style.backgroundImage = `url(${art(k + this.you)})`; b.onclick = e => { e.stopPropagation(); if (this.justAsked()) return; box.hidden = true; this.move(ways.find(m => Chess.promo(m) === k)); }; return b; }));
    return true;
  }
  squareAt(e){ const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : this.you ? y * 16 + 7 - x : (7 - y) * 16 + x; }
  down(e){
    if (!e.isPrimary || !this.promoEl.hidden) return; Snd.init(); if (!this.legal.length && !this.early) return;
    const s = this.squareAt(e); if (s < 0) return;
    if (!this.legal.length){ if (this.early1(s)) return; if (this.pre){ this.pre = ''; this.picked = -1; this.drawMarks(); return; } }
    else if (this.picked >= 0 && this.picked !== s && this.attempt(this.picked, s)){ Lib.vibrate(); return; }
    const p = this.pos.b[s]; if (!p || (p & 8) !== this.you){ if (this.picked >= 0){ this.picked = -1; this.drawMarks(); } return; }
    this.drag = {man: this.men.find(m => m.s === s), from: s, x: e.clientX, y: e.clientY, moved: false, over: -1, was: this.picked === s}; this.picked = s; this.drawMarks();
    try { this.el.setPointerCapture(e.pointerId); } catch (x) {}
  }
  slide(e){
    const d = this.drag; if (!d || !e.isPrimary) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    if (!d.moved){ d.moved = true; d.man.el.classList.add('held'); }
    d.cx = e.clientX; d.cy = e.clientY;
    if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; if (this.drag !== d) return; const r = this.el.getBoundingClientRect(), c = r.width / 8; d.man.el.style.transform = `translate3d(${d.cx - r.left - c / 2}px,${d.cy - r.top - c / 2}px,0)`;
      const s = this.squareAt({clientX: d.cx, clientY: d.cy}); if (s !== d.over){ d.over = s; this.drawMarks(); } });
  }
  drop(e){
    if (!this.drag || !e.isPrimary) return; const d = this.drag; this.drag = null; cancelAnimationFrame(this.frame); this.frame = 0; d.man.el.classList.remove('held');
    if (!d.moved){ if (d.was) this.picked = -1; this.drawMarks(); return; }
    const s = e.type === 'pointerup' ? this.squareAt(e) : -1;
    if (s >= 0 && s !== d.from && !this.legal.length){ this.picked = d.from; this.place(d.man.el, d.from); if (!this.early1(s)){ this.picked = -1; this.drawMarks(); } return; }
    if (s >= 0 && s !== d.from && this.attempt(d.from, s)){ Lib.vibrate(); if (!this.promoEl.hidden) this.place(d.man.el, d.from); return; }
    this.place(d.man.el, d.from); if (s !== d.from && s >= 0) Snd.play('wrong'); this.drawMarks();
  }
}
