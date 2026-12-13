/* Service worker: keeps every file of the library on the phone, so it all works with no network.
   RAISE THIS NUMBER EVERY TIME YOU PUBLISH A CHANGE: it is what makes the phones download the new version. */
const VERSION = '1.1.0';

importScripts('games.js');
const PREFIX = 'sala-giochi-';          // other sites on the same github.io address have caches of their own: never touch those
const CACHE = PREFIX + VERSION;
const SHELL = [
  'index.html', 'settings.html', 'manifest.json', 'games.js',
  'shared/lib.js', 'shared/base.css', 'shared/home.css', 'shared/home.js', 'shared/settings.js',
  'shared/fonts/fonts.css', 'shared/fonts/fraunces.woff2', 'shared/fonts/roboto.woff2',
  'shared/fonts/roboto-condensed.woff2', 'shared/fonts/vt323.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];
const at = path => new URL(path, self.registration.scope).href;

// a fresh copy, past the browser's own cache. A response that was redirected can't answer a page load on iOS: rebuild it
async function download(url){
  const res = await fetch(url, {cache: 'no-cache'});
  if (!res.ok) throw new Error(res.status + ' ' + url);
  return res.redirected ? new Response(await res.blob(), {status: 200, headers: res.headers}) : res;
}

async function everyFile(){
  const lists = await Promise.all(self.GAMES.map(async g => {
    const base = `games/${g.id}/`, files = await (await download(at(base + 'files.json'))).json();
    return files.map(f => base + f);
  }));
  return SHELL.concat(...lists).map(at);
}

// all or nothing: if one file fails, the install fails and the version already on the phone keeps working
self.addEventListener('install', e => e.waitUntil((async () => {
  const urls = await everyFile(), got = await Promise.all(urls.map(async u => [u, await download(u)]));
  const cache = await caches.open(CACHE);
  await Promise.all(got.map(([u, res]) => cache.put(u, res)));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

// the home page asks for this: a new version never takes over in the middle of a game
self.addEventListener('message', e => {
  if (e.data === 'take-over') self.skipWaiting();
  if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  url.search = ''; url.hash = '';
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(url.href, {ignoreVary: true});
    return hit || fetch(e.request);
  })());
});
