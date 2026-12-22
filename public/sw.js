// GTA: Rimavská Sobota Edition 3D — Network-First PWA Service Worker (v42.98, City-Wide Terrain Carving Across Coarse + All 3 Terrain Insets + 4x4 Patches for 0/235k Road Bleed, Removed Hallucinated Jesenského Fuel Station + Orthophoto-Exact Hall A & Hall B, Photo-Exact Námestie Š. M. Daxnera & Alej dejateľov Monument + Fine Pavers + Globosa Maples + Blue Spruces, Aligned #5872/#5724 Green L. Svobodu Block Rooflines to Match Orange #5783)
const CACHE_NAME = 'gta-rs-3d-v42.98';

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
