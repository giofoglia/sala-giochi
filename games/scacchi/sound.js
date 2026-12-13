/* Wooden pieces on a wooden board, made from scratch: no recordings. */
const Snd = (() => {
  const TAU = Math.PI * 2; let ctx = null, out = null; const made = {};
  const noise = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; }; };
  // one knock: the click of contact, the ringing of the wood, the low thump of the table
  function wood(b, sr, at, {f = 520, gain = 1, bright = .5, body = .5, len = 1, seed = 7}){
    const i0 = Math.floor(at * sr), n = Math.min(b.length - i0, Math.floor(.22 * len * sr)), rnd = noise(seed); let lp = 0, hp = 0;
    const modes = [[1, 1, .03], [1.62, .62, .022], [2.41, .42 + bright * .2, .015], [3.37, .2 + bright * .35, .01], [5.1, bright * .38, .006], [7.6, bright * .22, .004]];
    for (let i = 0; i < n; i++){
      const t = i / sr; let v = 0;
      for (const [r, g, d] of modes) v += Math.sin(TAU * f * r * t + r) * g * Math.exp(-t / (d * len));
      lp += (rnd() - lp) * .55; hp += (lp - hp) * .12; v += (lp - hp) * (.7 + bright * 1.5) * Math.exp(-t / (.0016 + bright * .0016));
      v += Math.sin(TAU * (105 * t + 1.1 * (1 - Math.exp(-t / .018)))) * body * 1.1 * Math.exp(-t / (.032 * len));
      b[i0 + i] += v * gain * .42 * Math.min(1, t / .0005);
    }
  }
  // a warm wooden-bar note, for the start and the end of a game
  function bar(b, sr, at, f, gain = .25, len = .5){
    const i0 = Math.floor(at * sr), n = Math.min(b.length - i0, Math.floor(len * 2.2 * sr));
    for (let i = 0; i < n; i++){
      const t = i / sr;
      b[i0 + i] += gain * Math.min(1, t / .002) * Math.min(1, (n - i) / (.02 * sr)) * (Math.sin(TAU * f * t) * Math.exp(-t / (len * .42)) + .28 * Math.sin(TAU * f * 2 * t) * Math.exp(-t / (len * .2)) + .22 * Math.sin(TAU * f * 3.98 * t) * Math.exp(-t / (len * .07)));
    }
  }
  const tune = (b, sr, notes, step, last) => notes.forEach((f, i) => bar(b, sr, i * step, f, .25, i === notes.length - 1 ? last : .42));
  const SOUNDS = {
    move: [.26, (b, r) => wood(b, r, 0, {f: 540, bright: .45, body: .55, gain: .95})],
    foe: [.26, (b, r) => wood(b, r, 0, {f: 455, bright: .34, body: .65, gain: .95, seed: 11})],
    capture: [.32, (b, r) => { wood(b, r, 0, {f: 860, bright: 1, body: .15, gain: .85, len: .75, seed: 3}); wood(b, r, .034, {f: 500, bright: .7, body: .8, gain: 1.05, seed: 5}); }],
    castle: [.42, (b, r) => { wood(b, r, 0, {f: 470, bright: .4, body: .6, gain: .9, seed: 13}); wood(b, r, .125, {f: 575, gain: .95, seed: 17}); }],
    check: [.62, (b, r) => { wood(b, r, 0, {f: 600, bright: .85, gain: .95, seed: 19}); bar(b, r, .012, 1174.7, .2, .22); bar(b, r, .012, 1760, .09, .18); }],
    promote: [.95, (b, r) => { wood(b, r, 0, {f: 540, gain: .8}); [784, 987.8, 1318.5].forEach((f, i) => bar(b, r, .05 + i * .07, f, .2, .34)); }],
    wrong: [.3, (b, r) => { wood(b, r, 0, {f: 210, bright: .08, body: .9, gain: .75, len: .9, seed: 37}); wood(b, r, .09, {f: 185, bright: .08, body: .9, gain: .75, len: .9, seed: 41}); }],
    start: [1, (b, r) => { wood(b, r, 0, {f: 500, bright: .4, body: .6, gain: .7, seed: 43}); bar(b, r, .03, 523.25, .26, .4); bar(b, r, .14, 784, .26, .45); }],
    solved: [.8, (b, r) => { bar(b, r, 0, 784, .2, .3); bar(b, r, .085, 1046.5, .22, .42); }],
    win: [1.7, (b, r) => tune(b, r, [523.25, 659.25, 784, 1046.5], .095, .75)],
    lose: [1.5, (b, r) => tune(b, r, [523.25, 415.3, 349.23], .14, .7)],
    draw: [1.3, (b, r) => tune(b, r, [523.25, 587.33, 523.25], .14, .6)]
  };
  function buffer(name){
    if (made[name]) return made[name];
    const sr = 44100, [len, draw] = SOUNDS[name], dry = new Float32Array(Math.ceil(len * sr)), wet = new Float32Array(dry.length); draw(dry, sr);
    // the first echoes of a small room, then a soft ceiling
    for (const [d, g] of [[.0071, .2], [.0123, .14], [.0197, .1], [.0291, .065], [.0413, .04]]){ const k = Math.floor(d * sr); let lp = 0; for (let i = k; i < wet.length; i++){ lp += (dry[i - k] - lp) * .35; wet[i] += lp * g; } }
    for (let i = 0; i < wet.length; i++) wet[i] = Math.tanh((wet[i] + dry[i]) * 1.15) * Math.min(1, (wet.length - i) / 441);
    const b = ctx.createBuffer(1, wet.length, sr); b.copyToChannel(wet, 0); return made[name] = b;
  }
  // call it in a tap. If the phone put the sound to sleep and it won't wake, the next tap starts afresh
  function init(){
    Lib.audioSession(); if (!Lib.settings.sound) return;
    if (!ctx){
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); out = ctx.createGain(); out.gain.value = .8; out.connect(ctx.destination);
      const todo = Object.keys(SOUNDS), next = () => { const k = todo.shift(); if (k && ctx){ buffer(k); setTimeout(next, 15); } }; setTimeout(next, 30);
    }
    if (ctx.state !== 'running'){ const c = ctx; c.resume().catch(() => {}); setTimeout(() => { if (ctx === c && c.state !== 'running' && !document.hidden){ ctx = null; c.close().catch(() => {}); } }, 700); }
  }
  function play(name){
    if (!Lib.settings.sound || !ctx || document.hidden) return;
    const s = ctx.createBufferSource(); s.buffer = buffer(name); s.playbackRate.value = /move|foe|capture/.test(name) ? 1 + (Math.random() - .5) * .05 : 1; s.connect(out); s.start();
  }
  document.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  addEventListener('lib-setting', e => { if (e.detail.name === 'sound'){ init(); if (e.detail.value) play('move'); } });
  return {init, play, get state(){ return ctx && ctx.state; }};
})();
