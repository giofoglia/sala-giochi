const $ = id => document.getElementById(id);
const say = t => { $('status').textContent = t; };

/* a question with two answers; ask(text, yes) with no `danger` and no `cancel` is a plain notice */
function ask(text, yes, {danger = false, cancel = true} = {}){
  return new Promise(done => {
    const d = $('ask'); $('asktext').textContent = text; $('yes').textContent = yes; $('yes').classList.toggle('danger', danger); $('no').hidden = !cancel;
    const end = v => { d.oncancel = null; if (d.open) d.close(); done(v); };
    $('yes').onclick = () => end(true); $('no').onclick = () => end(false); d.oncancel = e => { e.preventDefault(); end(false); };
    d.showModal();
  });
}

for (const name of ['sound', 'vibration']){
  $(name).checked = Lib.settings[name];
  $(name).onchange = e => { Lib.setSetting(name, e.target.checked); Lib.vibrate(); };
}
$('vibhint').hidden = !Lib.appleTouch;
$('back').onclick = e => { e.preventDefault(); location.replace('index.html'); };

/* in an app on the Home Screen a download link is unreliable: the share sheet (Save to Files, AirDrop, Mail) is the sure way */
$('export').onclick = async () => {
  const name = `sala-giochi-${new Date().toISOString().slice(0, 10)}.json`, text = Lib.exportData();
  const file = new File([text], name, {type: 'application/json'});
  if (Lib.appleTouch && navigator.canShare && navigator.canShare({files: [file]})){
    try { await navigator.share({files: [file]}); say('Copia esportata'); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(file);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  say('Copia esportata');
};

$('import').onclick = () => { $('file').value = ''; $('file').click(); };
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  let backup;
  try { backup = Lib.parseBackup(await f.text()); }
  catch (err) { ask('Questo file non è una copia di sicurezza della Sala Giochi. Non ho cambiato niente.', 'Va bene', {cancel: false}); return; }
  const when = new Date(backup.date), day = isNaN(when) ? 'data sconosciuta' : when.toLocaleDateString('it-CH', {day: 'numeric', month: 'long', year: 'numeric'});
  if (!await ask(`Ripristinare la copia del ${day}?\nI dati che ci sono adesso vengono sostituiti.`, 'Ripristina')) return;
  try { Lib.restoreData(backup); location.reload(); }
  catch (err) { ask('Non c’è spazio per ripristinare la copia. I dati di prima sono ancora al loro posto.', 'Va bene', {cancel: false}); }
};

$('reset').onclick = async () => {
  if (!await ask('Azzerare crediti e record di tutti i giochi?\nNon si può tornare indietro, a meno che tu abbia una copia.', 'Azzera', {danger: true})) return;
  Lib.resetData(); say('Tutti i giochi sono stati azzerati');
};

Lib.offline();
Lib.version().then(v => { if (v) say(`Versione ${v}`); });
