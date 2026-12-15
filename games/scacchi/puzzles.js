/* The puzzles: 2,000 positions from real games, rated 600 to 1600 (puzzles.txt, chosen from the open collection of lichess.org).
   One line each: id, rating, themes (the letters below), position, moves. The first move is the opponent's, then it is your turn. */
const Quiz = (() => {
  const THEMES = [
    ['Matti'],
    ['a', 'Matto in 1', 'Una mossa e la partita è finita.'], ['b', 'Matto in 2', 'Due mosse e il re non ha scampo.'], ['c', 'Matto in 3', 'Tre mosse forzate fino al matto.'],
    ['i', 'Matto del corridoio', 'Il re è chiuso dietro ai suoi pedoni.'],
    ['Tattiche'],
    ['d', 'Forchetta', 'Un pezzo ne attacca due insieme.'], ['e', 'Inchiodatura', 'Il pezzo davanti non può spostarsi.'], ['f', 'Infilata', 'Il pezzo davanti scappa e cade quello dietro.'],
    ['g', 'Attacco di scoperta', 'Un pezzo si sposta e libera l’attacco di un altro.'], ['h', 'Pezzo indifeso', 'Nessuno lo protegge: si può prendere.'], ['j', 'Pezzo in trappola', 'È attaccato e non ha case dove fuggire.'],
    ['k', 'Deviazione', 'Il difensore è costretto ad andarsene.'], ['l', 'Adescamento', 'Un pezzo è attirato sulla casa sbagliata.'], ['m', 'Sacrificio', 'Dai qualcosa adesso per avere di più dopo.'],
    ['n', 'Mossa intermedia', 'Prima di riprendere c’è una mossa più forte.'],
    ['Finali e difesa'],
    ['o', 'Pedone avanzato', 'Un pedone vicino alla promozione decide tutto.'], ['q', 'Finali', 'Pochi pezzi, e ogni mossa conta.'], ['p', 'Difesa', 'Una sola mossa ti salva.'],
    ['Le aperture'],
    ['s', 'Sistema di Londra', 'Da partite aperte con d4 e Af4, col bianco.'], ['r', 'Caro-Kann', 'Da partite aperte con 1.e4 c6, col nero.']
  ];
  const THEME = Object.fromEntries(THEMES.filter(t => t[1]).map(t => [t[0], t])), TELLS = 'ijfdeklgnhomcbapq';      // which theme to name when a puzzle has several: the most telling first
  const CHEERS = ['Pio! Esatto!', 'Pio pio! Giusta!', 'Che occhio!', 'Pio! Bravura pura!'];
  const WAIT = [1, 3, 7];                                               // a puzzle you got wrong comes back after these days, then it is learnt

  /* what is saved: rating and how many counted, row: solved one after the other, done: {id: 1 solved alone | 0 not}, again: {id: [step, day it is due]}, next: the one waiting in Allenamento */
  const my = Object.assign({rating: 1100, played: 0, row: 0, best: 0, done: {}, again: {}, next: ''}, store.get('quiz', {}));
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5); };
  const due = () => Object.keys(my.again).filter(id => my.again[id][1] <= today());
  const points = () => Math.round(my.rating);
  function keep(){ store.set('quiz', my); if (/^($|Problemi)/.test(Lib.getRecord('scacchi')) && my.played) Lib.setRecord('scacchi', `Problemi: ${points()} punti`); }

  let all = null, byId = null, loading = null;
  const load = () => loading ||= fetch('puzzles.txt').then(r => { if (!r.ok) throw r.status; return r.text(); }).then(t => {
    all = t.trim().split('\n').map(l => { const [id, r, themes, fen, moves] = l.split('|'); return {id, r: +r, themes, fen, moves: moves.split(' ')}; }); byId = Object.fromEntries(all.map(p => [p.id, p]));
  }).catch(e => { loading = null; throw e; });

  /* ---------- the list ---------- */
  function badge(){ const n = due().length; $('due').hidden = !n; $('due').textContent = n; }
  function mini(p){                                                     // the position as you will find it, after the opponent's move
    const q = new Pos(p.fen); q.make(q.find(p.moves[0])); const you = q.side, o = [];
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && q.b[s]){ const x = you ? 7 - (s & 7) : s & 7, y = you ? s >> 4 : 7 - (s >> 4); o.push(`<img src="${art(q.b[s])}" alt="" style="left:${x * 12.5}%;top:${y * 12.5}%">`); }
    return o.join('');
  }
  const days = n => n <= 1 ? 'domani' : `tra ${n} giorni`;
  async function drawList(){
    badge(); $('points').textContent = points(); $('row').textContent = my.row > 1 ? `${my.row} risolti di fila` : my.best > 1 ? `Serie migliore: ${my.best}` : 'Cresce quando risolvi';
    const d = due().length, next = Math.min(...Object.values(my.again).map(a => a[1]));
    $('again').disabled = !d; $('againText').textContent = d ? (d === 1 ? 'Un problema sbagliato ti aspetta' : `${d} problemi sbagliati ti aspettano`) : next < Infinity ? `Niente per oggi. Il prossimo torna ${days(next - today())}` : 'Qui tornano quelli che sbagli';
    try { await load(); } catch (e){ $('row').textContent = 'Non riesco ad aprire i problemi. Riprova.'; return; }
    $('mini').innerHTML = mini(nextTrain());
    const of = {}, got = {}; for (const p of all) for (const t of p.themes){ of[t] = (of[t] || 0) + 1; if (my.done[p.id]) got[t] = (got[t] || 0) + 1; }
    $('themes').replaceChildren(...THEMES.map(([t, name, what]) => {
      const li = document.createElement('li'); if (!name){ li.className = 'head'; li.textContent = t; return li; }
      const b = document.createElement('button'); b.type = 'button'; b.dataset.theme = t; b.innerHTML = `<b>${name}</b><small>${what}</small><span><em>${got[t] || 0}</em> / ${of[t] || 0}</span>`;
      b.onclick = press(() => start('theme', t)); li.append(b); return li;
    }));
  }
  function tab(t){
    if (t === true) t = 'quiz'; if (!['foes', 'quiz', 'look'].includes(t)) t = 'foes'; store.set('tab', t);
    for (const [k, b, pane] of [['foes', 'tFoes', 'foesPane'], ['quiz', 'tQuiz', 'quizPane'], ['look', 'tLook', 'lookPane']]){ $(b).setAttribute('aria-selected', t === k); $(pane).hidden = t !== k; }
    $('hall').scrollTop = 0; if (t === 'quiz') drawList(); else badge(); if (t === 'look') drawLook(); if (t === 'foes') drawHall();
  }
  $('tQuiz').onclick = press(() => tab('quiz')); $('tFoes').onclick = press(() => tab('foes'));
  $('train').onclick = press(() => start('train')); $('again').onclick = press(() => start('again'));

  /* ---------- choosing the next one ---------- */
  const near = (list, r, n) => { const l = list.map(p => [Math.abs(p.r - r), p]).sort((a, b) => a[0] - b[0]).slice(0, n); return l.length ? l[Math.floor(Math.random() * l.length)][1] : null; };
  const unseen = list => { const a = list.filter(p => !(p.id in my.done)), b = a.length ? a : list.filter(p => !my.done[p.id]); return b.length ? b : list; };
  const level = spread => Math.max(600, Math.min(1600, my.rating + (Math.random() + Math.random() - 1) * spread));
  function nextTrain(){ if (!byId[my.next]){ my.next = near(unseen(all), level(170), 6).id; keep(); } return byId[my.next]; }
  function choose(){
    if (mode === 'train') return nextTrain();
    if (mode === 'again'){ const l = due().filter(id => byId[id]).sort((a, b) => my.again[a][1] - my.again[b][1]); return l.length ? byId[l[0]] : null; }
    const list = all.filter(p => p.themes.includes(theme)), l = list.filter(p => !cur || p.id !== cur.p.id); return near(unseen(l), level(120), 6);
  }

  /* ---------- on the board ---------- */
  let mode = 'train', theme = '', cur = null, timer = 0;                // cur: {p, pos, sans, i: moves played, at: the one shown, wrong, aided, over}
  const board = new Board($('qBoard'), answer);
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const say = (who, text) => { const o = OPPONENTS.find(x => x.id === who); if ($('qName').textContent !== o.name){ $('qImg').src = `faces/${who}.webp`; $('qName').textContent = o.name; } $('qSays').textContent = text; };
  async function start(m, t = ''){
    try { await load(); } catch (e){ return; }
    mode = m; theme = t; cur = null; const p = choose(); if (!p) return drawList();
    $('hall').hidden = true; $('quiz').hidden = false; open(p);
  }
  function open(p){
    const pos = new Pos(p.fen), you = pos.side ^ 8; cur = {p, pos, you, sans: [], i: 0, at: 0, wrong: false, aided: false, over: false, help: 0};
    board.clear(); board.show(pos, {you}); buttons(); moves();
    $('qTag').textContent = mode === 'train' ? 'Allenamento' : mode === 'theme' ? THEME[theme][1] : `Ripasso: ${due().length === 1 ? 'ultimo' : 'ne restano ' + due().length}`;
    $('qTurn').className = ''; $('qTurn').textContent = you ? 'Muove il nero' : 'Muove il bianco'; $('qRate').textContent = '';
    say('anselmo', you ? 'Hai il nero. Trova la mossa migliore.' : 'Hai il bianco. Trova la mossa migliore.');
    later(theirs, 650);
  }
  const last = () => cur.i ? cur.p.moves[cur.i - 1] : '';
  const live = (o = {}) => board.show(cur.pos, {you: cur.you, legal: cur.pos.moves(), last: last(), ...o});
  function make(m){
    const c = cur, mine = c.pos.side === c.you, cap = Chess.taken(m); c.sans.push(c.pos.san(m, SIGNS)); c.pos.make(m); c.i++; c.at = c.i; c.help = 0;
    Snd.play(c.pos.check() ? 'check' : Chess.flag(m) === 2 ? 'castle' : Chess.promo(m) ? 'promote' : cap ? 'capture' : mine ? 'move' : 'foe'); moves();
  }
  function theirs(){ make(cur.pos.find(cur.p.moves[cur.i])); live(); buttons(); }
  // the collection's move, or any move that gives mate
  function answer(m){
    const c = cur, u = uci(m), good = c.p.moves[c.i]; c.pos.make(m); const mate = c.pos.check() && !c.pos.moves().length;
    if (u !== good && !mate){
      const sign = {s: Chess.to(m), ok: false}; board.show(c.pos, {you: c.you, last: u, sign}); Snd.play('wrong'); fail(); say('anselmo', 'Non è questa. Riprova, o guarda la soluzione.'); c.busy = true; buttons();
      later(() => { c.pos.unmake(m); c.busy = false; live(); buttons(); }, 900); return;
    }
    c.pos.unmake(m); if (mate && u !== good) c.p = {...c.p, moves: [...c.p.moves.slice(0, c.i), u]};
    make(m); const end = c.i >= c.p.moves.length; board.show(c.pos, {you: c.you, last: u, sign: {s: Chess.to(m), ok: true}});
    if (end) finish(); else { buttons(); say('anselmo', 'Giusta. E adesso?'); later(theirs, 700); }
  }
  // the first mistake decides, at once: closing the app doesn't save you
  function fail(){ if (cur.wrong || cur.over) return; cur.wrong = true; record(false); }
  function record(ok){
    const c = cur, id = c.p.id, clean = ok && !c.aided, was = my.again[id]; c.was = points();
    if (mode === 'train'){
      if (!ok || !c.aided){ const e = 1 / (1 + 10 ** ((c.p.r - my.rating) / 400)), k = my.played < 15 ? 56 : my.played < 40 ? 32 : 20; my.rating = Math.max(400, Math.min(2200, my.rating + k * ((ok ? 1 : 0) - e))); my.played++; }
      if (clean) my.best = Math.max(my.best, ++my.row); else if (!ok) my.row = 0;
      my.next = '';
    }
    my.done[id] = clean || my.done[id] ? 1 : 0;
    if (!clean) my.again[id] = [0, today() + WAIT[0]];
    else if (was && was[1] <= today()){ const n = was[0] + 1; if (n < WAIT.length) my.again[id] = [n, today() + WAIT[n]]; else delete my.again[id]; }
    c.back = !clean ? `Torna ${days(WAIT[0])}` : was ? (my.again[id] ? `Torna ${days(my.again[id][1] - today())}` : 'Imparato') : '';
    keep();
  }
  function finish(){
    const c = cur; c.over = true; if (!c.wrong) record(true);
    const t = [...TELLS].find(x => c.p.themes.includes(x)), clean = !c.wrong && !c.aided, about = t ? THEME[mode === 'theme' && c.p.themes.includes(theme) && theme < 'r' ? theme : t] : null, tell = about ? `${about[1]}. ${about[2]}` : '';
    if (clean){ say('briciola', tell ? `${'ab'.includes(about[0]) ? CHEERS[0] : CHEERS[c.p.r % CHEERS.length]} ${about[1]}.` : CHEERS[0]); later(() => Snd.play('solved'), 180); } else say('anselmo', tell);
    $('qTag').textContent = `Problema da ${c.p.r}`; $('qTurn').className = clean ? 'good' : 'end'; $('qTurn').textContent = clean ? 'Risolto!' : c.shown ? 'La soluzione era questa' : c.wrong ? 'Trovata, dopo un errore' : 'Risolto con l’aiuto';
    const d = points() - c.was; $('qRate').innerHTML = mode === 'train' ? `<b>${points()}</b>${d ? ` ${d > 0 ? '+' : '−'}${Math.abs(d)}` : ''}` : c.back;
    buttons(); badge();
  }

  /* ---------- the buttons and the line of moves ---------- */
  function buttons(){
    const c = cur, wait = c.over || c.busy || c.pos.side !== c.you; $('qHint').hidden = $('qShow').hidden = c.over; $('qHint').disabled = wait || c.help > 1; $('qShow').disabled = wait; $('qNext').hidden = !c.over;
    $('qNext').textContent = mode === 'again' && !due().length ? 'Fine' : 'Prossimo'; $('qBack').disabled = !c.over || !c.at; $('qFwd').disabled = !c.over || c.at === c.i;
  }
  const moves = () => drawMoves($('qList'), cur.sans, cur.at, look, new Pos(cur.p.fen).side);
  function look(i){
    const c = cur; if (!c.over) return; c.at = Math.max(0, Math.min(c.i, i)); const q = new Pos(c.p.fen); for (let k = 0; k < c.at; k++) q.make(q.find(c.p.moves[k]));
    board.show(q, {you: c.you, last: c.at ? c.p.moves[c.at - 1] : ''}); buttons(); moves();
  }
  $('qBack').onclick = () => look(cur.at - 1); $('qFwd').onclick = () => look(cur.at + 1);
  $('qHint').onclick = press(() => {
    const c = cur, u = c.p.moves[c.i]; c.aided = true; c.help++; live({hint: c.help > 1 ? u.slice(0, 4) : u.slice(0, 2)}); buttons();
    say('anselmo', c.help > 1 ? 'Ecco anche la casella dove va.' : 'Guarda bene questo pezzo.');
  });
  $('qShow').onclick = press(() => {
    fail(); const c = cur; c.busy = c.shown = true; say('anselmo', 'Guarda con calma, poi ripassa con le frecce.');
    const step = () => { const m = c.pos.find(c.p.moves[c.i]); make(m); board.show(c.pos, {you: c.you, last: last()}); if (c.i >= c.p.moves.length){ c.busy = false; finish(); } else { buttons(); later(step, 900); } }; step();
  });
  $('qNext').onclick = press(() => { const p = choose(); p ? open(p) : leave(); });
  function leave(){ clearTimeout(timer); cur = null; $('quiz').hidden = true; $('hall').hidden = false; tab('quiz'); }
  $('qLeave').onclick = press(leave);

  tab(store.get('tab', 'foes'));
  return {my, due, load, start, leave, tab, today, keep, drawList, board, get cur(){ return cur; }, get all(){ return all; }, get open(){ return !$('quizPane').hidden; }};
})();
