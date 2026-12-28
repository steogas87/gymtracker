const CACHE = 'gymtracker-v5';
const ASSETS = ['./', './index.html', './manifest.json',
  './logo-192.png', './logo-512.png', './logo-maskable-512.png',
  './fonts/barlow-latin-500-normal.woff2', './fonts/barlow-latin-700-normal.woff2',
  './fonts/barlow-condensed-latin-600-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('gymtracker-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Pagina e manifest: prima la rete, ma in palestra il segnale è quello che è:
// dopo 2,5 secondi si apre la copia salvata. Il resto: prima la cache.
async function freshFirst(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req, { ignoreSearch: true }) ||
    (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
  const net = fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  if (!saved) return net;
  const late = new Promise(r => setTimeout(() => r(saved), 2500));
  return Promise.race([net.then(res => res.ok ? res : saved).catch(() => saved), late]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate' || req.url.includes('manifest.json')) e.respondWith(freshFirst(req));
  else e.respondWith(caches.match(req).then(c => c || fetch(req)));
});
