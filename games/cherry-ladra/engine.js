/* ================= ENGINE (pure game math) ================= */
// The original's reel strips, in order, exactly as the game server defines them (24 positions per reel).
// Codes: M melon, L lemon, O orange, G grape, C cherry, D pear, S star, P plum, 1 BAR, B bell.
const STRIP_CODES = ['MLOGCDSPODC1LGMPGSLDBDGO', 'GLCPLSMDGODBGCDLMSOC1GOD', 'DGLCOSGLMG1DOMCGBPSDLDOP'];
const CODE_SYM = {M:'melon', L:'lemon', O:'orange', G:'grape', C:'cherry', D:'pear', S:'star', P:'plum', '1':'bar', B:'bell'};
const STRIPS = STRIP_CODES.map(s => [...s].map(c => CODE_SYM[c]));const L = STRIPS[0].length;
const PAY3 = {bar:500, star:100, bell:50, cherry:20, melon:10, plum:10, orange:5, lemon:5, pear:2, grape:2};
const LADDER = [0,5,10,10,100,2000];
const MAXWIN = 2000;
const CFG = {
  // fitted to 955 logged spins of the original: two matching symbols (or two stars on the payline) always get
  // the respin; respins complete a little less often than a free reel (pairHit, starHit). The original's Steps
  // (15 seen) paid ~9x bet on average against ~14x here, so stepShare is set to match their total payout.
  // Base game ~76.5%; features trigger on ~0.8% of spins (0.73% seen: 4 Fruit Stops, 3 2x Shuffles, no 10x) and
  // are weighted so the total simulates to ~95.0% over 10M rounds, against the original's 94.59%
  holdChance: 1, stepShare: 0.045, starHold: 1, pairHit: 0.9, starHit: 0.75,
  feat: [['ten',40],['shuffle2',10],['fruit',20],['shuffle4',10],['collect',20]],   // the five bonuses (the user's choice, replacing the fit above); the whole game simulates to ~95%
  // 7 steps nearly always pay 10x, 10 steps ~53x, 15 steps ~1830x (nearly always the 2000x): 15 steps come on 0.5% of all bonuses
  collectSteps: [[7,77.5],[10,20],[15,2.5]],
  // the symbol a Shuffle or the Fruit Stop lands on. Relative weights: they add up to 168.3, so a 50 is about 29.7%
  shuffleSym: [['grape',50],['pear',50],['lemon',20],['orange',20],['plum',10],['melon',10],['cherry',5],['bell',2],['bar',1.3]],
  mystery: [[0,66],[2,18],[3,10],[5,6]]
};
const mod = (n,m) => ((n % m) + m) % m;
const symAt = (r,t,row) => STRIPS[r][mod(t + row, L)];
const lineOf = stops => stops.map((s,r) => symAt(r,s,1));
const randInt = n => Math.floor(Math.random() * n);
// how often each reel lands on each (top-row) position on a fresh spin, counted from the original's server over
// STOP_N logged spins (+1 smoothing); the original's stops are far from uniform. Hold respins land uniformly.
const STOP_N = 955;
const STOP_W = [
  [57,38,41,9,25,36,28,68,63,21,69,27,17,39,74,29,38,33,9,94,40,32,17,51],
  [15,14,93,63,40,31,18,24,38,20,107,58,8,46,39,43,38,7,14,82,18,57,34,48],
  [30,18,16,40,38,15,63,23,28,104,35,42,70,17,52,97,24,31,7,33,13,25,79,55]
];
const STOP_CUM = STOP_W.map(w => { let t = 0; return w.map(x => t += x + 1); });
const weightedStop = r => { const c = STOP_CUM[r], x = Math.random() * c[L - 1]; return c.findIndex(v => x < v); };
const uniformStops = () => [randInt(L), randInt(L), randInt(L)];
// the original shapes the whole line, not each reel: against independent reels, the logged spins show two stars
// on the line ~2.4x as often and grape / pear pairs ~1.3x, while pairs of plum, melon, bell or bar (0 of ~20
// expected), three of a kind and three stars straight away are rare. A drawn line is kept with the chance below
// for its outcome, otherwise drawn again.
const KEEP = {none: .454, 'p:star': 1, 'p:grape': .615, 'p:pear': .511, 'p:lemon': .4, 'p:orange': .36, 'p:cherry': .775,
  'p:bell': .053, 'p:melon': .069, 'p:plum': .069, 'p:bar': .01, three: .128, trig: .027};
function lineClass(s){
  if (starReels(s).length === 3) return 'trig';
  const l = lineOf(s); if (l[0] === l[1] && l[1] === l[2]) return 'three';
  if (lineStarReels(s).length === 2) return 'p:star';
  const p = findPair(l); return p ? 'p:' + p.sym : 'none';
}
const randStops = () => { for (;;){ const s = [0,1,2].map(weightedStop); if (Math.random() < KEEP[lineClass(s)]) return s; } };
// a respun reel lands uniformly, except that an outcome completing the hold is kept only with chance `hit`:
// held pairs completed 29 of 219 times in the logs (13%, free reel 14.5%), two-star respins ~20% (free reel 25%)
function respinOdd(s, r, done, hit){
  const t = s.slice();
  for (;;){ t[r] = randInt(L); if (!done(t) || Math.random() < hit) return t[r]; }
}
const pairRespin = (s, r) => respinOdd(s, r, t => { const l = lineOf(t); return l[0] === l[1] && l[1] === l[2]; }, CFG.pairHit);
const starRespin = (s, r) => respinOdd(s, r, t => starReels(t).length === 3, CFG.starHit);
function pickW(list){ let tot = 0; for (const [,w] of list) tot += w; let x = Math.random() * tot; for (const [v,w] of list){ if ((x -= w) < 0) return v; } return list[list.length-1][0]; }
function evalLine(l){
  const [a,b,c] = l;
  if (a === b && b === c) return {mult: PAY3[a], cells: [0,1,2]};
  const ch = l.map(s => s === 'cherry'), n = ch.filter(Boolean).length;
  if (n === 2) return {mult: 4, cells: [0,1,2].filter(i => ch[i])};
  if (n === 1 && (ch[0] || ch[2])) return {mult: 2, cells: [ch[0] ? 0 : 2]};
  return {mult: 0, cells: []};
}
function findPair(l){
  const [a,b,c] = l; let sym, odd;
  if (a === b && b === c) return null;
  if (a === b){ sym = a; odd = 2; } else if (b === c){ sym = b; odd = 0; } else if (a === c){ sym = a; odd = 1; } else return null;
  return sym === 'star' ? null : {sym, odd};
}
const starReels = stops => [0,1,2].filter(r => [0,1,2].some(row => symAt(r, stops[r], row) === 'star'));
// stars on the payline itself: two of them earn the extra spin for the third (stars elsewhere don't)
const lineStarReels = stops => [0,1,2].filter(r => symAt(r, stops[r], 1) === 'star');
function starCells(stops){ const out = []; for (let r = 0; r < 3; r++) for (let row = 0; row < 3; row++) if (symAt(r, stops[r], row) === 'star') out.push([r,row]); return out; }
const cherryStepAllowed = sym => !['bar','bell','cherry'].includes(sym);
function stopFor(r, sym){ const idx = []; STRIPS[r].forEach((x,i) => { if (x === sym) idx.push(i); }); return mod(idx[randInt(idx.length)] - 1, L); }

// headless round for RTP checks: returns total multiplier
function simRound(){
  let s = randStops(); const sr = starReels(s);
  if (sr.length === 3) return Math.min(MAXWIN, evalLine(lineOf(s)).mult + simFeature(s));
  const respun = () => starReels(s).length === 3 ? Math.min(MAXWIN, evalLine(lineOf(s)).mult + simFeature(s)) : evalLine(lineOf(s)).mult;
  const ls = lineStarReels(s);
  if (ls.length === 2 && Math.random() < CFG.starHold){
    const side = evalLine(lineOf(s)).mult;              // a cherry beside the two stars is paid first
    const odd = [0,1,2].find(r => !ls.includes(r)); s[odd] = starRespin(s, odd);
    return side + respun();
  }
  const line = lineOf(s), p = findPair(line);
  if (p && Math.random() < CFG.holdChance){
    const side = p.sym === 'cherry' ? 0 : evalLine(line).mult;
    if (Math.random() < CFG.stepShare){
      for (let k = 1; k <= L; k++){ const ls = symAt(p.odd, s[p.odd] - k, 1); if (cherryStepAllowed(p.sym) && ls === 'cherry') return side + 20; if (ls === p.sym) return side + PAY3[p.sym]; }
    }
    s[p.odd] = pairRespin(s, p.odd); return side + respun();
  }
  return evalLine(line).mult;
}
function simFeature(stops){
  const f = pickW(CFG.feat);
  if (f === 'ten') return 10;
  if (f === 'shuffle2' || f === 'shuffle4'){ let t = 0; for (let i = 0; i < (f === 'shuffle2' ? 2 : 4); i++) t += PAY3[pickW(CFG.shuffleSym)]; return t; }
  if (f === 'fruit') return PAY3[pickW(CFG.shuffleSym)];
  const steps = pickW(CFG.collectSteps); let s = stops.slice(), n = 0;
  for (let i = 0; i < steps && n < 5; i++){ s = s.map(x => x - 1); n += lineOf(s).filter(x => x === 'cherry').length; }
  return LADDER[Math.min(n,5)];
}
function simulate(n){ let w = 0; for (let i = 0; i < n; i++) w += simRound(); return w / n; }
window.CL2000 = {simulate};
