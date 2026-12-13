/* Shared by the library and by every game: saved data, settings, vibration, the top bar, the service worker.
   A game loads it with <script src="../../shared/lib.js"></script> and then uses Lib.*  */
const Lib = (() => {
  const ROOT = new URL('..', document.currentScript.src).href;        // the library's own address, wherever it is published
  const PREFIX = 'sala-giochi.';                                      // everything we save starts with this

  /* ---------- saved data ---------- */
  function read(key, fallback){
    try { const v = localStorage.getItem(PREFIX + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value){ try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) {} }
  // a game's own drawer: const store = Lib.store('my-game'); store.set('level', 3); store.get('level', 1)
  const store = id => ({ get: (k, d) => read(id + '.' + k, d), set: (k, v) => write(id + '.' + k, v) });
  const ownKeys = () => Object.keys(localStorage).filter(k => k.startsWith(PREFIX));

  /* ---------- settings ---------- */
  const settings = Object.assign({sound: true, vibration: true}, read('settings', {}));
  function setSetting(name, value){
    settings[name] = value; write('settings', settings);
    dispatchEvent(new CustomEvent('lib-setting', {detail: {name, value}}));
  }

  /* ---------- the line shown under a game's tile ---------- */
  const setRecord = (id, text) => write(id + '.record', text);
  const getRecord = id => read(id + '.record', '');

  /* ---------- vibration ----------
     iPhones have no vibration for web pages. From iOS 18 a native switch gives a light tap when it flips, so we flip a
     hidden one: it only works while handling a touch, and Apple may change it in any version. */
  const appleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function vibrate(pattern = 12){
    if (!settings.vibration) return;
    if (navigator.vibrate){ navigator.vibrate(pattern); return; }
    if (!appleTouch) return;
    const label = document.createElement('label'), box = document.createElement('input');
    label.ariaHidden = 'true'; label.style.display = 'none'; box.type = 'checkbox'; box.setAttribute('switch', '');
    label.appendChild(box); document.head.appendChild(label); label.click(); label.remove();
  }

  /* ---------- sound on the iPhone ----------
     Web sounds are muted by the silent switch unless the page says it is playing media. Call this while handling a tap,
     before making any sound: with sounds on they are heard whatever the switch says; off, other apps' music is left alone. */
  let hush = null;
  function audioSession(){
    if (navigator.audioSession){ try { navigator.audioSession.type = settings.sound ? 'playback' : 'ambient'; } catch (e) {} return; }
    if (!appleTouch) return;
    // before iOS 16.4: a silent clip on a loop has the same effect
    if (!hush){
      const n = 4000, v = new DataView(new ArrayBuffer(44 + n)), w = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
      for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
      hush = new Audio(URL.createObjectURL(new Blob([v], {type: 'audio/wav'}))); hush.loop = true;
      document.addEventListener('visibilitychange', () => { if (document.hidden) hush.pause(); });
    }
    if (settings.sound){ if (hush.paused) hush.play().catch(() => {}); } else hush.pause();
  }

  /* ---------- backup ---------- */
  const BACKUP_KIND = 'sala-giochi-backup';
  const exportData = () => JSON.stringify({
    kind: BACKUP_KIND, format: 1, date: new Date().toISOString(),
    data: Object.fromEntries(ownKeys().map(k => [k.slice(PREFIX.length), localStorage.getItem(k)]))
  }, null, 1);
  // throws if the text isn't one of our backups; nothing is touched until it has all been checked
  function parseBackup(text){
    const b = JSON.parse(text);
    if (!b || b.kind !== BACKUP_KIND || typeof b.data !== 'object' || !b.data) throw new Error('not a backup');
    for (const v of Object.values(b.data)){ if (typeof v !== 'string') throw new Error('bad value'); JSON.parse(v); }
    return b;
  }
  function restoreData(backup){
    const before = ownKeys().map(k => [k, localStorage.getItem(k)]);
    try {
      ownKeys().forEach(k => localStorage.removeItem(k));
      for (const [k, v] of Object.entries(backup.data)) localStorage.setItem(PREFIX + k, v);
    } catch (e) {                                                     // no room, or storage refused: put everything back
      ownKeys().forEach(k => localStorage.removeItem(k)); before.forEach(([k, v]) => localStorage.setItem(k, v)); throw e;
    }
  }
  const resetData = () => ownKeys().filter(k => k !== PREFIX + 'settings').forEach(k => localStorage.removeItem(k));

  /* ---------- the bar at the top of a game: back to the library, sound, rules ---------- */
  const ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="m16 9.5 5 5m0-5-5 5"/></svg>'
  };
  function topBar({help} = {}){
    const bar = document.createElement('header'); bar.className = 'topbar';
    bar.innerHTML = `<a class="tb-back" href="${ROOT}index.html">${ICON.back}<span>Giochi</span></a><span class="tb-space"></span>` +
      `<button class="tb-btn" data-sound type="button" aria-label="Suoni">${ICON.sound}</button>` +
      (help ? '<button class="tb-btn tb-help" type="button" aria-label="Regole e vincite">?</button>' : '');
    const snd = bar.querySelector('[data-sound]'), show = () => snd.setAttribute('aria-pressed', settings.sound);
    snd.onclick = () => { setSetting('sound', !settings.sound); vibrate(); };
    addEventListener('lib-setting', show); show();
    // replace, not push: the history stays short, however many games you open in one sitting
    bar.querySelector('.tb-back').onclick = e => { e.preventDefault(); vibrate(); location.replace(ROOT + 'index.html'); };
    if (help) bar.querySelector('.tb-help').onclick = help;
    document.body.prepend(bar);
    return bar;
  }

  /* ---------- service worker ---------- */
  // atHome: the home page is the one place where a new version may take over, since no game is running there
  function offline({atHome = false, onStatus = () => {}} = {}){
    if (!('serviceWorker' in navigator)){ onStatus('none'); return; }
    const sw = navigator.serviceWorker, hadOne = !!sw.controller; let reloaded = false;
    if (atHome && hadOne) sw.addEventListener('controllerchange', () => { if (!reloaded){ reloaded = true; location.reload(); } });
    const takeOver = reg => { if (atHome && reg.waiting && sw.controller) reg.waiting.postMessage('take-over'); };
    sw.register(ROOT + 'sw.js', {scope: ROOT, updateViaCache: 'none'}).then(reg => {
      onStatus(reg.active ? 'ready' : 'loading'); takeOver(reg);
      const follow = w => w && w.addEventListener('statechange', () => {
        if (w.state === 'installed') takeOver(reg);
        if (w.state === 'activated') onStatus('ready');
        if (w.state === 'redundant' && !reg.active) onStatus('failed');
      });
      follow(reg.installing); reg.addEventListener('updatefound', () => follow(reg.installing));
      // an app on the Home Screen is seldom reloaded: look for a new version whenever it comes back to the front
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => onStatus('failed'));
  }
  // the version running now, or null before the first download is complete
  const version = () => new Promise(done => {
    const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (!c) return done(null);
    const ch = new MessageChannel(); ch.port1.onmessage = e => done(e.data); c.postMessage('version', [ch.port2]); setTimeout(() => done(null), 1500);
  });

  // iOS ignores user-scalable=no: stop the pinch here (the double tap is stopped by touch-action in base.css)
  document.addEventListener('gesturestart', e => e.preventDefault());
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  return {ROOT, store, settings, setSetting, setRecord, getRecord, vibrate, audioSession, exportData, parseBackup, restoreData, resetData, topBar, offline, version, installed, appleTouch};
})();
