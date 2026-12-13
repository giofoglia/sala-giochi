/* ================= PRESENTATION =================
   The phone version of THE GAME's Cherry Ladra 2000: same reels, odds, features and sounds (engine.js, sound.js);
   the cabinet is drawn 616 units wide and scaled to the screen, the controls below it are real touch buttons. */
const $ = id => document.getElementById(id);
const ID = 'cherry-ladra', store = Lib.store(ID);
const H = 70;
const BETS = [0.2,0.5,1,2,5,10,25,50,100,200,400,500,1000];      // the casino's stakes (CHF)
const REFILL = 100;                                              // what you start with, and what one tap on +100 adds
const S = {
  credits: store.get('credits', REFILL), betIdx: Math.max(0, Math.min(BETS.length - 1, store.get('bet', 2))),
  state: 'idle', pending: 0, auto: false, hurry: false, waiter: null, skip: false
};
if (!(S.credits >= 0)) S.credits = REFILL;
const bet = () => BETS[S.betIdx];
const cents = v => Math.round(v * 100) / 100;
const fmt = v => cents(v).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const wait = ms => new Promise(r => setTimeout(r, ms));
const broke = () => S.credits + 1e-9 < BETS[0];

/* ---------- saved as you play: iOS may close the app at any moment ----------
   `open` is the stake of a round whose result isn't known yet (given back on the next visit);
   `pending` is a win not collected yet (offered again on the next visit). */
function save(credits = S.credits, pending = S.pending, open = 0){ store.set('credits', cents(credits)); store.set('pending', cents(pending)); store.set('open', open); }
const stats = Object.assign({spins: 0, won: 0, best: 0, bestMult: 0, peak: REFILL, stars: 0, refills: 0}, store.get('stats', {}));
function saveStats(){
  stats.peak = Math.max(stats.peak, cents(S.credits)); store.set('stats', stats);
  Lib.setRecord(ID, stats.best ? `Record ${fmt(stats.best)}` : `Credito ${fmt(S.credits)}`);
}

/* ---------- static parts ---------- */
// backdrop decoration as on the original: small dim gold five-point stars and soft white dots
function drawSparkles(cv, n, color){
  const g = cv.getContext('2d');
  for (let i = 0; i < n; i++){
    const x = Math.random() * cv.width, y = Math.random() * cv.height;
    if (Math.random() < .35){ g.fillStyle = '#d8d8d8'; g.globalAlpha = .25 + Math.random() * .35; g.beginPath(); g.arc(x, y, 1.5 + Math.random() * 2, 0, 7); g.fill(); continue; }
    const r = 3.5 + Math.random() * 4.5, rot = Math.random() * .6;
    g.fillStyle = color; g.globalAlpha = .45 + Math.random() * .45; g.beginPath();
    for (let k = 0; k < 10; k++){ const a = -Math.PI / 2 + rot + k * Math.PI / 5, rr = k % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.fill();
  }
  g.globalAlpha = 1;
}

// the symbols live in one tall image (symbols.webp), each in a 140x84 box: the 120x64 drawing with a margin for its outline
const SHEET = ['cherry','star','bar','bell','melon','plum','orange','lemon','pear','grape'];
const symPos = sym => `0 ${(SHEET.indexOf(sym) * 100 / 9).toFixed(3)}%`;
const symbol = (sym, cls = '') => `<i class="sym ${cls}" style="background-position:${symPos(sym)}"></i>`;
(function buildTop(){
  // ladder plates: [cherries needed, value, left, top, width]
  const lad = [[5,'2000x',8,62,148],[4,'100x',12,100,140],[3,'10x',30,138,126],[2,'10x',10,174,126],[1,'5x',34,210,116]];
  $('ladder').innerHTML = lad.map(([n,v,x,y,w]) => `<div class="loz" data-n="${n}" style="left:${x}px;top:${y}px;width:${w}px"><span class="cl">${symbol('cherry')}</span><span class="v disp">${v.replace('x', '<small>x</small>')}</span></div>`).join('');
  const gm = [[5,'5x',484,64,92],[3,'3x',466,104,92],[2,'2x',486,144,88],[0,'',472,184,88]];
  $('gamb').innerHTML = gm.map(([m,v,x,y,w]) => `<div class="loz gz" data-m="${m}" style="left:${x}px;top:${y}px;width:${w}px">${m ? `<span class="v disp">${v}</span>` : '<span class="dash"></span>'}</div>`).join('');
  $('starstack').insertAdjacentHTML('beforeend', symbol('star').repeat(3));
  $('star100').innerHTML = symbol('star').repeat(3) + '<b>100x</b>';
  drawSparkles($('glassStars'), 28, '#b8902a');
  drawSparkles($('belStars'), 40, '#a8862a');
})();

const reels = [];
(function buildReels(){
  const host = $('reels');
  for (let r = 0; r < 3; r++){
    const bz = document.createElement('div'); bz.className = 'bezel'; bz.style.left = (25 + r * 186) + 'px';
    bz.innerHTML = `<div class="window"><div class="strip"></div><div class="pl"></div><div class="shade"></div><div class="wline"></div><div class="frames">${[[8,54],[72,66],[150,54]].map(([t,h]) => `<div class="fr" style="top:${t}px;height:${h}px"></div>`).join('')}</div></div>`;
    host.appendChild(bz);
    const strip = bz.querySelector('.strip'), cells = [];
    for (let k = 0; k < 5; k++){ const c = document.createElement('div'); c.className = 'cell'; c.innerHTML = '<i class="sym sharp"></i><i class="sym smear"></i>'; strip.appendChild(c); cells.push({el: c, pics: [...c.children], sym: null}); }
    reels.push({r, t: randInt(L), cells, strip, bezel: bz, win: bz.querySelector('.window'), frames: [...bz.querySelectorAll('.fr')]});
  }
})();
// reels are drawn as a cylinder: each cell sits at an angle on the drum, so rows above and below
// the winline are foreshortened like the physical reels in the original
const DRUM_R = 100, DRUM_STEP = .78, WIN_MID = 105;
function render(){
  for (const R of reels){
    const base = Math.floor(R.t);
    for (let k = -1; k <= 3; k++){
      const idx = base + k, c = R.cells[k + 1], sym = STRIPS[R.r][mod(idx, L)];
      if (c.sym !== sym){ c.pics.forEach(p => p.style.backgroundPosition = symPos(sym)); c.sym = sym; }
      const theta = ((idx - R.t) * H + H / 2 - WIN_MID) / H * DRUM_STEP;
      if (Math.abs(theta) > 1.5){ c.el.style.visibility = 'hidden'; continue; }
      c.el.style.visibility = '';
      const yc = WIN_MID + DRUM_R * Math.sin(theta);
      c.el.style.transform = `translateY(${yc - H / 2}px) scaleY(${Math.cos(theta).toFixed(3)})`;
    }
  }
}
const getStops = () => reels.map(R => mod(Math.round(R.t), L));
// the cell element currently showing a given row (only valid while the reel rests on an integer stop)
const cellAt = (r, row) => reels[r].cells[row + 1].el;

/* ---------- tween engine ---------- */
const tweens = new Set(); let raf = 0;
const ease = {
  out: p => 1 - Math.pow(1 - p, 3), inOut: p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2,
  back: p => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); },
  spin: p => { const a = .6, v = 2 / (1 + a); return p < a ? v * p : v * a + v * (p - a) - v * (p - a) * (p - a) / (2 * (1 - a)); }
};
function tween(R, to, dur, e = ease.out, tag = ''){
  return new Promise(res => { tweens.add({R, from: R.t, to, dur: Math.max(1, dur), e, start: performance.now(), res, tag}); if (!raf) raf = requestAnimationFrame(loop); });
}
function loop(now){
  for (const tw of tweens){
    const p = Math.min(1, (now - tw.start) / tw.dur);
    tw.R.t = tw.from + (tw.to - tw.from) * tw.e(p);
    if (p >= 1){ tw.R.t = tw.to; tweens.delete(tw); tw.res(); }
  }
  render();
  raf = tweens.size ? requestAnimationFrame(loop) : 0;
}
function hurry(){
  S.hurry = true; const now = performance.now();
  for (const tw of tweens) if (tw.tag === 'main' && !tw.hurried){ tw.hurried = true; tw.from = tw.R.t; tw.start = now; tw.dur = Math.min(220, tw.dur); tw.e = ease.out; }
}
// spin timing: first reel's run (ms) and the extra delay before each following reel lands. Measured on the
// original (reel windows brighten as each reel lands): stops at ~0.33 s, 0.72 s and 1.12 s after the press
const SPIN_MS = [260, 390];
async function spinReel(i, stop, order, quick){
  const R = reels[i];
  R.win.classList.add('spin');
  await tween(R, R.t + .25, S.hurry ? 30 : 70, ease.inOut);
  const minDist = (quick ? 8 : 12) + order * (quick ? 5 : 9), start = R.t;
  const end = start - minDist - mod((start - minDist) - stop, L);
  await tween(R, end - .22, S.hurry ? 200 : (quick ? 330 : SPIN_MS[0]) + order * (quick ? 240 : SPIN_MS[1]), ease.spin, 'main');
  R.win.classList.remove('spin');
  Snd.reelStop(i);
  await tween(R, end, 160, ease.out);
  R.t = mod(end, L);
}
async function spinReels(stops, which = [0,1,2], quick = false){
  S.hurry = false; if (!quick) Snd.clickSpin();
  await Promise.all(which.map((r, o) => spinReel(r, stops[r], o, quick)));
  S.hurry = false;
}
async function stepReel(i, dir = -1, dur = 260){ Snd.step(); const R = reels[i]; await tween(R, R.t + dir, dur, ease.back); R.t = mod(Math.round(R.t), L); }

/* ---------- display helpers ---------- */
let ledText = '';
function led(status, text){
  $('ledStatus').textContent = status || '';
  if (text !== undefined && text !== ledText){
    ledText = text; const m = $('marquee'); m.textContent = text;
    m.getAnimations().forEach(a => a.cancel());
    const w = m.scrollWidth, box = m.parentElement.clientWidth;
    if (w > box) m.animate([{transform: `translateX(${box}px)`}, {transform: `translateX(${-w}px)`}], {duration: (w + box) * 13, iterations: Infinity});
    else m.style.transform = 'translateX(0)';
  }
}
function msg(t, cls = ''){ const m = $('m1'); m.textContent = t; m.className = cls; }
function showCredits(){ $('m2').textContent = fmt(S.credits); }
function clearMarks(){
  document.querySelectorAll('.fr').forEach(f => f.className = 'fr');
  document.querySelectorAll('.cell.glow').forEach(c => { c.classList.remove('glow'); c.style.removeProperty('--gc'); });
  document.querySelectorAll('.tag').forEach(n => n.remove());
  document.querySelectorAll('.cell.hl-lit,.cell.hl-dim').forEach(c => c.classList.remove('hl-lit', 'hl-dim'));
}
/* Lighting while a Hold / Step waits for START, as measured frame by frame in the original:
   - the two held symbols on the payline blink: ~0.7 s fully lit, ~0.6 s darkened and greyed
   - the reel that will spin again is dimmed, and a light runs over its rows one at a time
     in the order top -> bottom -> middle, ~0.43 s per row */
function holdLights(held, respin){
  const t0 = performance.now(); let timer = 0;
  const tick = () => {
    const t = performance.now() - t0, pairOn = t % 1300 < 700, row = [0, 2, 1][Math.floor(t / 433) % 3];
    held.forEach(r => { const el = cellAt(r, 1), sym = symAt(r, getStops()[r], 1); el.style.setProperty('--gc', GLOW[sym]); el.classList.toggle('hl-lit', pairOn); el.classList.toggle('hl-dim', !pairOn); });
    respin.forEach(r => [0, 1, 2].forEach(rw => { const el = cellAt(r, rw), on = rw === row; el.style.setProperty('--gc', GLOW[symAt(r, getStops()[r], rw)]); el.classList.toggle('hl-lit', on); el.classList.toggle('hl-dim', !on); }));
  };
  tick(); timer = setInterval(tick, 50);
  return {stop(){ clearInterval(timer); document.querySelectorAll('.cell.hl-lit,.cell.hl-dim').forEach(c => c.classList.remove('hl-lit', 'hl-dim')); }};
}
const GLOW = {cherry:'#ff2a1a', star:'#ffd92e', bar:'#ffd92e', bell:'#ffd92e', lemon:'#fff04a', pear:'#ffd23a', orange:'#ff9a1a', plum:'#d23ae0', grape:'#4a7aff', melon:'#7aff4a'};
function glowCell(r, row){ const el = cellAt(r, row), sym = symAt(r, getStops()[r], row); el.style.setProperty('--gc', GLOW[sym]); el.classList.add('glow'); }
const markLine = cells => cells.forEach(r => glowCell(r, 1));
const markCells = list => list.forEach(([r,row]) => glowCell(r, row));
function tagReel(r, text){ const t = document.createElement('div'); t.className = 'tag'; t.textContent = text; reels[r].bezel.appendChild(t); }
const lit = (sel, on) => document.querySelectorAll(sel).forEach(n => n.classList.toggle('lit', on));
function ladderTo(n){ document.querySelectorAll('#ladder .loz').forEach(p => p.classList.toggle('lit', n > 0 && +p.dataset.n <= n)); }

const canGamble = m => S.state === 'win' && S.pending * m <= MAXWIN * bet() + 1e-9;
function refresh(){
  const st = S.state, win = st === 'win', idle = st === 'idle', lend = idle && broke();
  showCredits(); $('betv').textContent = fmt(bet()); $('ledBet').textContent = fmt(bet());
  $('betminus').disabled = !idle || S.betIdx === 0; $('betplus').disabled = !idle || S.betIdx === BETS.length - 1;
  $('maxbet').disabled = !idle || lend; $('addb').disabled = !(idle || win);
  $('betrow').hidden = win; $('winrow').hidden = !win;
  $('gMyst').disabled = !canGamble(5); $('g2x').disabled = !canGamble(2); $('splitb').disabled = !(win && S.pending >= .02);
  $('startb').className = win || st === 'collecting' ? 'collect' : lend ? 'lend' : idle || st === 'await' ? 'go' : '';
  $('startb').classList.toggle('blink', st === 'await' || win);
  $('startl').textContent = win ? 'INCASSA' : st === 'collecting' ? '»' : lend ? `RICARICA ${REFILL}` : 'AVVIO';
}

/* ---------- waiting for START ---------- */
function waitStart(autoMs = 650){
  return new Promise(res => { S.waiter = res; if (S.auto) setTimeout(() => { if (S.waiter === res){ S.waiter = null; res(); } }, autoMs); });
}
// wait for START while a recorded "pending" loop plays (synth beeps if the recording is unavailable);
// loop = null leaves the sound to the caller (Step keeps one loop running across all its presses)
async function awaitPress(autoMs, loop = 'holdPending'){
  S.state = 'await'; refresh();
  if (loop && !Snd.loopRec(loop)) Snd.notify(true);
  await waitStart(autoMs);
  if (loop){ Snd.stopRec(loop); Snd.notify(false); }
  S.state = 'spinning'; refresh();
}

/* ---------- game flow ---------- */
async function spinRound(){
  if (S.credits + 1e-9 < bet()){
    // not enough for this stake: go down to the highest one you can still afford, and let the player look before spinning
    S.auto = false; syncAuto();
    if (broke()){ msg('TASCHE VUOTE'); led('', 'Hai le tasche vuote *'); refresh(); return; }
    while (S.betIdx > 0 && bet() > S.credits + 1e-9) S.betIdx--;
    store.set('bet', S.betIdx); msg('PUNTATA ABBASSATA'); led('', 'Credito insufficiente * Puntata abbassata *'); refresh(); return;
  }
  S.credits = cents(S.credits - bet()); S.state = 'spinning'; save(S.credits, 0, bet()); stats.spins++; clearMarks(); ladderTo(0); lit('#winsign', false); lit('.gz', false); lit('#star100', false);
  msg('BUONA FORTUNA'); led('', 'Sei solo un poverello della chiesa *'); refresh();
  await spinReels(randStops());
  const mult = await resolveRound();
  if (mult > 0) await award(mult); else endRound();
}
function endRound(){
  S.state = 'idle'; S.pending = 0; save(); saveStats();
  if (broke()){ S.auto = false; syncAuto(); msg('TASCHE VUOTE'); led('', 'Hai le tasche vuote * Aggiungi altri ' + REFILL + ' *'); }
  else { msg('FATE LA VOSTRA PUNTATA'); led('', 'Ballati tutta la fresca *'); }
  refresh();
  if (S.auto) setTimeout(() => { if (S.auto && S.state === 'idle') spinRound(); }, 450);
}
async function resolveRound(){
  const stops = getStops(), line = lineOf(stops), sr = starReels(stops);
  if (sr.length === 3) return starWin();
  const ls = lineStarReels(stops);
  if (ls.length === 2 && Math.random() < CFG.starHold) return doStarHold(ls);
  const p = findPair(line);
  if (p && Math.random() < CFG.holdChance) return Math.random() < CFG.stepShare ? doStep(p) : doHold(p);
  return lineWin();
}
function lineWin(){
  const res = evalLine(lineOf(getStops()));
  if (res.mult){ markLine(res.cells); res.cells.length === 3 ? Snd.win3() : Snd.winCherry(); }
  return res.mult;
}
async function starWin(){
  const stops = getStops(), res = evalLine(lineOf(stops));
  markCells(starCells(stops)); if (res.mult === 100) lit('#star100', true);
  return Math.min(MAXWIN, res.mult + await starFeature());
}
// a pair (not of cherries) with a cherry beside it on the payline: the cherry is paid out right away,
// then the respin / step for the third symbol goes ahead and pays separately
async function paySideCherry(pairSym){
  if (pairSym === 'cherry') return;
  const res = evalLine(lineOf(getStops())); if (!res.mult) return;
  markLine(res.cells); Snd.winCherry(); lit('#winsign', true);
  S.state = 'collecting'; refresh(); await wait(500);
  await countIn(Math.round(res.mult * bet() * 100) / 100);
  lit('#winsign', false); clearMarks(); S.state = 'spinning'; refresh();
}
async function doStarHold(sr){
  const odd = [0,1,2].find(r => !sr.includes(r));
  await paySideCherry('star');
  const lights = holdLights(sr, [odd]);
  msg('HOLD'); led('HOLD', 'Hold 2 stelle > rigira 1 rullo *');
  await awaitPress();
  lights.stop(); clearMarks(); const st = getStops(); st[odd] = starRespin(st, odd);
  await spinReels(st, [odd]);
  if (starReels(getStops()).length === 3) return starWin();
  Snd.starMiss();
  const w = lineWin(); if (!w){ msg('FINE DEL BONUS'); await wait(400); } return w;
}
async function doHold(p){
  const held = [0,1,2].filter(r => r !== p.odd);
  await paySideCherry(p.sym);
  const lights = holdLights(held, [p.odd]);
  msg('HOLD'); led('HOLD', 'Hold 2 rulli > rigira 1 rullo *');
  await awaitPress();
  lights.stop(); clearMarks(); const st = getStops(); st[p.odd] = pairRespin(st, p.odd);
  await spinReels(st, [p.odd]);
  if (starReels(getStops()).length === 3) return starWin();
  const w = lineWin(); if (!w){ msg('FINE DEL BONUS'); await wait(400); } return w;
}
/* Step: each START press nudges the odd reel one position until the pair is matched.
   If a cherry lands on the payline first, Cherry Step takes over: its jingle plays once,
   then the other two reels roll on their own, one position at a time, until three cherries line up. */
async function doStep(p){
  const odd = p.odd, held = [0,1,2].filter(r => r !== odd);
  await paySideCherry(p.sym);
  msg('STEP'); led('STEP', 'Pronti per STEP *');
  if (!Snd.loopRec('holdPending')) Snd.notify(true);
  let cherry = false;
  while (true){
    const lights = holdLights(held, [odd]);
    await awaitPress(380, null);
    lights.stop();
    await stepReel(odd);
    const line = lineOf(getStops());
    if (cherryStepAllowed(p.sym) && line[odd] === 'cherry'){ cherry = true; break; }
    clearMarks();
    if (line[odd] === p.sym) break;
  }
  Snd.stopRec('holdPending'); Snd.notify(false);
  if (cherry){
    S.state = 'spinning'; refresh(); clearMarks(); glowCell(odd, 1);
    msg('CHERRY STEP'); led('CHERRY', 'Cherry Step *');
    // the Cherry Step jingle, once (audible part of the recording 0.20-1.64 s)
    if (!Snd.playRec('stepPending', .2, 1.64)) Snd.cherryStep();
    await wait(1500);
    let rolling = held.filter(r => lineOf(getStops())[r] !== 'cherry');
    while (rolling.length){
      await Promise.all(rolling.map(r => stepReel(r, -1, 180)));
      const line = lineOf(getStops());
      rolling.forEach(r => { if (line[r] === 'cherry') glowCell(r, 1); });
      rolling = rolling.filter(r => line[r] !== 'cherry');
      await wait(50);
    }
    clearMarks();
  }
  return lineWin();
}
async function chase(nodes, final, rounds = 2, sound = true){
  const n = nodes.length, total = rounds * n + final;
  for (let s = 0; s <= total; s++){
    nodes.forEach(x => x.classList.remove('lit')); nodes[s % n].classList.add('lit');
    if (sound) Snd.chase();
    await wait(45 + 280 * Math.pow(s / total, 3));
  }
}
async function starFeature(){
  stats.stars++;
  S.state = 'feature'; refresh();
  lit('#lamp', true); lit('#starstack', true);
  msg('STAR FEATURE', 'win'); led('STAR', '3 stelle * Star Feature *');
  await wait(1000);
  // as on the original: the five bonuses flash in turn until START is pressed, which picks one at random at once
  msg('STAR FEATURE: PREMI AVVIO', 'win'); led('STAR', '3 stelle * Premi AVVIO per scegliere il bonus *');
  const nodes = [...document.querySelectorAll('.feat')], order = [0, 1, 3, 4, 2];   // round the panel: collect, 4x, 10x, fruit, 2x
  nodes.forEach(n => n.classList.remove('idle'));
  let k = 0; const flash = setInterval(() => { nodes.forEach(n => n.classList.remove('lit')); nodes[order[k++ % 5]].classList.add('lit'); }, 110);
  S.state = 'await'; refresh();
  if (!Snd.loopRec('starPending')) Snd.notify(true);
  await waitStart(1500);
  clearInterval(flash);
  Snd.stopRec('starPending'); Snd.notify(false);
  S.state = 'feature'; refresh(); msg('STAR FEATURE', 'win');
  const f = pickW(CFG.feat), node = nodes.find(n => n.dataset.f === f); nodes.forEach(n => n.classList.remove('lit')); node.classList.add('lit', 'sel');
  await wait(1000); node.classList.remove('sel');
  let total = 0; clearMarks();
  if (f === 'ten'){ total = 10; led('10x', '10 volte la puntata *'); msg('10x', 'win'); Snd.lineWin(); await wait(1200); }
  else if (f === 'shuffle2' || f === 'shuffle4'){
    const n = f === 'shuffle2' ? 2 : 4;
    for (let i = 0; i < n; i++){
      led(`${i + 1}/${n}`, `Shuffle ${i + 1} di ${n} *`); msg(`SHUFFLE ${i + 1} / ${n}`);
      clearMarks(); const sym = pickW(CFG.shuffleSym);
      Snd.shuffleLoop(true);
      await spinReels([0,1,2].map(r => stopFor(r, sym)), [0,1,2], true);
      Snd.shuffleLoop(false);
      markLine([0,1,2]); total += PAY3[sym]; Snd.win3();
      msg(`VINCITA: ${fmt(total * bet())}`, 'win'); await wait(1300);
    }
  }
  else if (f === 'fruit'){
    led('FRUIT', 'Fruit Stop *'); msg('FRUIT STOP');
    // the symbol is drawn first (same odds as the Shuffles); it is put in a random cell of the window, and the light ends there
    const order = [[0,0],[1,0],[2,0],[2,1],[2,2],[1,2],[0,2],[0,1],[1,1]];
    const sym = pickW(CFG.shuffleSym), target = randInt(9), [pr, prow] = order[target];
    const landing = uniformStops(); landing[pr] = mod(stopFor(pr, sym) + 1 - prow, L);   // (stopFor puts it on the middle row)
    Snd.fruitLoop(true); await spinReels(landing, [0,1,2], true);
    const frames = order.map(([r,row]) => reels[r].frames[row]);
    let i = 0, running = true; led('FRUIT', 'Fruit Stop * Premi AVVIO *');
    (async () => { while (running){ frames.forEach(fr => fr.classList.remove('chase')); frames[i % 9].classList.add('chase'); i++; await wait(85); } })();
    S.state = 'await'; refresh(); await waitStart(1400); S.state = 'feature'; refresh();
    running = false; await wait(90);
    const extra = 8 + mod(target + 1 - i - 8, 9);   // 8 to 16 more steps, however many end on the target
    for (let s = 0; s < extra; s++){ frames.forEach(fr => fr.classList.remove('chase')); frames[i % 9].classList.add('chase'); i++; await wait(70 + 320 * Math.pow(s / extra, 3)); }
    Snd.fruitLoop(false);
    frames.forEach(fr => fr.classList.remove('chase')); reels[pr].frames[prow].classList.add('pick');
    led('FRUIT', `Fruit Stop * ${({cherry:'ciliegia',lemon:'limone',orange:'arancia',plum:'prugna',pear:'pera',grape:'uva',melon:'melone',bell:'campana',bar:'bar',star:'stella'}[sym] || sym).toUpperCase()} *`); Snd.featureIntro(); await wait(1000);
    clearMarks();
    await spinReels([0,1,2].map(r => stopFor(r, sym)), [0,1,2], true);
    markLine([0,1,2]); total = PAY3[sym]; Snd.win3(); await wait(900);
  }
  else {
    // second mini game: 7, 10 and 15 steps flash in turn until START, which picks one at once
    const choices = [7, 10, 15]; let j = 0, n = 0;
    const show = v => { led(`${v}`, `Cherry Collect * ${v} passi *`); msg(`CHERRY COLLECT: ${v} PASSI`, 'win'); };
    const fl = setInterval(() => show(choices[j++ % 3]), 150);
    S.state = 'await'; refresh();
    if (!Snd.loopRec('starPending')) Snd.notify(true);
    await waitStart(1500);
    clearInterval(fl); Snd.stopRec('starPending'); Snd.notify(false);
    S.state = 'feature'; refresh();
    const steps = pickW(CFG.collectSteps);
    show(steps);
    await wait(1100);
    for (let i = 0; i < steps && n < 5; i++){
      await Promise.all([0,1,2].map(r => stepReel(r)));
      const line = lineOf(getStops()), c = line.filter(s => s === 'cherry').length;
      if (c){ n = Math.min(5, n + c); line.forEach((s,r) => { if (s === 'cherry') glowCell(r, 1); }); ladderTo(n); Snd.collectWin(n); }
      led(`${steps - i - 1}`, `Ciliegie ${n} * Passi rimasti ${steps - i - 1} *`);
      await wait(c ? 800 : 280);
      document.querySelectorAll('.cell.glow').forEach(c => c.classList.remove('glow'));
    }
    total = LADDER[n];
    if (n >= 5){ Snd.maxWin(); led('2000x', 'VINCITA MASSIMA * 2000x *'); msg('VINCITA MASSIMA 2000x', 'win'); await wait(2500); }
    await wait(700);
  }
  lit('.feat', false); nodes.forEach(n => n.classList.add('idle')); lit('#lamp', false); lit('#starstack', false);
  return total;
}

/* ---------- win, gamble, collect ---------- */
let previewTimer = 0;
function startPreview(){
  stopPreview(); const opts = [5,3,2].filter(m => canGamble(m)); if (!opts.length) return;
  let i = 0;
  const tick = () => { const m = opts[i++ % opts.length]; lit('.gz', false); document.querySelector(`.gz[data-m="${m}"]`).classList.add('lit'); led(`${m}x`, `${fmt(S.pending)}-${fmt(S.pending * m)}`); };
  tick(); previewTimer = setInterval(tick, 750); if (!Snd.loopRec('gamblePending')) Snd.suspense(true);
}
function stopPreview(){ clearInterval(previewTimer); previewTimer = 0; Snd.stopRec('gamblePending'); Snd.suspense(false); }
async function award(mult){
  S.pending = cents(mult * bet()); S.state = 'win'; stats.bestMult = Math.max(stats.bestMult, mult); save();
  lit('#winsign', true); msg('VINCITA: ' + fmt(S.pending), 'win');
  refresh(); startPreview();
  if (S.auto){ await wait(mult >= 50 ? 1800 : 1000); if (S.state === 'win') await collect(); }
}
// `left` is what stays at risk after this (half a win, when the other half is gambled on). The whole amount is saved
// before the count-up starts, so closing the app halfway neither loses nor doubles it
async function countIn(amount, left = 0){
  save(S.credits + amount, left); stats.won = cents(stats.won + amount); stats.best = Math.max(stats.best, amount);
  const from = S.credits, units = Math.max(1, Math.round(amount / bet() * 4)), dur = Math.min(3200, 350 + units * 45), t0 = performance.now();
  S.skip = false; if (!Snd.loopRec('collecting')) Snd.counter(true);
  while (true){
    const p = S.skip ? 1 : Math.min(1, (performance.now() - t0) / dur);
    S.credits = from + amount * p; showCredits(); msg('VINCITA: ' + fmt(amount * (1 - p)), 'win');
    if (p >= 1) break; await wait(30);
  }
  Snd.stopRec('collecting'); Snd.counter(false);
  S.credits = Math.round((from + amount) * 100) / 100; showCredits();
  saveStats();
}
async function collect(){
  if (S.state !== 'win') return;
  stopPreview(); S.state = 'collecting'; refresh(); led('', `Incassa ${fmt(S.pending)} *`);
  await countIn(S.pending);
  lit('#winsign', false); clearMarks(); lit('#star100', false); ladderTo(0); lit('.gz', false);
  endRound();
}
async function gamble(kind){
  const top = kind === '2x' ? 2 : 5;
  if (!canGamble(top)) return;
  stopPreview(); S.state = 'gamble'; refresh();
  const mults = kind === '2x' ? [2,0] : [5,3,2,0];
  const plates = mults.map(m => document.querySelector(`.gz[data-m="${m}"]`));
  const m = kind === '2x' ? (Math.random() < .5 ? 2 : 0) : pickW(CFG.mystery);
  led('RISCHIO', kind === '2x' ? `${fmt(S.pending)}-${fmt(S.pending * 2)}` : 'Rischio mistero *');
  if (kind === '2x'){ Snd.suspense(true); await chase(plates, mults.indexOf(m), 4, false); Snd.suspense(false); }
  else { Snd.mysterySpin(true); await chase(plates, mults.indexOf(m), 4, false); Snd.mysterySpin(false); }
  S.pending = cents(S.pending * m); save();
  if (m === 0){ Snd.gambleLose(); lit('#winsign', false); clearMarks(); msg('RISCHIO PERSO'); led('', 'Rischio perso *'); await wait(1200); lit('.gz', false); endRound(); return; }
  Snd.gambleWin(Math.round(Math.log2(S.pending / bet())) > 6 ? 3 : m >= 5 ? 2 : m >= 3 ? 1 : 0);
  S.state = 'win'; msg('VINCITA: ' + fmt(S.pending), 'win'); refresh(); await wait(500); if (S.state === 'win') startPreview();
}
async function gambleSplit(){
  if (S.state !== 'win' || S.pending < .02) return;
  stopPreview(); const half = Math.floor(S.pending * 50) / 100;
  S.state = 'collecting'; refresh(); led('METÀ', `Metà * ${fmt(half)} nel credito *`);
  await countIn(half, cents(S.pending - half));
  S.pending = Math.round((S.pending - half) * 100) / 100; S.state = 'win';
  msg('VINCITA: ' + fmt(S.pending), 'win'); refresh(); startPreview();
}
function refill(){
  if (S.state !== 'idle' && S.state !== 'win') return;          // (while a win is being counted in, the meter is moving)
  Snd.coin(); S.credits = cents(S.credits + REFILL); stats.refills++; save(); saveStats();
  if (S.state === 'idle'){ msg(`+${REFILL} CREDITI`); led('', 'Credito aggiunto * Ballati tutta la fresca *'); }
  refresh();
}

/* ---------- controls ---------- */
function onStart(){
  Snd.init(); Lib.vibrate();
  switch (S.state){
    case 'idle': broke() ? refill() : spinRound(); break;
    case 'spinning': hurry(); break;
    case 'await': if (S.waiter){ const w = S.waiter; S.waiter = null; w(); } break;
    case 'win': collect(); break;
    case 'collecting': S.skip = true; break;
  }
}
function setBet(i){ if (S.state !== 'idle') return; Snd.init(); Lib.vibrate(); S.betIdx = Math.max(0, Math.min(BETS.length - 1, i)); Snd.bet(S.betIdx); store.set('bet', S.betIdx); refresh(); }
function syncAuto(){ $('autob').setAttribute('aria-pressed', S.auto); }
const tap = fn => () => { Snd.init(); Snd.btn(); Lib.vibrate(); fn(); };
$('startb').onclick = onStart;
$('addb').onclick = () => { Snd.init(); Lib.vibrate(); refill(); };
$('betminus').onclick = () => setBet(S.betIdx - 1); $('betplus').onclick = () => setBet(S.betIdx + 1);
$('maxbet').onclick = () => { let i = BETS.length - 1; while (i > 0 && BETS[i] > S.credits + 1e-9) i--; setBet(i); };
$('g2x').onclick = tap(() => gamble('2x')); $('gMyst').onclick = tap(() => gamble('mystery')); $('splitb').onclick = tap(gambleSplit);
$('autob').onclick = tap(() => { if (!S.auto && S.state === 'idle' && broke()) return; S.auto = !S.auto; syncAuto(); if (S.auto){ if (S.state === 'idle') spinRound(); else if (S.state === 'win') collect(); else if (S.state === 'await') onStart(); } });

/* ---------- paytable and rules: one sheet to scroll ---------- */
const combo = (a, b, c) => [a,b,c].map(s => s === '-' ? '<span class="dash"></span>' : s === 'any' ? '<span class="any">UNA<br>QUALSIASI</span>' : symbol(s)).join('');
const RULES = [
  ['Vincite', () => {
    const rows = [['bar','bar','bar',500],['star','star','star',100],['bell','bell','bell',50],['cherry','cherry','cherry',20],['plum','plum','plum',10],['melon','melon','melon',10],
      ['orange','orange','orange',5],['lemon','lemon','lemon',5],['cherry','cherry','any',4],['pear','pear','pear',2],['grape','grape','grape',2],['cherry','-','-',2],['-','-','cherry',2]];
    return `<p>Con la puntata attuale di ${fmt(bet())}:</p><div class="ptab">${rows.map(([a,b,c,m]) => `<div class="combo">${combo(a, b, c)}</div><small>${m}x</small><b>${fmt(m * bet())}</b>`).join('')}</div>`;
  }],
  ['Linea vincente', () => '<p>Una sola linea, la riga centrale. Una ciliegia da sola paga solo sul rullo di sinistra o di destra.</p>'],
  ['Hold e Step', () => '<p>Con due simboli uguali sulla linea, AVVIO gioca Hold o Step.</p><p><b>Hold</b>: i due rulli uguali restano fermi e il terzo gira di nuovo.</p><p><b>Step</b>: ogni AVVIO sposta il terzo rullo di una posizione, finché i tre simboli sono uguali.</p><p><b>Cherry Step</b>: se durante Step una ciliegia finisce sulla linea, gli altri due rulli avanzano finché le ciliegie sono tre. Non vale con BAR e campane.</p><p><b>Due stelle sulla linea</b> restano ferme mentre il terzo rullo cerca la terza.</p>'],
  ['Star Feature', () => '<p>Tre stelle ovunque sui rulli. AVVIO ferma le luci su uno dei cinque bonus.</p><p><b>2x e 4x Shuffle</b>: 2 o 4 giri, ognuno con un tris garantito.</p><p><b>10x</b>: 10 volte la puntata.</p><p><b>Fruit Stop</b>: una luce corre sui nove simboli. AVVIO la ferma e quel simbolo diventa un tris.</p><p><b>Cherry Collect</b>: 7, 10 o 15 passi dei rulli, e ogni ciliegia sulla linea viene raccolta. 1 paga 5x, 2 o 3 pagano 10x, 4 pagano 100x, 5 pagano 2000x.</p>'],
  ['Rischio', () => '<p>Dopo una vincita premi INCASSA, oppure rischiala.</p><p><b>2x</b>: doppio o niente. <b>Mistero</b>: 5x, 3x, 2x o niente. <b>Metà</b>: metà va nel credito e continui con il resto.</p><p>I crediti sono finti: tocca +' + REFILL + ' per aggiungerne quando vuoi.</p>'],
  ['I tuoi numeri', () => `<dl>${[['Vincita più alta', fmt(stats.best)],['Moltiplicatore più alto', stats.bestMult + 'x'],['Credito più alto', fmt(stats.peak)],['Giri', stats.spins.toLocaleString('en-US')],['Star Feature', stats.stars],['Ricariche', stats.refills]].map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`]
];
function openInfo(){ if (S.auto){ S.auto = false; syncAuto(); } $('infobody').innerHTML = RULES.map(([t, body]) => `<section><h2>${t}</h2>${body()}</section>`).join(''); $('info').showModal(); $('infobody').scrollTop = 0; }
$('iclose').onclick = () => { Lib.vibrate(); $('info').close(); };
Lib.topBar({help: () => { Lib.vibrate(); openInfo(); }});
addEventListener('lib-setting', e => { if (e.detail.name !== 'sound') return; if (e.detail.value){ Snd.init(); Snd.coin(); } else { Lib.audioSession(); Snd.stopAll(); Snd.stopAllRec(); } });

// sent to the back: no sound, and no automatic spins nobody is watching
document.addEventListener('visibilitychange', () => {
  if (document.hidden){ S.auto = false; syncAuto(); if (Snd.ctx) Snd.ctx.suspend().catch(() => {}); }
  else if (Snd.ctx) Snd.ctx.resume().catch(() => {});
});

/* ---------- fit to screen: the cabinet takes the width, unless that would squeeze the controls ---------- */
const CAB_W = 616, CAB_H = 646, CONTROLS_MIN = 208;
function fit(){
  const room = document.body.clientHeight - document.querySelector('.topbar').offsetHeight - CONTROLS_MIN - parseFloat(getComputedStyle($('controls')).paddingBottom);
  const s = Math.min((document.body.clientWidth - 8) / CAB_W, room / CAB_H, 1.1);
  $('machine').style.transform = `scale(${s})`; $('sizer').style.width = CAB_W * s + 'px'; $('sizer').style.height = CAB_H * s + 'px';
}
fit(); new ResizeObserver(fit).observe(document.body); new ResizeObserver(fit).observe(document.querySelector('.topbar'));   // (iOS may report the notch late, with no resize event)

/* ---------- start: first settle what the last visit left open ---------- */
Snd.preload(); render();
(function comeBack(){
  const open = store.get('open', 0), won = store.get('pending', 0);
  if (won > 0){ S.pending = won; S.state = 'win'; lit('#winsign', true); msg('VINCITA: ' + fmt(won), 'win'); refresh(); startPreview(); return; }
  if (open > 0){ S.credits = cents(S.credits + open); save(); msg('PUNTATA RESTITUITA'); led('', 'Giro interrotto * Puntata restituita *'); }
  else { msg(broke() ? 'TASCHE VUOTE' : 'FATE LA VOSTRA PUNTATA'); led('', 'Ballati tutta la fresca *'); }
  refresh();
})();
document.fonts.ready.then(() => { const t = ledText; ledText = ''; led($('ledStatus').textContent, t); });
Lib.offline();
