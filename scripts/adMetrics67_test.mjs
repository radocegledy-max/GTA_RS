import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RULES, screenCoverage, createExposure, createAdMetrics67 } from '../src/engine/adMetrics67.js';
import { BadRequest, LIMITS, validateBatch, recordBatch, readStats, dayOf, RAW_PREFIX, DAY_PREFIX } from '../api/_lib/adsMetricsCore.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

// --- screen geometry -----------------------------------------------------------------------
{
  const quad = (x0, x1, y0 = -0.1, y1 = 0.1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  const full = screenCoverage(quad(-0.2, 0.2));
  close(full.onScreen, 1); close(full.share, 0.02);
  close(screenCoverage(quad(0.8, 1.2)).onScreen, 0.5);
  assert.equal(screenCoverage(quad(2, 3)).onScreen, 0);
}

// --- exposure rule: one second without a break, one impression per pass ----------------------
{
  const e = createExposure();
  let imp = 0, sec = 0;
  const run = (dt, n, visible) => { for (let i = 0; i < n; i++) { const r = e.step(dt, visible); imp += r.impression; sec += r.seconds; } };
  run(0.25, 3, true);            // 0.75 s: not yet
  assert.equal(imp, 0); assert.equal(sec, 0);
  run(0.25, 1, false);           // a blink resets the run
  run(0.25, 3, true);
  assert.equal(imp, 0);
  run(0.25, 5, true);            // 2.0 s in view: one impression, time counted from the start of the run
  assert.equal(imp, 1); close(sec, 2.0);
  run(0.25, 8, false);           // 2 s away: still the same pass
  run(0.25, 8, true);
  assert.equal(imp, 1); close(sec, 4.0);
  run(0.25, RULES.REPEAT_GAP * 4, false); // gone long enough: next time is a new impression
  run(0.25, 4, true);
  assert.equal(imp, 2);
}

// --- tracker in a real three.js scene --------------------------------------------------------
{
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 4, -22);
  camera.updateMatrixWorld(true);
  const root = new THREE.Group(); root.name = 'MarketingSurfaces90'; scene.add(root);
  const mk = (id, x, z, rotY, extra = {}) => {
    const g = new THREE.Group(); g.position.set(x, 4, z); g.rotation.y = rotY; g.userData.slotId = id;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial());
    Object.assign(face.userData, { adSlotId: id, adVisualId: 'vis_1', adLabel: 'Plocha ' + id, adSource: 'campaign' }, extra);
    g.add(face); root.add(g);
    return face;
  };
  mk('front', 0, -22, 0);                 // faces the camera, 8 x 4 m at 22 m = 2.7 % of the screen
  mk('back', 0, -22.5, Math.PI);          // same place, turned away
  mk('far', 0, -400, 0);                  // too far
  mk('small', 0, -100, 0);                // in range but under 1.5 % of the screen
  mk('edge-on', 9, -22, Math.PI / 2 * 0.98); // nearly edge-on
  mk('walled', -9, -22, 0);              // behind a wall (see clearDistance)
  mk('empty', 3, -15, 0, { vacant: true }); // nothing is advertised there
  // a double-sided board: one face towards the camera, one away -> seen, and counted once
  const twin = new THREE.Group(); twin.position.set(-14, 4, -22); twin.rotation.y = 0.55; twin.userData.slotId = 'twin'; root.add(twin);
  for (const yaw of [0, Math.PI]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial());
    f.rotation.y = yaw; f.position.z = yaw ? -0.2 : 0.2;
    Object.assign(f.userData, { adSlotId: 'twin', adVisualId: 'vis_2', adLabel: 'Dvojplocha', adSource: 'campaign' });
    twin.add(f);
  }
  scene.updateMatrixWorld(true);

  let active = true;
  const sent = [];
  globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return { ok: true }; };
  const m = createAdMetrics67({
    scene, camera, flushSeconds: 3, isActive: () => active,
    clearDistance: (from, to) => (from.x < -5 && from.x > -11 ? 1 : Math.hypot(to.x - from.x, to.z - from.z)),
  });
  assert.equal(m.debug().faces, 8); // the vacant one is not a candidate at all
  for (let i = 0; i < 8; i++) m.update(0.25); // 2 s
  assert.deepEqual(m.debug().pending.map((p) => [p.slot, p.impressions, p.seconds]), [['front', 1, 2], ['twin', 1, 2]]);
  assert.equal(m.totals.impressions, 2);
  close(m.totals.seconds, 4.0);
  active = false;                                // editor open: nothing counts
  for (let i = 0; i < 8; i++) m.update(0.25);
  close(m.totals.seconds, 4.0);
  m.click('front');
  assert.equal(sent.length, 1);                  // flushed after 3 s
  assert.match(sent[0].session, /^[0-9a-f-]{36}$/);
  assert.deepEqual(sent[0].events, [
    { slot: 'front', campaign: 'vis_1', label: 'Plocha front', impressions: 1, seconds: 2, clicks: 0 },
    { slot: 'twin', campaign: 'vis_2', label: 'Dvojplocha', impressions: 1, seconds: 2, clicks: 0 },
  ]);
  m.flush();
  assert.deepEqual(sent[1].events.map((e) => [e.slot, e.clicks]), [['front', 1]]);
}

// --- server: input is not trusted ------------------------------------------------------------
const S1 = '3f2b8c1e-7a44-4d0b-9c55-0a1b2c3d4e5f', S2 = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';
{
  const { events } = validateBatch({ session: S1, events: [
    { slot: 'amfi_3', impressions: 9999, seconds: 1e9, clicks: -5, label: 'Amfiteáter <b>x</b>' },
    { slot: 'nic', impressions: 0, seconds: 0, clicks: 0 },
  ] });
  assert.deepEqual(events, [{ slot: 'amfi_3', campaign: '', label: 'Amfiteáter  b x /b', impressions: LIMITS.impressions, seconds: LIMITS.seconds, clicks: 0 }]);
  assert.throws(() => validateBatch({ session: 'nie', events: [] }), BadRequest);
  assert.throws(() => validateBatch({ session: S1, events: [{ slot: "x'; drop" }] }), BadRequest);
  assert.throws(() => validateBatch({ session: S1, events: new Array(500).fill({ slot: 'a', impressions: 1 }) }), BadRequest);
}

// --- server: batches fold into days, past days close ------------------------------------------
{
  const files = new Map();
  let writes = 0;
  const store = {
    async list(prefix) { return [...files.keys()].filter((k) => k.startsWith(prefix)).map((pathname) => ({ pathname, url: pathname })); },
    async read(e) { return files.has(e.pathname) ? structuredClone(files.get(e.pathname)) : null; },
    async write(pathname, value) { writes++; files.set(pathname, structuredClone(value)); },
    async remove(entries) { for (const e of entries) files.delete(e.pathname); },
  };
  const t0 = Date.parse('2026-12-24T10:00:00+01:00'), d0 = '2026-12-24', d1 = '2026-12-25';
  assert.equal(dayOf(t0), d0);
  assert.equal(dayOf(Date.parse('2026-12-24T23:30:00Z')), d1); // the town's day, not UTC
  const ev = (slot, impressions, seconds, clicks = 0) => ({ slot, campaign: 'vis_1', label: 'Plocha ' + slot, impressions, seconds, clicks });
  await recordBatch(store, { session: S1, events: [ev('a', 1, 4.5)] }, t0);
  await recordBatch(store, { session: S1, events: [ev('a', 2, 3, 1)] }, t0 + 60000);
  await recordBatch(store, { session: S2, events: [ev('a', 1, 2), ev('b', 1, 1)] }, t0 + 120000);
  assert.deepEqual(await recordBatch(store, { session: S2, events: [ev('a', 0, 0)] }, t0), { recorded: 0 });
  assert.equal([...files.keys()].filter((k) => k.startsWith(RAW_PREFIX)).length, 3);

  const range = { from: '2026-12-01', to: '2026-12-31' };
  const same = await readStats(store, range, t0 + 3600000);
  assert.deepEqual(same, [
    { day: d0, slot: 'a', campaign: 'vis_1', label: 'Plocha a', impressions: 4, seconds: 9.5, clicks: 1, reach: 2 },
    { day: d0, slot: 'b', campaign: 'vis_1', label: 'Plocha b', impressions: 1, seconds: 1, clicks: 0, reach: 1 },
  ]);
  // reading twice must not count anything twice, and must not rewrite when nothing is new
  const w = writes;
  assert.deepEqual(await readStats(store, range, t0 + 3600000), same);
  assert.equal(writes, w);
  // a late batch the same day is folded in; the same visit does not raise reach
  await recordBatch(store, { session: S1, events: [ev('b', 1, 2)] }, t0 + 7200000);
  const later = await readStats(store, range, t0 + 7300000);
  assert.deepEqual(later[1], { day: d0, slot: 'b', campaign: 'vis_1', label: 'Plocha b', impressions: 2, seconds: 3, clicks: 0, reach: 2 });

  // next day: the day closes, batches and visit ids are gone, totals stay
  await recordBatch(store, { session: S2, events: [ev('a', 1, 1)] }, t0 + 86400000);
  const next = await readStats(store, range, t0 + 86400000 + 60000);
  assert.deepEqual(next.map((r) => [r.day, r.slot, r.impressions, r.reach]), [[d0, 'a', 4, 2], [d0, 'b', 2, 2], [d1, 'a', 1, 1]]);
  assert.equal([...files.keys()].filter((k) => k.startsWith(RAW_PREFIX + d0)).length, 0);
  const closed = [...files.entries()].filter(([k]) => k.startsWith(DAY_PREFIX + d0));
  assert.equal(closed.length, 1);
  assert.equal(closed[0][1].closed, true);
  assert.ok(!JSON.stringify(closed[0][1]).includes(S1));
  assert.deepEqual((await readStats(store, range, t0 + 2 * 86400000)).map((r) => r.impressions), [4, 2, 1]);
  assert.deepEqual(await readStats(store, { from: d1, to: d1 }, t0 + 2 * 86400000), [{ day: d1, slot: 'a', campaign: 'vis_1', label: 'Plocha a', impressions: 1, seconds: 1, clicks: 0, reach: 1 }]);
  await assert.rejects(readStats(store, { from: '2026-01-01', to: '2026-12-31' }), BadRequest);
  await assert.rejects(readStats(store, { from: 'x', to: d1 }), BadRequest);
}
console.log('adMetrics67: ok');
