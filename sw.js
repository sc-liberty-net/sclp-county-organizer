// Keeps the organizer working with no Wi-Fi once it has been opened.
// Bump CACHE on every release so devices pick up the new files.
const CACHE = 'sclp-organizer-v5';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'css/print.css',
  'js/app.js', 'js/dom.js', 'js/rules.js', 'js/store.js', 'js/links.js', 'js/minutes.js',
  'js/data/counties.js', 'js/views/before.js', 'js/views/convention.js', 'js/views/after.js',
  'assets/sclp-logo-darkbg.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'favicon.ico', 'assets/favicon-32.png', 'assets/apple-touch-icon.png',
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's own HTTP cache, so a new release never
  // stores a stale copy of a file.
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('sclp-organizer-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (FONT_HOSTS.includes(url.hostname)) {
    // Fonts: the saved copy first, so weak Wi-Fi never holds up the page; refresh it
    // in the background, keeping only good replies (not a captive Wi-Fi login page).
    const refresh = fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    });
    e.respondWith(caches.match(req).then(hit => hit || refresh).catch(() => Response.error()));
    if (e.waitUntil) e.waitUntil(refresh.catch(() => {}));
    return;
  }

  if (url.origin !== self.location.origin) return;
  // The app's own files: cache first, so the room's Wi-Fi never matters.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
