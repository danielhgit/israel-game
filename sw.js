/* מהחרמון לאילת: works with no signal after the first visit. Shares an origin with other apps, so it only touches caches named ilgame-. */
const V = 'c75970157d', CACHE = 'ilgame-' + V, DEV = V.startsWith('__');
const FILES = ['fonts.css', 'app.css', 'three-lite.js', 'data.js', 'engine.js', 'world.js', 'land.bin', 'app.js'].map((f) => f + '?v=' + V)
  .concat(['atlas.html', 'fonts.css', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png', 'icon-512.png',
    'fonts/numbers.woff2', 'fonts/karantina-hebrew.woff2', 'fonts/karantina-latin.woff2', 'fonts/assistant-hebrew.woff2', 'fonts/assistant-latin.woff2', 'fonts/frank-ruhl-libre-hebrew.woff2', 'fonts/frank-ruhl-libre-latin.woff2']);
self.addEventListener('install', (e) => {
  if (DEV) return self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), get = (u) => fetch(new Request(u, { cache: 'reload' })).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r; });
    await c.put('./', await get('index.html?v=' + V));
    await Promise.all(FILES.map(async (u) => c.put(u, await get(u))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter((k) => k.startsWith('ilgame-') && k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (DEV || e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = e.request.mode === 'navigate' ? await c.match(u.pathname.endsWith('atlas.html') ? 'atlas.html' : './') : await c.match(e.request);
    return hit || fetch(e.request);
  })());
});
