/* The page: the wall of opponents, the board, and what is saved. */
const $ = id => document.getElementById(id);
const {Pos, uci} = Chess, store = Lib.store('scacchi');
const WORTH = [0, 1, 3, 3, 5, 9, 0], SIGNS = ['♘', '♗', '♖', '♕', '♔'].map(c => c + '\uFE0E');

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
/* ---------- Aspetto: three boards and three sets of pieces ---------- */
const BOARDS = [['legno', 'Legno'], ['verde', 'Verde'], ['grigio', 'Ardesia']], SETS = [['cburnett', 'Classico'], ['staunty', 'Moderno'], ['merida', 'Torneo']];
const sample = new Board($('sample'), () => {}), samplePos = new Pos('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4');
function drawLook(){
  document.documentElement.dataset.board = Look.board; store.set('look', Look);
  $('boards').replaceChildren(...BOARDS.map(([id, name]) => option(name, `<span class="swatch" data-board="${id}"></span>`, Look.board === id, () => { Look.board = id; drawLook(); })));
  $('sets').replaceChildren(...SETS.map(([id, name]) => option(name, ['wK', 'wN', 'bQ'].map(p => `<img src="pieces/${id}/${p}.svg" alt="">`).join(''), Look.set === id, () => { Look.set = id; sample.clear(); drawLook(); })));
  sample.show(samplePos, {last: 'f1c4'});
}
function option(name, inside, on, pick){ const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', on); b.innerHTML = `<span class="pic">${inside}</span>${name}`; b.onclick = () => { Snd.init(); Lib.vibrate(); pick(); }; return b; }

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
let game = null, foe = null, pos = null, sans = [], at = 0, hint = '', quip = 0;
const table = new Board($('board'), m => play(m, true));
function sit(id, fresh){
  quitThinking(); foe = OPPONENTS.find(o => o.id === id); game = games[id]; pos = new Pos(); sans = [];
  for (const u of game.moves){ const m = pos.find(u); sans.push(pos.san(m, SIGNS)); pos.make(m); }
  at = game.moves.length; hint = ''; $('hall').hidden = true; $('table').hidden = false;
  table.clear(); $('foeImg').src = `faces/${id}.webp`; $('foeName').textContent = foe.name;
  say(game.over ? (game.over.win === null ? 'draw' : game.over.win === game.you ? 'lost' : 'won') : 'hello');
  if (fresh) Snd.play('start');
  refresh(); drawLog(); if (!game.over && pos.side !== game.you) think();
}
function say(what){ quip = 2; $('foeSays').className = ''; $('foeSays').textContent = foe.says[what]; }

const viewed = () => { if (at === game.moves.length) return pos; const p = new Pos(); for (let i = 0; i < at; i++) p.make(p.find(game.moves[i])); return p; };
const yours = () => game && !game.over && at === game.moves.length && pos.side === game.you;
function refresh(){
  const p = viewed(), live = at === game.moves.length, last = at ? game.moves[at - 1] : '';
  table.show(p, {you: game.you, legal: yours() ? pos.moves() : [], last, hint, early: live && !game.over && pos.side !== game.you}); drawTrays(p);
  const t = $('turn'), o = game.over; t.className = o && live ? 'end' : '';
  t.textContent = !live ? (at ? `Mossa ${Math.ceil(at / 2)}: ${sans[at - 1]}` : 'Posizione iniziale') : o ? verdict(o) : pos.side === game.you ? (pos.check() ? 'Sei sotto scacco' : 'Tocca a te') : `Muove ${foe.name}`;
  $('back').disabled = !at; $('fwd').disabled = live;
  $('aQuit').hidden = !!o; $('aAgain').hidden = !o;
}
const verdict = o => o.win === null ? {stallo: 'Patta per stallo', materiale: 'Patta: pochi pezzi per il matto', ripetizione: 'Patta per ripetizione', '50 mosse': 'Patta: 50 mosse senza prese'}[o.why] : o.win === game.you ? 'Scacco matto: hai vinto!' : o.why === 'resa' ? 'Hai abbandonato' : 'Scacco matto: hai perso';
// a line of moves; `first` is 8 when black moved first
function drawMoves(list, sans, at, go, first = 0){
  list.replaceChildren(...sans.map((s, i) => { const li = document.createElement('li'), k = i + (first ? 1 : 0); li.textContent = s; if (k % 2 === 0) li.dataset.n = k / 2 + 1; else if (!i) li.dataset.n = '1..'; li.className = i === at - 1 ? 'now' : ''; li.onclick = () => go(i + 1); return li; }));
  const now = list.querySelector('.now'); list.scrollLeft = now ? now.offsetLeft - list.offsetLeft - list.clientWidth / 2 + now.offsetWidth / 2 : 0;
}
const drawLog = () => {};                                             // the game screen shows no list of moves: the arrows browse them
function look(i){ table.pre = ''; at = Math.max(0, Math.min(game.moves.length, i)); hint = ''; refresh(); drawLog(); }
$('back').onclick = () => look(at - 1); $('fwd').onclick = () => look(at + 1);

/* ---------- the pieces taken ---------- */
function drawTrays(p){
  const n = {}; for (const x of p.b) if (x) n[x] = (n[x] || 0) + 1;
  const full = [0, 8, 2, 2, 2, 1], lost = side => [1, 2, 3, 4, 5].flatMap(k => Array(Math.max(0, full[k] - (n[k + side] || 0))).fill(k + side));
  const sum = side => [1, 2, 3, 4, 5].reduce((a, k) => a + (n[k + side] || 0) * WORTH[k], 0), lead = sum(game.you) - sum(game.you ^ 8);
  const show = (el, side, plus) => { const l = lost(side); el.className = 'tray ' + (side ? 'on-light' : 'on-dark'); el.innerHTML = [...new Set(l)].map(x => { const k = l.filter(y => y === x).length; return `<span><img src="${art(x)}" alt="">${k > 1 ? `<sub>${k}</sub>` : ''}</span>`; }).join('') + (plus > 0 ? `<i>+${plus}</i>` : ''); };
  show($('myTray'), game.you ^ 8, lead); show($('foeTray'), game.you, -lead);
}

/* ---------- moving ---------- */
function play(m, mine){
  const cap = Chess.taken(m) & 7, fl = Chess.flag(m); sans.push(pos.san(m, SIGNS)); pos.make(m); game.moves.push(uci(m)); at = game.moves.length; hint = '';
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
  request({foe: foe.id}, u => { if (game === g && !g.over){ play(pos.find(u), false); early(g); } }, 450 + Math.random() * 500);
}
// the move chosen in advance, if it is still allowed now (a pawn reaching the end becomes a queen)
function early(g){
  const u = table.pre; if (!u) return; table.pre = ''; if (g.over || !yours()) return refresh();
  const m = pos.moves().filter(x => Chess.uci(x).slice(0, 4) === u).sort((a, b) => Chess.promo(b) - Chess.promo(a))[0];
  if (!m){ refresh(); Snd.play('wrong'); return; }
  setTimeout(() => { if (game === g && yours() && !g.over){ play(m, true); Lib.vibrate(); } }, 160);
}

/* ---------- the buttons ---------- */
const press = fn => () => { Snd.init(); Lib.vibrate(); fn(); };
$('aQuit').onclick = press(() => {
  if (game.moves.length < 4){ delete games[foe.id]; save(); showHall(); return; }
  $('askText').textContent = `Vuoi dare partita vinta a ${foe.name}?`; $('ask').showModal();
});
$('askNo').onclick = () => $('ask').close();
$('askYes').onclick = press(() => { $('ask').close(); if (!game || game.over) return; quitThinking(); at = game.moves.length; hint = ''; finish({win: game.you ^ 8, why: 'resa'}); refresh(); drawLog(); });
$('aAgain').onclick = press(() => deal(foe.id, game.you ^ 8));
$('helpOk').onclick = () => $('help').close();
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d){ const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close(); } });

Lib.topBar({help: () => $('help').showModal()});
// inside a game or a puzzle the arrow at the top goes back to the list, not out of chess
{ const back = document.querySelector('.tb-back'), label = back.querySelector('span'), out = back.onclick;
  back.onclick = e => { if (!$('hall').hidden) return out(e); e.preventDefault(); Lib.vibrate(); if (!$('quiz').hidden) Quiz.leave(); else showHall(); };
  new MutationObserver(() => label.textContent = $('hall').hidden ? 'Scacchi' : 'Giochi').observe($('hall'), {attributes: true, attributeFilter: ['hidden']}); }
$('tLook').onclick = () => { Snd.init(); Lib.vibrate(); Quiz.tab('look'); };
save(); drawHall(); Lib.offline();
