/* The page: the wall of opponents, the board, and what is saved. */
const $ = id => document.getElementById(id);
const {Pos, uci} = Chess, store = Lib.store('scacchi');
const LETTER = ['', 'P', 'N', 'B', 'R', 'Q', 'K'], WORTH = [0, 1, 3, 3, 5, 9, 0], SIGNS = ['♘', '♗', '♖', '♕', '♔'].map(c => c + '\uFE0E');
const art = p => `pieces/${p > 8 ? 'b' : 'w'}${LETTER[p & 7]}.svg`;

/* ---------- what is saved ----------
   games: one per opponent {you: 0 white | 8 black, moves: ['e2e4', …], aided, over}; stats: {w, d, l, clean} */
const games = store.get('games', {}), stats = store.get('stats', {});
const score = id => stats[id] || {w: 0, d: 0, l: 0, clean: 0};
function save(){
  store.set('games', games); store.set('stats', stats);
  const clean = OPPONENTS.filter(o => score(o.id).clean).length, played = OPPONENTS.some(o => { const s = score(o.id); return s.w + s.d + s.l; });
  if (played || Object.keys(games).length) Lib.setRecord('scacchi', clean ? `Coccarde: ${clean} su ${OPPONENTS.length}` : 'Nessuna coccarda');
}

/* ---------- the wall ---------- */
const ROSETTE = '<svg class="rosette" viewBox="0 0 42 54" aria-label="Coccarda vinta"><path d="M13 26 7 52l9-5 4 6 3-25ZM29 26l6 26-9-5-4 6-3-25Z" fill="#b92c1e" stroke="#3d0a06" stroke-width="1.500"/><circle cx="21" cy="19" r="17.500" fill="#d8392a" stroke="#3d0a06" stroke-width="1.500" stroke-dasharray="4 1.200"/><circle cx="21" cy="19" r="12" fill="#ffd24a" stroke="#3d0a06" stroke-width="1.200"/><path d="m21 11.500 2.300 4.900 5.300.7-3.900 3.700 1 5.300-4.700-2.600-4.700 2.600 1-5.300-3.900-3.700 5.300-.7Z" fill="#3d0a06"/></svg>';
const tally = s => !(s.w + s.d + s.l) ? 'Mai sfidato' : `${s.w} ${s.w === 1 ? 'vinta' : 'vinte'}, ${s.l} ${s.l === 1 ? 'persa' : 'perse'}` + (s.d ? `, ${s.d} ${s.d === 1 ? 'pari' : 'pari'}` : '');
const alive = g => g && !g.over && g.moves.length > (g.you ? 1 : 0);
function drawHall(){
  const clean = OPPONENTS.filter(o => score(o.id).clean).length;
  $('tally').textContent = clean === OPPONENTS.length ? 'Li hai battuti tutti. Complimenti!' : `Coccarde vinte: ${clean} su ${OPPONENTS.length}`;
  $('foes').replaceChildren(...OPPONENTS.map(o => {
    const li = document.createElement('li'), b = document.createElement('button'), g = games[o.id]; b.className = 'card'; b.type = 'button'; b.dataset.foe = o.id;
    b.innerHTML = `<img src="faces/${o.id}.webp" alt="" width="360" height="360" draggable="false">${alive(g) ? '<span class="open">In corso</span>' : ''}${score(o.id).clean ? ROSETTE : ''}<b>${o.name}</b><small>Forza ${o.elo}<br>${tally(score(o.id))}</small>`;
    b.onclick = () => { Snd.init(); Lib.vibrate(); alive(g) ? sit(o.id) : meet(o); };
    li.append(b); return li;
  }));
}
function showHall(){ quitThinking(); game = null; $('table').hidden = true; $('hall').hidden = false; drawHall(); }

let chosen = null;
function meet(o){
  chosen = o; $('mImg').src = `faces/${o.id}.webp`; $('mName').textContent = `${o.name}, ${o.kind}`; $('mAbout').textContent = o.about; $('mStats').textContent = `Forza ${o.elo} · ${tally(score(o.id))}`;
  document.querySelector(`input[name=col][value=${store.get('colour', 'w')}]`).checked = true; $('meet').showModal();
}
$('mX').onclick = () => $('meet').close();
$('mGo').onclick = () => {
  const c = document.querySelector('input[name=col]:checked').value; store.set('colour', c);
  Snd.init(); Lib.vibrate(); $('meet').close(); deal(chosen.id, c === 'r' ? (Math.random() < .5 ? 0 : 8) : c === 'b' ? 8 : 0);
};
function deal(id, you){ games[id] = {you, moves: [], aided: false, over: null}; save(); sit(id, true); }

/* ---------- the game on the table ---------- */
let game = null, foe = null, pos = null, sans = [], at = 0, picked = -1, legal = [], hint = null, quip = 0;
function sit(id, fresh){
  quitThinking(); foe = OPPONENTS.find(o => o.id === id); game = games[id]; pos = new Pos(); sans = [];
  for (const u of game.moves){ const m = pos.find(u); sans.push(pos.san(m, SIGNS)); pos.make(m); }
  at = game.moves.length; picked = -1; hint = null; $('hall').hidden = true; $('table').hidden = false;
  $('men').replaceChildren(); men.length = 0; $('foeImg').src = `faces/${id}.webp`; $('foeName').textContent = foe.name;
  say(game.over ? (game.over.win === null ? 'draw' : game.over.win === game.you ? 'lost' : 'won') : 'hello');
  if (fresh) Snd.play('start');
  refresh(); drawLog(); if (!game.over && pos.side !== game.you) think();
}
function say(what){ quip = 2; $('foeSays').className = ''; $('foeSays').textContent = foe.says[what]; }

const viewed = () => { if (at === game.moves.length) return pos; const p = new Pos(); for (let i = 0; i < at; i++) p.make(p.find(game.moves[i])); return p; };
const yours = () => game && !game.over && at === game.moves.length && pos.side === game.you;
function refresh(){
  const p = viewed(), live = at === game.moves.length, last = at ? game.moves[at - 1] : null;
  legal = yours() ? pos.moves() : [];
  drawMen(p); drawMarks(p, last); drawTrays(p);
  const t = $('turn'), o = game.over; t.className = o && live ? 'end' : '';
  t.textContent = !live ? `Mossa ${Math.ceil(at / 2) || 'iniziale'}` : o ? verdict(o) : pos.side === game.you ? (pos.check() ? 'Sei sotto scacco' : 'Tocca a te') : `Muove ${foe.name}`;
  $('back').disabled = !at; $('fwd').disabled = live;
  for (const b of ['aUndo', 'aHint', 'aQuit']) $(b).hidden = !!o;
  $('aAgain').hidden = !o; $('aUndo').disabled = game.moves.length < (game.you ? 2 : 1); $('aHint').disabled = !yours();
}
const verdict = o => o.win === null ? {stallo: 'Patta per stallo', materiale: 'Patta: pochi pezzi per il matto', ripetizione: 'Patta per ripetizione', '50 mosse': 'Patta: 50 mosse senza prese'}[o.why] : o.win === game.you ? 'Scacco matto: hai vinto!' : o.why === 'resa' ? 'Hai abbandonato' : 'Scacco matto: hai perso';
function drawLog(){
  $('list').replaceChildren(...sans.map((s, i) => { const li = document.createElement('li'); li.textContent = s; if (i % 2 === 0) li.dataset.n = i / 2 + 1; li.className = i === at - 1 ? 'now' : ''; li.onclick = () => look(i + 1); return li; }));
  const now = $('list').querySelector('.now'); $('list').scrollLeft = now ? now.offsetLeft - $('list').offsetLeft - $('list').clientWidth / 2 + now.offsetWidth / 2 : 0;
}
function look(i){ at = Math.max(0, Math.min(game.moves.length, i)); picked = -1; hint = null; refresh(); drawLog(); }
$('back').onclick = () => look(at - 1); $('fwd').onclick = () => look(at + 1);

/* ---------- drawing the board ---------- */
const men = [];                                                         // {el, p, s}
const xy = s => game.you ? [7 - (s & 7), s >> 4] : [s & 7, 7 - (s >> 4)];
const place = (el, s) => { const [x, y] = xy(s); el.style.transform = `translate(${x * 100}%,${y * 100}%)`; };
function drawMen(p){
  const want = []; for (let s = 0; s < 128; s++) if (!(s & 0x88) && p.b[s]) want.push({p: p.b[s], s});
  const spare = men.splice(0), stay = [];
  for (const w of want){ const i = spare.findIndex(m => m.s === w.s && m.p === w.p); if (i >= 0){ men.push(spare.splice(i, 1)[0]); w.done = true; } }
  for (const w of want) if (!w.done){                                   // the same kind of piece from elsewhere slides here
    const i = spare.findIndex(m => m.p === w.p);
    if (i >= 0){ const m = spare.splice(i, 1)[0]; m.s = w.s; men.push(m); stay.push(m); }
    else { const el = document.createElement('div'); el.className = 'man new'; el.style.backgroundImage = `url(${art(w.p)})`; $('men').append(el); men.push({el, p: w.p, s: w.s}); }
  }
  spare.forEach(m => m.el.remove()); stay.forEach(m => { m.el.style.zIndex = 2; setTimeout(() => m.el.style.zIndex = '', 220); });
  for (const m of men) if (!drag || drag.man !== m) place(m.el, m.s);
}
function drawMarks(p, last){
  const o = []; const mark = (s, c) => { const [x, y] = xy(s); o.push(`<i class="${c}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`); };
  if (last){ mark(Chess.square(last), 'last'); mark(Chess.square(last.slice(2)), 'last'); }
  if (hint){ mark(Chess.square(hint), 'hint'); mark(Chess.square(hint.slice(2)), 'hint'); }
  if (p.check()) mark(p.kings[p.side >> 3], 'bad');
  if (picked >= 0){ mark(picked, 'sel'); for (const t of new Set(legal.filter(m => Chess.from(m) === picked).map(Chess.to))) mark(t, pos.b[t] ? 'ring' : 'dot'); }
  if (drag && drag.over >= 0 && drag.moved) mark(drag.over, 'over');
  for (let i = 0; i < 8; i++){ const f = game.you ? 7 - i : i, r = game.you ? i + 1 : 8 - i; o.push(`<span class="co" style="left:${i * 12.5 + 12.5}%;bottom:2px;transform:translateX(calc(-100% - 2px))">${'abcdefgh'[f]}</span><span class="co" style="top:calc(${i * 12.5}% + 2px);left:2px">${r}</span>`); }
  $('marks').innerHTML = o.join('');
}
function drawTrays(p){
  const n = {}; for (const x of p.b) if (x) n[x] = (n[x] || 0) + 1;
  const full = [0, 8, 2, 2, 2, 1], lost = side => [1, 2, 3, 4, 5].flatMap(k => Array(Math.max(0, full[k] - (n[k + side] || 0))).fill(k + side));
  const sum = side => [1, 2, 3, 4, 5].reduce((a, k) => a + (n[k + side] || 0) * WORTH[k], 0), lead = sum(game.you) - sum(game.you ^ 8);
  const show = (el, side, plus) => { let was = 0; el.innerHTML = lost(side).map(x => { const c = x !== was ? ' class="gap"' : ''; was = x; return `<img${c} src="${art(x)}" alt="">`; }).join('') + (plus > 0 ? `<i>+${plus}</i>` : ''); };
  show($('myTray'), game.you ^ 8, lead); show($('foeTray'), game.you, -lead);
}

/* ---------- moving ---------- */
function play(m, mine){
  const cap = Chess.taken(m) & 7, fl = Chess.flag(m); sans.push(pos.san(m, SIGNS)); pos.make(m); game.moves.push(uci(m)); at = game.moves.length; picked = -1; hint = null;
  const end = pos.result(), check = pos.check();
  Snd.play(check ? 'check' : fl === 2 ? 'castle' : Chess.promo(m) ? 'promote' : cap ? 'capture' : mine ? 'move' : 'foe');
  if (mine && --quip < 0){ $('foeSays').textContent = ''; }
  if (mine ? WORTH[cap] >= 3 : check || WORTH[cap] >= 3) say(mine ? 'lose' : check ? 'check' : 'take');
  if (end) finish(end); else save();
  refresh(); drawLog();
  if (!end && pos.side !== game.you) think();
}
function finish(o){
  game.over = o; const s = stats[foe.id] = Object.assign({}, score(foe.id)), won = o.win === game.you;
  if (o.win === null) s.d++; else if (won){ s.w++; if (!game.aided) s.clean++; } else s.l++;
  save(); quitThinking(); const first = won && !game.aided && s.clean === 1;
  say(o.win === null ? 'draw' : won ? 'lost' : 'won'); if (first) $('foeSays').textContent += ' Coccarda vinta!';
  setTimeout(() => Snd.play(o.win === null ? 'draw' : won ? 'win' : 'lose'), o.why === 'resa' ? 0 : 420);
}
let asked = 0; const justAsked = () => performance.now() - asked < 350;        // the tap that brought the pawn there also lands on the box it opens
function attempt(f, t){
  const ways = legal.filter(m => Chess.from(m) === f && Chess.to(m) === t); if (!ways.length) return false;
  if (ways.length === 1){ play(ways[0], true); return true; }
  const box = $('promo'); box.hidden = false; asked = performance.now();
  box.replaceChildren(...[5, 4, 3, 2].map(k => { const b = document.createElement('button'); b.type = 'button'; b.ariaLabel = {5: 'Donna', 4: 'Torre', 3: 'Alfiere', 2: 'Cavallo'}[k]; b.style.backgroundImage = `url(${art(k + game.you)})`; b.onclick = e => { e.stopPropagation(); if (justAsked()) return; box.hidden = true; play(ways.find(m => Chess.promo(m) === k), true); }; return b; }));
  return true;
}
$('promo').onclick = () => { if (justAsked()) return; $('promo').hidden = true; picked = -1; refresh(); };

let drag = null;                                                        // {man, from, x, y, moved, over, was}
const board = $('board');
function squareAt(e){ const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : game.you ? y * 16 + 7 - x : (7 - y) * 16 + x; }
const marks = () => drawMarks(viewed(), at ? game.moves[at - 1] : null);
board.addEventListener('pointerdown', e => {
  if (!e.isPrimary || !$('promo').hidden) return; Snd.init(); if (!yours()) return;
  const s = squareAt(e); if (s < 0) return;
  if (picked >= 0 && picked !== s && attempt(picked, s)){ Lib.vibrate(); return; }
  const p = pos.b[s]; if (!p || (p & 8) !== game.you){ if (picked >= 0){ picked = -1; marks(); } return; }
  drag = {man: men.find(m => m.s === s), from: s, x: e.clientX, y: e.clientY, moved: false, over: -1, was: picked === s}; picked = s; marks();
  try { board.setPointerCapture(e.pointerId); } catch (x) {}
});
board.addEventListener('pointermove', e => {
  if (!drag || !e.isPrimary) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
  if (!drag.moved){ drag.moved = true; drag.man.el.classList.add('held'); }
  const r = board.getBoundingClientRect(), c = r.width / 8; drag.man.el.style.transform = `translate(${e.clientX - r.left - c / 2}px,${e.clientY - r.top - c / 2}px)`;
  const s = squareAt(e); if (s !== drag.over){ drag.over = s; marks(); }
});
function drop(e){
  if (!drag || !e.isPrimary) return; const d = drag; drag = null; d.man.el.classList.remove('held');
  if (!d.moved){ if (d.was) picked = -1; marks(); return; }
  const s = e.type === 'pointerup' ? squareAt(e) : -1;
  if (s >= 0 && s !== d.from && yours() && attempt(d.from, s)){ Lib.vibrate(); if (!$('promo').hidden) place(d.man.el, d.from); return; }
  place(d.man.el, d.from); if (s !== d.from && s >= 0) Snd.play('wrong'); marks();
}
board.addEventListener('pointerup', drop); board.addEventListener('pointercancel', drop);

/* ---------- the opponent thinks ---------- */
let worker = null, job = 0, busy = null, dots = 0;
function hire(){ worker = new Worker('worker.js'); worker.onmessage = e => { if (busy && e.data.job === busy.id) busy.done(e.data.move); }; worker.onerror = e => { e.preventDefault(); if (busy){ const b = busy; quitThinking(); if (!b.again) b.retry(); } }; }
function quitThinking(){ clearTimeout(dots); if (busy){ clearTimeout(busy.timer); busy = null; if (worker){ worker.terminate(); worker = null; } } }
function request(msg, done, wait, again){
  quitThinking(); if (!worker) hire(); const id = ++job, t0 = performance.now();
  busy = {id, again, timer: 0, retry: () => request(msg, done, wait, true), done: move => { busy.timer = setTimeout(() => { busy = null; clearTimeout(dots); done(move); }, Math.max(0, wait - (performance.now() - t0))); }};
  worker.postMessage(Object.assign({job: id, moves: game.moves}, msg));
}
function think(){
  const g = game;
  request({foe: foe.id}, u => { if (game === g && !g.over) play(pos.find(u), false); }, 450 + Math.random() * 500);
}

/* ---------- the buttons ---------- */
const press = fn => () => { Snd.init(); Lib.vibrate(); fn(); };
$('aHall').onclick = press(showHall);
$('aUndo').onclick = press(() => {
  if (game.over || game.moves.length < (game.you ? 2 : 1)) return;
  const n = pos.side === game.you ? 2 : 1; quitThinking(); if (game.moves.length < n) return;
  game.moves.splice(-n); sans.splice(-n); pos = new Pos(); for (const u of game.moves) pos.make(pos.find(u));
  at = game.moves.length; picked = -1; hint = null; game.aided = true; save(); refresh(); drawLog(); Snd.play('move');
  if (pos.side !== game.you) think();
});
$('aHint').onclick = press(() => {
  if (!yours()) return; const g = game, n = game.moves.length; game.aided = true; save(); $('aHint').disabled = true; $('turn').textContent = 'Cerco…';
  request({hint: true}, u => { if (game === g && g.moves.length === n && !g.over){ at = n; hint = u; picked = -1; refresh(); drawLog(); } }, 250);
});
$('aQuit').onclick = press(() => {
  if (game.moves.length < 4){ delete games[foe.id]; save(); showHall(); return; }
  $('askText').textContent = `Vuoi dare partita vinta a ${foe.name}?`; $('ask').showModal();
});
$('askNo').onclick = () => $('ask').close();
$('askYes').onclick = press(() => { $('ask').close(); if (!game || game.over) return; quitThinking(); at = game.moves.length; picked = -1; hint = null; finish({win: game.you ^ 8, why: 'resa'}); refresh(); drawLog(); });
$('aAgain').onclick = press(() => deal(foe.id, game.you ^ 8));
$('helpOk').onclick = () => $('help').close();
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d){ const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close(); } });

Lib.topBar({help: () => $('help').showModal()});
save(); drawHall(); Lib.offline();
