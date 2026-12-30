/* MakeZines service worker: keeps the app working offline. Your photographs live in IndexedDB and are never touched by this worker. */
const CACHE = 'makezines-8.7.2';
const ASSETS = ['./', './manifest.webmanifest',
  './favicon.ico', './favicon.svg', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './install.js',
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => `./demo/${n}.jpg`)];
const PAGES = ['faq', 'privacy', 'terms'];      // opened as /faq or /faq.html, stored once as ./faq.html
// Fonts and the HEIC decoder come from these hosts; they are stored the first time they load.
const RUNTIME_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS).then(() => Promise.all(['pages.css', ...PAGES.map(p => p + '.html')].map(p => fetch('./' + p).then(async r => { if (r.ok) await c.put('./' + p, new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') } })); }).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) {
    if (!RUNTIME_HOSTS.includes(url.hostname)) return;
    if (url.searchParams.has('text') || url.pathname === '/l/font') return;      // previews in the font list are not worth keeping
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(hit => {
      const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (/^\/(api|z)\//.test(url.pathname)) return;      // shared zines live online and are never stored here
  // Network first, so a deployed update is picked up; the stored copy answers when there is no network, or a very slow one.
  // Redirected answers are never stored: a browser refuses to open a page from one.
  const page = e.request.mode === 'navigate', doc = page && PAGES.find(p => new RegExp('/' + p + '(\\.html)?/?$').test(url.pathname)), key = doc ? './' + doc + '.html' : page ? './' : e.request;
  const net = fetch(e.request).then(r => { if (r.ok && !r.redirected && r.type === 'basic') { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); } return r; });
  const stored = () => caches.match(key);
  const slow = new Promise(res => setTimeout(() => stored().then(m => m && res(m)), 4000));
  e.respondWith(Promise.race([net, slow]).catch(() => stored().then(m => m || Response.error())));
});
// The page sends the fonts it loaded before this worker was in charge, so the first offline visit looks right.
self.addEventListener('message', e => {
  const keep = e.data && Array.isArray(e.data.keep) ? e.data.keep : [];
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(keep.filter(u => RUNTIME_HOSTS.includes(new URL(u).hostname))
    .map(async u => { if (!await c.match(u)) { const r = await fetch(u, { mode: 'no-cors' }); await c.put(u, r); } }).map(p => p.catch(() => {})))));
});
