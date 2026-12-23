// Service worker: selalu ambil versi terbaru dari internet; salinan di HP hanya dipakai saat offline.
const CACHE = 'pace-gas';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return; // Firebase dll. langsung ke internet
  e.respondWith(fetch(request).then((res) => {
    if (res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy))); }
    return res;
  }).catch(async () => (await caches.match(request, { ignoreSearch: true })) || Response.error()));
});
