/* ---------- sound: synthesized to match the original's measured profiles ---------- */
const Snd = {
  ctx: null, out: null, loops: {},
  init(){
    // iOS also has an 'interrupted' state (a call, Siri, the app sent to the back)
    Lib.audioSession();
    if (this.ctx){ this.wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); this.wake();
    // cabinet speaker: low-passed, slightly band-limited, compressed
    this.out = c.createGain(); this.out.gain.value = .5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.Q.value = .7;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 55;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.out.connect(lp); lp.connect(hp); hp.connect(comp); comp.connect(c.destination);
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
    // recorded effects play unfiltered, straight to the output
    this.recOut = c.createGain(); this.recOut.gain.value = .9; this.recOut.connect(c.destination);
    this.preload(c);   // retry with the live context in case the page-load decode failed
  },
  // iOS sometimes never wakes a context that was interrupted: if it is still asleep shortly after a tap, drop it, and the next tap makes a new one
  wake(){
    const c = this.ctx; if (c.state === 'running') return;
    c.resume().catch(() => {});
    setTimeout(() => { if (this.ctx === c && c.state !== 'running' && !document.hidden){ this.ctx = null; this.playing = {}; c.close().catch(() => {}); } }, 700);
  },
  // decode the recordings at page load (an OfflineAudioContext needs no user gesture, and its buffers play in any context)
  rec: {},
  files: {spin: 'spin', win: 'win', gamblePending: 'gamble-pending', collecting: 'collecting', holdPending: 'hold-pending', stepPending: 'step-pending', step: 'step', starPending: 'star-pending', cherry: 'cherry', puuuh: 'puuuh'},
  async preload(ctx){
    let c = ctx;
    if (!c){ const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return; c = new OC(1, 1, 44100); }
    await Promise.all(Object.entries(this.files).map(async ([name, file]) => {
      if (this.rec[name]) return;
      try { this.rec[name] = await c.decodeAudioData(await (await fetch(`sounds/${file}.m4a`)).arrayBuffer()); } catch(e){ console.warn('could not decode', name, e); }
    }));
  },
  // play part of a recorded effect: [from, to] seconds within the file, with 5 ms fades so slices never click
  playRec(name, from, to, vol = 1){
    if (!this.ok() || !this.rec || !this.rec[name]) return false;
    const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), g = c.createGain(), dur = to - from;
    src.buffer = this.rec[name];
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005);
    g.gain.setValueAtTime(vol, t + dur - .005); g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(g); g.connect(this.recOut); src.start(t, from, dur);
    return true;
  },
  /* slices of "spin and three barrels" (measured: the parts are separated by digital silence):
     spin whir 1.14-1.53 s, then reel stops at 1.53-1.71, 2.01-2.19 and 2.33-2.51 s */
  SPIN_SLICE: [1.14, 1.53], STOP_SLICES: [[1.53, 1.71], [2.01, 2.19], [2.33, 2.51]],
  // three-of-a-kind on the payline: the recorded win jingle (audible part 0.20-1.56 s)
  win3(){ if (!this.playRec('win', .2, 1.56)) this.lineWin(); },
  // a paying cherry on the left or right of the payline (audible part 0.29-1.02 s)
  winCherry(){ if (!this.playRec('cherry', .29, 1.02)) this.lineWinCherry(); },
  // two stars on the line, the third reel respun and missed: a recorded groan
  starMiss(){ if (this.rec.puuuh) this.playRec('puuuh', 0, this.rec.puuuh.duration); },

  /* looping recorded backgrounds while the game waits on the player; [loopStart, loopEnd] measured from each file
     so the loop has no silent gap (the hold sound is three pulses ~0.62 s apart, looped over two of them) */
  LOOPS: {gamblePending: [.36, 6.69], collecting: [.34, 1.16], holdPending: [.21, 1.45], stepPending: [.2, 1.62], starPending: [.01, 6.08]},
  playing: {},
  loopRec(name, vol = 1){
    this.stopRec(name);
    if (!this.ok() || !this.rec[name]) return false;
    const c = this.ctx, t = c.currentTime, [a, b] = this.LOOPS[name], src = c.createBufferSource(), g = c.createGain();
    src.buffer = this.rec[name]; src.loop = true; src.loopStart = a; src.loopEnd = b;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02);
    src.connect(g); g.connect(this.recOut); src.start(t, a);
    this.playing[name] = {src, g};
    return true;
  },
  stopRec(name){
    const p = this.playing[name]; if (!p) return; delete this.playing[name];
    const t = this.ctx.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + .06); p.src.stop(t + .08);
  },
  stopAllRec(){ Object.keys(this.playing).forEach(n => this.stopRec(n)); },
  // a context that is still resuming after the click is fine: sounds scheduled on it start as soon as it runs
  ok(){ return Lib.settings.sound && this.ctx && this.ctx.state !== 'closed'; },
  tone(f, dur, o = {}){
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime + (o.when || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'square'; osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    const v = o.vol || .1, a = o.att || .004;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a);
    if (o.hold) g.gain.setValueAtTime(v, t + dur * o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp){ const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; osc.connect(f2); node = f2; }
    node.connect(g); g.connect(this.out); osc.start(t); osc.stop(t + dur + .03);
  },
  noise(dur, o = {}){
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime + (o.when || 0);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; f.type = o.type || 'bandpass'; f.frequency.value = o.freq || 2000; f.Q.value = o.q || 1;
    g.gain.setValueAtTime(o.vol || .2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.out); src.start(t, Math.random() * .5); src.stop(t + dur + .03);
  },
  // a percussive "tone generator" note, as measured in the original: sharp attack, fast decay,
  // harmonic-rich (two slightly detuned squares + octave) and low-passed around 2.4 kHz
  buzz(f, dur, when = 0, vol = .09){
    this.tone(f * 1.002, dur, {when, vol, lp: 2400, att: .003});
    this.tone(f * .998, dur, {when, vol: vol * .7, lp: 2000, att: .003});
    this.tone(f * 2, dur * .6, {when, vol: vol * .3, lp: 2600, att: .003});
  },
  seq(notes, step, vol = .09, len = .92){ notes.forEach((n,i) => { if (n) [].concat(n).forEach(f => this.buzz(f, step * len, i * step, vol)); }); return notes.length * step; },
  // looping pattern; returns nothing, stop with stopLoop(name)
  loop(name, fn, ms){ this.stopLoop(name); if (!this.ok()) return; let i = 0; fn(i++); this.loops[name] = setInterval(() => fn(i++), ms); },
  stopLoop(name){ if (this.loops[name]){ clearInterval(this.loops[name]); delete this.loops[name]; } },
  stopAll(){ Object.keys(this.loops).forEach(k => this.stopLoop(k)); },

  /* Spin sound, isolated from the 1080p gameplay video by subtracting the background music's spectrum:
     there is no continuous reel noise. Each spin (including Hold respins) starts with one ~0.45 s "motor rev":
     an almost pure tone (triangle-like: 3rd harmonic ~-23 dB, 5th ~-35 dB) gliding 200 -> 226 Hz over 0.24 s,
     then dropping to 172 Hz and sagging to ~162 Hz before it ends. The reels then turn silently. */
  clickSpin(){
    if (this.playRec('spin', ...this.SPIN_SLICE)) return;
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(200, t); o.frequency.linearRampToValueAtTime(226, t + .24);
    o.frequency.setValueAtTime(172, t + .25); o.frequency.linearRampToValueAtTime(162, t + .45);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .02);
    g.gain.linearRampToValueAtTime(.26, t + .24); g.gain.linearRampToValueAtTime(.24, t + .32);
    g.gain.linearRampToValueAtTime(.14, t + .41); g.gain.exponentialRampToValueAtTime(0.0001, t + .48);
    // a touch of 2nd harmonic in the falling part, as measured (~-20 dB)
    const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sine';
    o2.frequency.setValueAtTime(344, t + .25); o2.frequency.linearRampToValueAtTime(324, t + .45);
    g2.gain.setValueAtTime(0.0001, t); g2.gain.setValueAtTime(0.0001, t + .25); g2.gain.exponentialRampToValueAtTime(.025, t + .27); g2.gain.exponentialRampToValueAtTime(0.0001, t + .45);
    o.connect(g); g.connect(this.out); o2.connect(g2); g2.connect(this.out);
    o.start(t); o.stop(t + .5); o2.start(t); o2.stop(t + .5);
  },
  // each reel stop (measured): a short bell-like latch click at ~1920 Hz with a partial at ~2410 Hz,
  // over a soft low knock pitched 194 / 215 / 269 Hz for reels 1-3
  reelStop(i){
    if (this.playRec('spin', ...this.STOP_SLICES[i])) return;
    this.tone(1922, .12, {type:'sine', vol:.09, att:.002}); this.tone(2412, .08, {type:'sine', vol:.045, att:.002});
    this.tone([194,215,269][i], .11, {type:'triangle', vol:.1, att:.003});
  },
  step(){ if (this.playRec('step', .33, .66)) return; this.noise(.03, {type:'highpass', freq:5000, vol:.35}); this.tone(75, .2, {type:'sine', vol:.35}); this.tone(205, .12, {vol:.08, lp:900}); },
  coin(){ [[603,0],[721,.0],[1820,0]].forEach(([f]) => this.tone(f, 1, {type:'sine', vol:.12, att:.002})); this.noise(.04, {freq:4000, q:3, vol:.2}); this.tone(1205, .6, {type:'sine', vol:.05, when:.09}); },
  btn(){ this.tone(1200, .03, {vol:.04}); this.noise(.02, {freq:5000, q:2, vol:.06}); },
  bet(idx){ const t = idx / (BETS.length - 1), lo = 183 + t * 388, hi = 571 + t * 107; this.tone(lo, .26, {vol:.12, lp:1600, hold:.4}); this.tone(hi, .3, {vol:.06, lp:1800, when:.03, hold:.4}); },
  lineWin(){ this.seq([172,183,205,183,226,205,258,226,301,258,345,409,506], .095, .1); },
  lineWinCherry(){ this.seq([237,248,258,205,205,237,248,258,301,301,603], .068, .1); },
  holdOrStep(){ this.seq([398,301,452,452], .1, .12); },
  notify(on){ if (!on) return this.stopLoop('notify'); this.loop('notify', () => { this.buzz(140, .15, 0, .07); this.tone(409, .15, {vol:.03, lp:1500}); this.buzz(140, .15, .2, .07); this.tone(409, .15, {vol:.03, lp:1500, when:.2}); }, 800); },
  cherryStep(){ this.seq([269,301,301,323,345,345,409,[409,2272],0,538,484,484,452,409,355,301,[301,2702]], .07, .1); },
  featureIntro(){ this.seq([258,269,323,431,517,721,1217,1830], .08, .1); },
  // running-light loop (measured: decaying chord pulses at 10 per second)
  featureChoose(on){ if (!on) return this.stopLoop('choose'); const ch = [[377,624,678],[366,624,581],[345,581,635],[388,678,345]]; this.loop('choose', i => ch[i % 4].forEach(f => this.buzz(f, .095, 0, .045)), 100); },
  shuffleLoop(on){ if (!on) return this.stopLoop('shuffle'); this.loop('shuffle', () => this.buzz(140 + Math.random() * 1300, .07, 0, .06), 80); },
  fruitLoop(on){ if (!on) return this.stopLoop('fruit'); const n = [1152,581,915,732]; this.loop('fruit', i => this.buzz(n[i % 4], .07, 0, .06), 80); },
  collectWin(n){ const base = [[258,280,312,420,269,323,431,517],[151,172,226,312,495,258,345,657],[172,205,258,345,431,581,743,1658]][Math.min(2, Math.floor(n / 2))]; this.seq(base, .08, .11); },
  maxWin(){ const m = [269,258,205,269,334,549,818,506,269,258,495,807,818,506,269]; this.seq(m.concat(m, m), .11, .1); },
  // credit meter (measured: ~8 ticks a second, a low 190/290 Hz knock alternating with a 1.14 kHz / 754 Hz ping)
  counter(on){ if (!on) return this.stopLoop('count'); this.loop('count', i => { if (i % 2 === 0){ this.buzz(194, .06, 0, .08); this.buzz(291, .05, 0, .04); } else { this.tone(1141, .05, {type:'triangle', vol:.05}); this.tone(754, .05, {vol:.025, lp:2000}); } }, 62); },
  countStop(){ this.tone(1044, .42, {type:'triangle', vol:.12}); this.tone(786, .42, {type:'triangle', vol:.1}); },
  suspense(on){ if (!on) return this.stopLoop('susp'); this.loop('susp', i => { const p = i % 4; if (p === 0 || p === 2){ this.tone(86, .07, {type:'sine', vol:.12}); this.noise(.03, {freq:3200, q:2, vol:.06}); } if (p === 1) this.tone(334, .05, {vol:.03, lp:1200}); }, 180); },
  gambleWin(level){ const top = [1087,1626,2745,4425][Math.min(3, level)]; const n = []; for (let f = 194; f < top; f *= 1.28) n.push(Math.round(f)); n.push(top); this.seq(n, .06, .1, 1); },
  gambleLose(){ this.seq([258,237,226,151,151], .09, .12); },
  mysterySpin(on){ if (!on) return this.stopLoop('myst'); this.loop('myst', () => { const f = 300 + Math.random() * 600; this.buzz(f, .055, 0, .06); this.buzz(f * 1.19, .055, 0, .03); }, 60); },
  chase(){ this.tone(1500, .028, {vol:.04}); }
};
