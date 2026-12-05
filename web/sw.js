/* Tiletopia web: works offline after the first visit. The page itself is always fetched fresh
   when there is a connection (so a new version shows at once); fonts and icons come from the cache. */
const CACHE = 'puzzlegrad-__VERSION__';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'fonts/fonts.css',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'icons/favicon-32.png', 'icons/maskable-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Firebase and GitHub go straight to the network
  if (url.pathname.endsWith('/latest.json') || url.searchParams.has('t')) return; // never cache update manifests or cache-busted probes
  if (req.mode === 'navigate') {
    const basePath = new URL('./', self.registration.scope).pathname;
    const isAppRoot = url.pathname === basePath || url.pathname === basePath + 'index.html';
    if (!isAppRoot) return;
    e.respondWith(fetch(req).then(r => {
      if (r.ok && r.type === 'basic') {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put('index.html', copy));
      }
      return r;
    }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  })));
});
