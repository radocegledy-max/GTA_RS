// GTA: Rimavská Sobota Edition 3D — Network-First PWA Service Worker (v20: 3D LoD3 architectural buildings via Shapely + Mapbox earcut + GPU instanced 3D windows/cornices/shopfronts)
const CACHE_NAME = 'gta-rs-3d-v20';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Bypass HTTP disk cache on /data/* and /textures/* so city/building updates NEVER show stale cached versions!
  const bypassDiskCache = url.pathname.startsWith('/data/') || url.pathname.startsWith('/textures/') || url.pathname === '/';
  const fetchPromise = bypassDiskCache ? fetch(req, { cache: 'no-cache' }) : fetch(req);

  event.respondWith(
    fetchPromise
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((c) => c || caches.match('/')))
  );
});
