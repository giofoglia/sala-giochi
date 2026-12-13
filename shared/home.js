/* The library: one tile per line of games.js. */
const $ = id => document.getElementById(id);

function draw(){
  const tiles = GAMES.map(g => {
    const li = document.createElement('li'), a = document.createElement('a'), img = new Image(), name = document.createElement('b'), rec = document.createElement('small');
    a.className = 'tile'; a.href = `games/${g.id}/index.html`; a.onclick = () => Lib.vibrate();
    img.src = `games/${g.id}/icon.png`; img.alt = ''; img.width = img.height = 512; img.draggable = false;
    name.textContent = g.name; rec.textContent = Lib.getRecord(g.id) || 'Mai giocato';
    a.append(img, name, rec); li.append(a); return li;
  });
  // the free places keep the shelf at two full rows until there are games to fill it
  const free = Math.max(GAMES.length % 2, 4 - GAMES.length);
  for (let i = 0; i < free; i++){ const li = document.createElement('li'); li.className = 'bay'; li.ariaHidden = 'true'; tiles.push(li); }
  $('grid').replaceChildren(...tiles);
}
draw();
addEventListener('pageshow', e => { if (e.persisted) draw(); });     // back from a game: the records may have changed

const shell = Lib.store('home');
$('install').hidden = !Lib.appleTouch || Lib.installed() || shell.get('installSeen', false);
$('installok').onclick = () => { shell.set('installSeen', true); $('install').hidden = true; };

Lib.offline({atHome: true, async onStatus(s){
  $('status').textContent = {loading: 'Scarico i giochi sul telefono…', failed: 'Download non riuscito: riprova con la rete accesa.', none: 'Questo browser non può tenere i giochi senza rete.', ready: 'Pronta anche senza rete'}[s];
  if (s === 'ready'){ const v = await Lib.version(); if (v) $('status').textContent = `Pronta anche senza rete · versione ${v}`; }
}});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
