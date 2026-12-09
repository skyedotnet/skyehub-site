// EverGlow web app service worker. It lets the site be installed as an app and
// opens the app shell when the network is down. App files are fetched from the
// network first, so a new upload shows up on the next launch; the cache is
// only a fallback. Nothing from the API or other sites is ever cached.
const CACHE = 'everglow-1.6.6';
const SHELL = ['./', 'index.html', 'styles.css', 'mobile.css', 'renderer.js', 'features.js', 'web-bridge.js', 'mobile.js',
  'vendor/stream-video.js', 'vendor/qrcode.js', 'assets/logo.webp', 'favicon.png', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('everglow-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // API, Stream, images from elsewhere
  if (req.headers.has('range')) return;                      // audio seeking
  e.respondWith(fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })
    .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
