const CACHE = 'bingo-v7';
const FILES = ['./', 'index.html', 'app.js?v=7', 'leer.js?v=7', 'crear.js?v=7', 'vivo.js?v=7', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'lib/tesseract.min.js', 'lib/worker.min.js', 'lib/tesseract-core-simd-lstm.wasm.js', 'lib/eng.traineddata.gz'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
// el dominio lo comparten otras apps: solo se borran cachés viejas de bingo
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('bingo-') && x !== CACHE).map(x => caches.delete(x)))));
  self.clients.claim();
});
const guardar = (req, r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); } return r; };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  // el lector pesa y no cambia: caché primero. Lo demás: red primero, para ver los cambios.
  if (e.request.url.includes('/lib/'))
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => guardar(e.request, x))));
  else
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => guardar(e.request, r)).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
