/**
 * Viewability measurement: an ad is only worth something when somebody could actually see it.
 *
 * A slot is "viewable" in a frame sample when ALL of these hold:
 *   - it faces the camera within MAX_ANGLE,
 *   - at least MIN_ON_SCREEN of its area is inside the screen,
 *   - it covers at least MIN_SCREEN_SHARE of the screen,
 *   - nothing solid stands between the camera and the surface.
 * One *impression* = MIN_SECONDS of continuous viewability. Viewable seconds are also summed.
 * (Thresholds follow the spirit of the IAB/MRC intrinsic in-game measurement guidelines; they are
 * constants here so they can be tuned or tightened for a specific advertiser.)
 *
 * Privacy: a random per-visit id only. No cookies, no storage, no personal data.
 */
import * as THREE from 'three';

export const RULES = { MAX_ANGLE: 55, MIN_ON_SCREEN: 0.5, MIN_SCREEN_SHARE: 0.015, MIN_SECONDS: 1, MAX_DISTANCE: 160 };

const SAMPLE = 0.2;
const FLUSH = 15;
const corner = new THREE.Vector3();
const toCam = new THREE.Vector3();
const dir = new THREE.Vector3();

/**
 * Pure geometry test, exported for unit tests.
 * @param {{x:number,y:number}[]} ndc  the four corners in normalised device coordinates
 * @returns {{onScreen:number, share:number}} fraction of the quad on screen, share of the screen covered
 */
export function screenCoverage(ndc) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of ndc) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const full = (maxX - minX) * (maxY - minY);
  if (full <= 0) return { onScreen: 0, share: 0 };
  const w = Math.max(0, Math.min(maxX, 1) - Math.max(minX, -1));
  const h = Math.max(0, Math.min(maxY, 1) - Math.max(minY, -1));
  return { onScreen: (w * h) / full, share: (w * h) / 4 };
}

export function createAdTracker({ engine, physics, surfaces, endpoint = '/api/impressions' }) {
  const session = crypto.randomUUID();
  const live = new Map(); // slot id -> { streak, counted }
  const pending = new Map(); // "slot|campaign" -> { impressions, seconds, clicks }
  const totals = new Map(); // slot id -> { impressions, seconds, clicks } for the on-screen editor
  let sampleIn = 0;
  let flushIn = FLUSH;
  let enabled = true;

  function bump(slotId, campaignId, field, amount) {
    const key = `${slotId}|${campaignId || ''}`;
    const p = pending.get(key) || { impressions: 0, seconds: 0, clicks: 0 };
    p[field] += amount;
    pending.set(key, p);
    const t = totals.get(slotId) || { impressions: 0, seconds: 0, clicks: 0 };
    t[field] += amount;
    totals.set(slotId, t);
  }

  function viewable(e, camera, excludeBody) {
    toCam.copy(camera.position).sub(e.centre);
    const dist = toCam.length();
    if (dist > RULES.MAX_DISTANCE || dist < 0.5) return false;
    const cos = toCam.dot(e.normal) / dist;
    if (cos < Math.cos(THREE.MathUtils.degToRad(RULES.MAX_ANGLE))) return false;
    const ndc = [];
    const { w, h } = e.slot;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.set((sx * w) / 2, (sy * h) / 2, 0.07).applyMatrix4(e.group.matrixWorld);
      if (dir.copy(corner).applyMatrix4(camera.matrixWorldInverse).z > -camera.near) return false; // behind the camera
      corner.project(camera);
      ndc.push({ x: corner.x, y: corner.y });
    }
    const cov = screenCoverage(ndc);
    if (cov.onScreen < RULES.MIN_ON_SCREEN || cov.share < RULES.MIN_SCREEN_SHARE) return false;
    dir.copy(e.centre).sub(camera.position).normalize();
    const hit = physics.raycast(camera.position, dir, dist - 0.3, excludeBody);
    return !hit;
  }

  function flush(final = false) {
    if (!pending.size || !enabled) return;
    const events = [...pending].map(([key, v]) => {
      const [slot, campaign] = key.split('|');
      return { slot, campaign: campaign || null, impressions: v.impressions, seconds: Math.round(v.seconds * 10) / 10, clicks: v.clicks };
    });
    pending.clear();
    const body = JSON.stringify({ session, events });
    try {
      if (final && navigator.sendBeacon) navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
      else fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
    } catch {
      /* measurement must never break the game */
    }
  }
  addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush(true));

  return {
    session,
    totals,
    setEnabled(on) {
      enabled = on;
    },
    click(slotId) {
      const e = surfaces.entries.get(slotId);
      if (e) bump(slotId, e.campaign?.id, 'clicks', 1);
    },
    update(dt, excludeBody) {
      if (document.visibilityState !== 'visible') return;
      if ((flushIn -= dt) <= 0) {
        flushIn = FLUSH;
        flush();
      }
      if ((sampleIn -= dt) > 0) return;
      const elapsed = SAMPLE - sampleIn;
      sampleIn = SAMPLE;
      for (const [id, e] of surfaces.entries) {
        const state = live.get(id) || { streak: 0, counted: false };
        if (viewable(e, engine.camera, excludeBody)) {
          state.streak += elapsed;
          bump(id, e.campaign?.id, 'seconds', elapsed);
          if (!state.counted && state.streak >= RULES.MIN_SECONDS) {
            state.counted = true;
            bump(id, e.campaign?.id, 'impressions', 1);
          }
        } else {
          state.streak = 0;
          state.counted = false;
        }
        live.set(id, state);
      }
    },
  };
}
