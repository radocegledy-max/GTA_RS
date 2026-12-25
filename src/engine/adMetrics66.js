// Ad measurement (v66): counts what a visitor could really see, not what merely exists in the scene.
//
// An ad surface counts as seen when, for at least one second without a break, it is
//   - within 160 m and facing the camera (no more than 55° off its normal),
//   - at least half on screen and covering at least 1.5 % of the screen,
//   - not hidden behind a building (checked against the same wall grid the camera uses).
// Reported per surface: impressions, seconds of visibility, clicks; the server adds reach
// (number of different visits). A visit is a random id that lives until the tab is closed:
// no cookies, no personal data. Opening the game once with ?nemerat=1 switches measuring off
// on that device (for the owner's own test drives); ?nemerat=0 switches it back on.
import * as THREE from 'three';

export const RULES = { MAX_ANGLE: 55, MIN_ON_SCREEN: 0.5, MIN_SCREEN_SHARE: 0.015, MIN_SECONDS: 1, MAX_DISTANCE: 160, REPEAT_GAP: 5 };
const ROOTS = ['AdStudioRoot', 'MarketingSurfaces90'];
const OPT_OUT_KEY = 'gta_rs_metrics_off';

function polygonArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return Math.abs(a) / 2;
}

/**
 * How much of a projected quad is on screen.
 * @param {{x:number,y:number}[]} ndc corners in normalised device coordinates (-1..1), in order
 * @returns {{onScreen:number, share:number}} visible fraction of the quad, fraction of the screen it covers
 */
export function screenCoverage(ndc) {
  const full = polygonArea(ndc);
  if (full < 1e-9) return { onScreen: 0, share: 0 };
  let poly = ndc;
  for (const [axis, sign] of [['x', 1], ['x', -1], ['y', 1], ['y', -1]]) {
    const next = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = 1 - sign * a[axis], db = 1 - sign * b[axis];
      if (da >= 0) next.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        next.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    poly = next;
    if (poly.length < 3) return { onScreen: 0, share: 0 };
  }
  const visible = polygonArea(poly);
  return { onScreen: visible / full, share: visible / 4 };
}

/** Exposure bookkeeping for one surface, separated from the 3D so it can be tested on its own. */
export function createExposure() {
  let run = 0, hidden = Infinity, counted = false;
  return {
    /** Advance by dt with the surface visible or not. Returns { impression, seconds } to add. */
    step(dt, visible) {
      if (!visible) {
        hidden += dt;
        run = 0;
        if (hidden >= RULES.REPEAT_GAP) counted = false;
        return { impression: 0, seconds: 0 };
      }
      const before = run;
      run += dt;
      hidden = 0;
      if (run < RULES.MIN_SECONDS) return { impression: 0, seconds: 0 };
      const seconds = before < RULES.MIN_SECONDS ? run : dt; // the first full second counts from its start
      const impression = counted ? 0 : 1;
      counted = true;
      return { impression, seconds };
    },
  };
}

function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16);
  (globalThis.crypto || { getRandomValues: (a) => a.forEach((_, i) => (a[i] = Math.random() * 256)) }).getRandomValues(b);
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((v) => v.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function optedOut() {
  try {
    const flag = new URLSearchParams(location.search).get('nemerat');
    if (flag === '1') localStorage.setItem(OPT_OUT_KEY, '1');
    if (flag === '0') localStorage.removeItem(OPT_OUT_KEY);
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {{scene:THREE.Scene, camera:THREE.Camera, clearDistance?:(from:{x:number,z:number}, to:{x:number,z:number})=>number,
 *          isActive?:()=>boolean, endpoint?:string, flushSeconds?:number}} o
 *   clearDistance: free distance from `from` towards `to` before a wall is hit (2D); omit to skip the wall test
 */
export function createAdMetrics66({ scene, camera, clearDistance = null, isActive = () => true, endpoint = '/api/ads-metrics', flushSeconds = 60 }) {
  const off = optedOut();
  const session = uuid();
  const roots = new Map();
  const state = new Map(); // surface key -> { exposure, clearAt, clear }
  const pending = new Map(); // surface key -> event row
  const totals = { impressions: 0, seconds: 0, clicks: 0 };
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const centre = new THREE.Vector3(), normal = new THREE.Vector3(), toCam = new THREE.Vector3();
  const cosMax = Math.cos(THREE.MathUtils.degToRad(RULES.MAX_ANGLE));
  let sample = 0, sinceFlush = 0, clock = 0, last = 0;

  function faces() {
    const list = [], replaced = new Set();
    for (const name of ROOTS) {
      let root = roots.get(name);
      if (!root || root.parent == null) {
        root = scene.getObjectByName(name);
        if (root) roots.set(name, root);
      }
      if (!root || !root.visible) continue;
      root.traverse((o) => {
        if (o.userData?.replacesSlotId) replaced.add(o.userData.replacesSlotId);
        if (!o.isMesh || !o.userData?.adSlotId || o.userData.vacant) return;
        for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return;
        if (o.material && o.material.visible === false) return;
        list.push(o);
      });
    }
    // A campaign board mounted over an older fixed slot replaces it: count the place once.
    return list.filter((o) => o.userData.adSource === 'campaign' || !replaced.has(o.userData.adSlotId));
  }

  /** Why a surface does or does not count right now. `reason` is empty when it counts. */
  function verdict(face, st) {
    const g = face.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const { min, max } = g.boundingBox, z = (min.z + max.z) / 2;
    corner[0].set(min.x, min.y, z); corner[1].set(max.x, min.y, z); corner[2].set(max.x, max.y, z); corner[3].set(min.x, max.y, z);
    centre.set((min.x + max.x) / 2, (min.y + max.y) / 2, z).applyMatrix4(face.matrixWorld);
    const v = { distance: centre.distanceTo(camera.position), angle: 180, onScreen: 0, share: 0, reason: '' };
    if (v.distance > RULES.MAX_DISTANCE || v.distance < 0.5) return (v.reason = 'far'), v;
    normal.set(0, 0, 1).transformDirection(face.matrixWorld);
    toCam.copy(camera.position).sub(centre).divideScalar(v.distance);
    const cos = normal.dot(toCam);
    v.angle = THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, cos))));
    if (cos < cosMax) return (v.reason = 'angle'), v;
    const ndc = [];
    for (const c of corner) {
      c.applyMatrix4(face.matrixWorld).project(camera);
      if (c.z > 1 || c.z < -1) return (v.reason = 'behind'), v; // behind the camera or beyond the far plane
      ndc.push({ x: c.x, y: c.y });
    }
    Object.assign(v, screenCoverage(ndc));
    if (v.onScreen < RULES.MIN_ON_SCREEN) return (v.reason = 'off-screen'), v;
    if (v.share < RULES.MIN_SCREEN_SHARE) return (v.reason = 'small'), v;
    if (clearDistance) {
      // Walls are checked at most every 1.5 s per surface: it is the only costly test.
      if (clock >= st.clearAt) {
        const from = { x: centre.x + normal.x * 0.6, z: centre.z + normal.z * 0.6 };
        const flat = Math.hypot(camera.position.x - from.x, camera.position.z - from.z);
        st.clear = flat < 0.5 || clearDistance(from, camera.position) >= flat - 0.3;
        st.clearAt = clock + 1.5;
      }
      if (!st.clear) return (v.reason = 'wall'), v;
    }
    return v;
  }

  function add(face, key, impressions, seconds, clicks) {
    let row = pending.get(key);
    if (!row) {
      const u = face.userData;
      pending.set(key, (row = { slot: String(u.adSlotId), campaign: String(u.adVisualId || ''), label: String(u.adLabel || '').slice(0, 120), impressions: 0, seconds: 0, clicks: 0 }));
    }
    row.impressions += impressions;
    row.seconds += seconds;
    row.clicks += clicks;
    totals.impressions += impressions;
    totals.seconds += seconds;
    totals.clicks += clicks;
  }

  function flush(final = false) {
    sinceFlush = 0;
    if (off || !pending.size) return;
    const events = [...pending.values()].map((r) => ({ ...r, seconds: Math.round(r.seconds * 10) / 10 }));
    pending.clear();
    const body = JSON.stringify({ session, events });
    try {
      if (final && navigator.sendBeacon) navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
      else fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
    } catch {
      // measuring must never disturb the game
    }
  }

  if (!off && typeof addEventListener === 'function') {
    addEventListener('pagehide', () => flush(true));
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush(true));
  }

  const keyOf = (face) => `${face.userData.adSlotId}|${face.userData.adVisualId || ''}`;

  return {
    session,
    totals,
    enabled: !off,
    /** Call every frame. Without an argument it measures real time itself (gaps over 1 s are ignored). */
    update(dt) {
      if (off) return;
      if (dt === undefined) {
        const now = performance.now();
        dt = last ? Math.min(1, (now - last) / 1000) : 0;
        last = now;
      }
      clock += dt;
      sinceFlush += dt;
      sample += dt;
      if (sample >= 0.25) {
        const step = sample;
        sample = 0;
        const active = isActive();
        const seen = new Set();
        if (active) {
          // A surface may have several faces (V board, double-sided board): it is seen when any is.
          const bySurface = new Map();
          for (const face of faces()) {
            const key = keyOf(face);
            if (!bySurface.has(key)) bySurface.set(key, []);
            bySurface.get(key).push(face);
          }
          for (const [key, list] of bySurface) {
            let st = state.get(key);
            if (!st) state.set(key, (st = { exposure: createExposure(), walls: new Map() }));
            seen.add(key);
            const visible = list.some((face) => {
              if (!st.walls.has(face)) st.walls.set(face, { clearAt: 0, clear: false });
              return !verdict(face, st.walls.get(face)).reason;
            });
            const r = st.exposure.step(step, visible);
            if (r.impression || r.seconds) add(list[0], key, r.impression, r.seconds, 0);
          }
        }
        for (const [key, st] of state) if (!seen.has(key)) st.exposure.step(step, false);
      }
      if (sinceFlush >= flushSeconds) flush(false);
    },
    /** A visitor followed an ad's link. */
    click(slotId) {
      if (off || !slotId) return;
      const face = faces().find((f) => f.userData.adSlotId === slotId);
      if (face) add(face, keyOf(face), 0, 0, 1);
      else {
        const key = `${slotId}|`;
        const row = pending.get(key) || { slot: String(slotId), campaign: '', label: '', impressions: 0, seconds: 0, clicks: 0 };
        row.clicks += 1;
        totals.clicks += 1;
        pending.set(key, row);
      }
    },
    flush,
    /** For checks: surfaces currently eligible, and what is waiting to be sent. */
    debug: () => ({ faces: faces().length, pending: [...pending.values()] }),
    /**
     * Why each surface counts or not at this moment, nearest first. In the browser console:
     * console.table(__adMetrics66.inspect()). reason: far | angle | behind | off-screen | small | wall | '' (counts)
     */
    inspect: () => faces().map((f) => {
      const v = verdict(f, { clearAt: 0, clear: false });
      return { slot: f.userData.adSlotId, label: f.userData.adLabel || '', distance: Math.round(v.distance), angle: Math.round(v.angle), onScreen: +v.onScreen.toFixed(2), share: +v.share.toFixed(4), reason: v.reason };
    }).sort((a, b) => a.distance - b.distance),
  };
}
