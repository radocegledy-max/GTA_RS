// GTA: Rimavská Sobota Edition 3D — Network-First PWA Service Worker (v42.96, Secesná budova #4741 Povstania 605/9, Pamätník osloboditeľov + Boxwood Parterres on Nám. M. Tompu, Excavated -2.55m Sunken River Rimava & Sloped Embankments + All Footbridges incl. Hojdací most & Warren Truss, #4470/#4573 Mikszátha 30 Pitched Roof, Full 141-House Na Chrenovisku Hillside Rebuild)
const CACHE_NAME = 'gta-rs-3d-v42.96';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('gta-rs-3d-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Keep large compressed point clouds out of PWA CacheStorage on mobile.
  if (url.pathname.startsWith('/airborne/') && url.pathname.endsWith('.bin.gz')) return;
  if (url.pathname.startsWith('/scan-tiles/') && url.pathname.endsWith('.srf.gz')) {
    return;
  }

  // Bypass HTTP disk cache on /data/*, /textures/*, and /scan-tiles/index.json so updates NEVER show stale versions!
  const bypassDiskCache =
    url.pathname.startsWith('/data/') ||
    url.pathname.startsWith('/textures/') ||
    url.pathname === '/scan-tiles/index.json' ||
    url.pathname === '/';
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
