'use strict';
// Opens the app without a connection. Recordings are not handled here: app.js keeps them in the 'audio' cache itself.
const SHELL = 'shell-7';
const FILES = ['./', 'style.css', 'app.js', 'speech.js', 'manifest.webmanifest', 'icon-180.png', 'words/index.json'];
// The word lists are saved here and not by the page, which may load them before this worker is in charge.
addEventListener('install', e => { skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(SHELL), fresh = f => new Request(f, { cache: 'reload' }); await c.addAll(FILES.map(fresh));
  const topics = await (await c.match('words/index.json')).json();
  await c.addAll(topics.filter(t => t.count).map(t => fresh(`words/u${String(t.unit).padStart(2, '0')}.json`)));
})()); });
addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== SHELL) await caches.delete(k);
  await clients.claim();
})()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;
  e.respondWith((async () => {
    const c = await caches.open(SHELL), old = await c.match(e.request, { ignoreSearch: true });
    // GitHub lets browsers keep files for 10 minutes; ask it every time instead
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!old) return net;
    net.catch(() => {});
    // newest version when the connection is good, the saved one when it is slow or missing
    return Promise.race([net.then(r => r.ok ? r : old, () => old), new Promise(r => setTimeout(r, 2500, old))]);
  })());
});
