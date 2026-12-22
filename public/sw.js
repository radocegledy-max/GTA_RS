// GTA: Rimavská Sobota Edition 3D — Network-First PWA Service Worker (v43.00, 6-Agent Multi-Source Audit Overhaul: Roads/Walks/Rimava Bridges/Cycleway/Lots, 16 Custom-Roof Regressions & 16 Multi-Meter Facade/Roof Fixes + 155 Roof-Material Hygiene, 580 Non-Res Glazing & Block Attic-Gap Fixes, 594 House Entrances + Bodona/Západ Portals, 3,426 Fence Cages/Guardrails Purged + Sloped Fences & Prefab Concrete Style, Subdivided Park Lawns + 665m Malohontská Hedge + Mestská Záhrada Grove + Alej Dejateľov Fixes)
const CACHE_NAME = 'gta-rs-3d-v43.00';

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
