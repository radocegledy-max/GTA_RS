import { Color } from 'three';
import {rearSvobodu156} from './svobodu91.js';
import { BODONA_REAR_ENTRANCES } from './bodonaRearEntries90.js';

// J. Bodona has individual rear entrances. Address-based additions are
// limited to TARGET_SECTIONS. Only STAIRCORE_THROUGH_BLOCKS can also
// receive through-entrances on the opposite elevation.

const CANOPY_CONCRETE = new Color('#b8b6b0').toArray();
const CANOPY_UNDERSIDE = new Color('#77797c').toArray();
const STEP_CONCRETE = new Color('#a8a6a0').toArray();
const WALK_PAVER = new Color('#96948e').toArray();
const PORTAL_SURROUND = new Color('#585d64').toArray();
const DOOR_FRAME = new Color('#2b3139').toArray();
const DOOR_PANEL = new Color('#3a414a').toArray();
const HANDLE_METAL = new Color('#cfd3d8').toArray();
const INTERCOM_PANEL = new Color('#c2c5ca').toArray();
const RAIL_METAL = new Color('#2d333b').toArray();

// Real address-section counts for multi-entrance apartment blocks where the
// fallback single-door placement left most sections without entrances.
const TARGET_SECTIONS = {
  // L. Svobodu 1741 / 1751 have four scanned north canopies each.
  // Interpolation by address covers the cellar and landing glazing
  // (929_19/21/31/49 and 930_2/10, SRF1 on 930_20/26).
  // 931 has two driveway and four court portals in novomeskeho150.
  933: 7,  // L. Novomeského 1752/1–11
  2225: 6, // Nám. Š. M. Daxnera 1252/10–15
  // Športová 1539/2–8 has four explicit axes in sportova157.
  // Škultétyho 350 (#4529) spans a carriageway. Interpolating doors
  // by address count puts a concrete stair and portal across the underpass.
  1707: 4, // Okružná 1486/114–116D
  4527: 3, // Škultétyho 1985/6–10
  2192: 3, // Nám. Š. M. Daxnera 1253/7–9
  2193: 3, // Nám. Š. M. Daxnera 1254/4–6
  // Družstevná 840, 842, 843 and 846 each have one 2+1 split across
  // surveyWings. Applying the whole address count to *both* wings
  // creates three duplicate staircases per building over scanned walls.
  // 945 has two measured porches below the red bands, see sedliacka151.
  4798: 2, // Gorkého 319/29–31
  4799: 2, // Daxnerova 490/38–40
  2467: 2, // Kuzmányho 626/5–7
  2482: 2, // Družstevná 841/16–18
  4863: 2, // Kraskova 619/10–12
};

function addLocalBox(builder, at, tx, tz, nx, nz, u0, u1, y0, y1, d0, d1, col, mat = 'plasterClean') {
  const p = (u, y, d) => at(u, y, d);
  builder.addQuad(mat, p(u0, y0, d1), p(u1, y0, d1), p(u1, y1, d1), p(u0, y1, d1), [0, 0], [1, 0], [1, 1], [0, 1], [nx, 0, nz], col);
  builder.addQuad(mat, p(u1, y0, d0), p(u0, y0, d0), p(u0, y1, d0), p(u1, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [-nx, 0, -nz], col);
  builder.addQuad(mat, p(u0, y0, d0), p(u0, y0, d1), p(u0, y1, d1), p(u0, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [-tx, 0, -tz], col);
  builder.addQuad(mat, p(u1, y0, d1), p(u1, y0, d0), p(u1, y1, d0), p(u1, y1, d1), [0, 0], [1, 0], [1, 1], [0, 1], [tx, 0, tz], col);
  builder.addQuad(mat, p(u0, y1, d1), p(u1, y1, d1), p(u1, y1, d0), p(u0, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
  builder.addQuad(mat, p(u0, y0, d0), p(u1, y0, d0), p(u1, y0, d1), p(u0, y0, d1), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col);
}

function renderPortalAssembly(builder, dem, x0, z0, tx, tz, nx, nz, uc) {
  const cx = x0 + tx * uc;
  const cz = z0 + tz * uc;
  const gWall = dem.heightAt(cx + nx * 0.25, cz + nz * 0.25);
  const gStep = dem.heightAt(cx + nx * 1.45, cz + nz * 1.45);
  const g = Math.max(gWall, gStep);
  const at = (u, y, d) => [cx + tx * u + nx * d, g + y, cz + tz * u + nz * d];

  // Solid architectural portal surround flush with facade (+0.085 m) so any
  // cellar opening behind a mirrored through-entrance is cleanly masked.
  const yBot = 0.28;
  const yTop = 2.56;
  addLocalBox(builder, at, tx, tz, nx, nz, -1.24, 1.24, -0.45, yTop + 0.04, -0.02, 0.085, PORTAL_SURROUND);

  // Stepped concrete landing + 2 descending treads with handrails
  addLocalBox(builder, at, tx, tz, nx, nz, -1.30, 1.30, -0.55, yBot, -0.02, 1.08, STEP_CONCRETE);
  addLocalBox(builder, at, tx, tz, nx, nz, -1.30, 1.30, -0.55, yBot * 0.56, 1.08, 1.42, STEP_CONCRETE);
  addLocalBox(builder, at, tx, tz, nx, nz, -1.30, 1.30, -0.55, yBot * 0.22, 1.42, 1.72, STEP_CONCRETE);

  // Dark steel side handrails flanking the steps
  for (const side of [-1, 1]) {
    const ru = side * 1.24;
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.028, ru + 0.028, yBot, yBot + 0.88, 0.14, 0.20, RAIL_METAL);
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.028, ru + 0.028, 0.0, yBot + 0.72, 1.56, 1.62, RAIL_METAL);
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.026, ru + 0.026, yBot + 0.82, yBot + 0.87, 0.14, 1.12, RAIL_METAL);
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.026, ru + 0.026, yBot + 0.68, yBot + 0.73, 1.10, 1.62, RAIL_METAL);
  }

  // Dark aluminum entrance frame & photorealistic Slovak panelák double door + intercom (Higgsfield PBR)
  addLocalBox(builder, at, tx, tz, nx, nz, -0.98, 0.98, yBot, yTop, 0.06, 0.13, DOOR_FRAME);
  builder.addQuad(
    'panelakEntryDoor',
    at(-0.88, yBot + 0.03, 0.142),
    at(0.88, yBot + 0.03, 0.142),
    at(0.88, yTop - 0.05, 0.142),
    at(-0.88, yTop - 0.05, 0.142),
    [0, 0], [1, 0], [1, 1], [0, 1],
    [nx, 0, nz]
  );
  // Subtle 3D intercom panel relief on right pier
  addLocalBox(builder, at, tx, tz, nx, nz, 1.03, 1.18, yBot + 1.08, yBot + 1.36, 0.085, 0.125, INTERCOM_PANEL);

  // Projecting concrete entrance canopy with dark drip fascia & shadowed soffit
  addLocalBox(builder, at, tx, tz, nx, nz, -1.46, 1.46, yTop + 0.02, yTop + 0.25, -0.02, 1.44, CANOPY_CONCRETE);
  addLocalBox(builder, at, tx, tz, nx, nz, -1.48, 1.48, yTop + 0.16, yTop + 0.26, 1.40, 1.47, DOOR_FRAME);
  builder.addQuad(
    'plasterClean',
    at(-1.42, yTop + 0.015, 0.02),
    at(1.42, yTop + 0.015, 0.02),
    at(1.42, yTop + 0.015, 1.40),
    at(-1.42, yTop + 0.015, 1.40),
    [0, 0], [1, 0], [1, 1], [0, 1],
    [0, -1, 0],
    CANOPY_UNDERSIDE
  );

  // Terrain-following paved concrete approach walkway (chodníček) 1.72..3.72 m out
  const wHalf = 1.08;
  for (let s = 0; s < 2; s++) {
    const d0 = 1.72 + s * 1.0;
    const d1 = d0 + 1.0;
    const p00 = [cx - tx * wHalf + nx * d0, dem.heightAt(cx - tx * wHalf + nx * d0, cz - tz * wHalf + nz * d0) + 0.045, cz - tz * wHalf + nz * d0];
    const p10 = [cx + tx * wHalf + nx * d0, dem.heightAt(cx + tx * wHalf + nx * d0, cz + tz * wHalf + nz * d0) + 0.045, cz + tz * wHalf + nz * d0];
    const p11 = [cx + tx * wHalf + nx * d1, dem.heightAt(cx + tx * wHalf + nx * d1, cz + tz * wHalf + nz * d1) + 0.045, cz + tz * wHalf + nz * d1];
    const p01 = [cx - tx * wHalf + nx * d1, dem.heightAt(cx - tx * wHalf + nx * d1, cz - tz * wHalf + nz * d1) + 0.045, cz - tz * wHalf + nz * d1];
    builder.addQuad('plasterClean', p00, p10, p11, p01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], WALK_PAVER);
  }
}

// Compact under-loggia recessed SW street entrance for #930 (sv_cache/bld_930.jpg) & #929 (929_11):
// sits cleanly beneath the 1st-floor loggia slab without adding a conflicting projecting canopy.
function renderLoggiaEntry90(builder, dem, x0, z0, tx, tz, nx, nz, u) {
  const cx = x0 + tx * u;
  const cz = z0 + tz * u;
  const yG = dem.heightAt(cx + nx * 0.20, cz + nz * 0.20);
  const at = (du, y, d) => [cx + tx * du + nx * d, yG + y, cz + tz * du + nz * d];
  const yBot = 0.16;
  const yTop = 2.40;
  // Low concrete threshold step + side jamb reveal
  addLocalBox(builder, at, tx, tz, nx, nz, -1.28, 1.28, -0.45, yBot, -0.02, 0.65, STEP_CONCRETE);
  addLocalBox(builder, at, tx, tz, nx, nz, -1.26, 1.26, -0.35, yTop + 0.06, -0.02, 0.06, PORTAL_SURROUND);
  // Crisp aluminum entrance frame + glazed Slovak panelák double door + intercom
  addLocalBox(builder, at, tx, tz, nx, nz, -0.92, 0.92, yBot, yTop, 0.04, 0.11, DOOR_FRAME);
  builder.addQuad(
    'panelakEntryDoor',
    at(-0.82, yBot + 0.03, 0.122),
    at(0.82, yBot + 0.03, 0.122),
    at(0.82, yTop - 0.05, 0.122),
    at(-0.82, yTop - 0.05, 0.122),
    [0, 0], [1, 0], [1, 1], [0, 1],
    [nx, 0, nz]
  );
  addLocalBox(builder, at, tx, tz, nx, nz, 0.96, 1.12, yBot + 1.05, yBot + 1.35, 0.06, 0.10, INTERCOM_PANEL);
  // Terrain-following approach walkway (chodníček) 0.65..2.65 m
  const wHalf = 0.98;
  for (let s = 0; s < 2; s++) {
    const d0 = 0.65 + s * 1.0;
    const d1 = d0 + 1.0;
    const p00 = [cx - tx * wHalf + nx * d0, dem.heightAt(cx - tx * wHalf + nx * d0, cz - tz * wHalf + nz * d0) + 0.045, cz - tz * wHalf + nz * d0];
    const p10 = [cx + tx * wHalf + nx * d0, dem.heightAt(cx + tx * wHalf + nx * d0, cz + tz * wHalf + nz * d0) + 0.045, cz + tz * wHalf + nz * d0];
    const p11 = [cx + tx * wHalf + nx * d1, dem.heightAt(cx + tx * wHalf + nx * d1, cz + tz * wHalf + nz * d1) + 0.045, cz + tz * wHalf + nz * d1];
    const p01 = [cx - tx * wHalf + nx * d1, dem.heightAt(cx - tx * wHalf + nx * d1, cz - tz * wHalf + nz * d1) + 0.045, cz - tz * wHalf + nz * d1];
    builder.addQuad('plasterClean', p00, p10, p11, p01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], WALK_PAVER);
  }
}

// Merge consecutive collinear exposed edges on the same side into continuous
// wall runs so staircore bays split by a cadastral midpoint vertex (e.g. two
// ~1.9 m collinear segments on #2203 Jánošíkova, #2201, #604, #2381, #2384)
// are treated as one ~3.8 m facade span instead of skipped as too narrow.
function buildMergedRuns(pts, edges) {
  const n = edges.length;
  if (!n) return [];
  const runs = [];
  for (let i = 0; i < n; i++) {
    const e = edges[i];
    if (!e || e.party || !e.side || e.len < 0.15) continue;
    const [x0, z0] = pts[e.i];
    const [x1, z1] = pts[(e.i + 1) % pts.length];
    const prev = runs[runs.length - 1];
    if (
      prev &&
      prev.endEdge === (e.i - 1 + n) % n &&
      prev.side === e.side &&
      prev.tx * e.tx + prev.tz * e.tz > 0.985
    ) {
      const dx = x1 - prev.x0;
      const dz = z1 - prev.z0;
      const totalLen = Math.hypot(dx, dz);
      if (totalLen > 1e-4) {
        prev.x1 = x1;
        prev.z1 = z1;
        prev.totalLen = totalLen;
        prev.tx = dx / totalLen;
        prev.tz = dz / totalLen;
        prev.nx = -prev.tz;
        prev.nz = prev.tx;
        prev.endEdge = e.i;
      }
    } else {
      runs.push({
        side: e.side,
        startEdge: e.i,
        endEdge: e.i,
        x0,
        z0,
        x1,
        z1,
        tx: e.tx,
        tz: e.tz,
        nx: -e.tz,
        nz: e.tx,
        totalLen: e.len,
      });
    }
  }
  // Handle wrap-around collinear merge between last and first polygon edge.
  if (runs.length >= 2) {
    const first = runs[0];
    const last = runs[runs.length - 1];
    if (
      last.endEdge === n - 1 &&
      first.startEdge === 0 &&
      last.side === first.side &&
      last.tx * first.tx + last.tz * first.tz > 0.985
    ) {
      const dx = first.x1 - last.x0;
      const dz = first.z1 - last.z0;
      const totalLen = Math.hypot(dx, dz);
      if (totalLen > 1e-4) {
        first.x0 = last.x0;
        first.z0 = last.z0;
        first.startEdge = last.startEdge;
        first.totalLen = totalLen;
        first.tx = dx / totalLen;
        first.tz = dz / totalLen;
        first.nx = -first.tz;
        first.nz = first.tx;
        runs.pop();
      }
    }
  }
  return runs;
}

// Project point (px, pz) along ray (rx, rz) onto any merged wall run on oppSide.
function projectToOppositeRun(runs, px, pz, rx, rz, oppSide) {
  let best = null;
  let nearBest = null;
  for (const run of runs) {
    if (run.side !== oppSide || run.totalLen < 2.5) continue;
    const ex = run.x1 - run.x0;
    const ez = run.z1 - run.z0;
    // Solve: (px, pz) + t*(rx, rz) = (x0, z0) + s*(ex, ez)
    const denom = rx * ez - rz * ex;
    if (Math.abs(denom) < 1e-5) continue;
    const dx = run.x0 - px;
    const dz = run.z0 - pz;
    const t = (dx * ez - dz * ex) / denom;
    const s = (dx * rz - dz * rx) / denom;
    if (t < 6.0 || t > 26.0) continue; // realistic apartment block depth 6..26 m
    const rawU = s * run.totalLen;
    if (rawU >= 0.75 && rawU <= run.totalLen - 0.75) {
      const u = run.totalLen <= 4.8 ? run.totalLen * 0.5 : rawU;
      if (!best || t < best.t) best = { run, u, t };
    } else if (rawU >= -1.2 && rawU <= run.totalLen + 1.2) {
      const u = run.totalLen <= 4.8
        ? run.totalLen * 0.5
        : Math.max(1.25, Math.min(run.totalLen - 1.25, rawU));
      const miss = rawU < 0 ? -rawU : rawU - run.totalLen;
      if (!nearBest || miss < nearBest.miss) nearBest = { run, u, t, miss };
    }
  }
  return best || nearBest;
}

function pointOnEdge(pts, edge, u) {
  const [x0, z0] = pts[edge];
  const [x1, z1] = pts[(edge + 1) % pts.length];
  const len = Math.hypot(x1 - x0, z1 - z0) || 1;
  return [x0 + ((x1 - x0) / len) * u, z0 + ((z1 - z0) / len) * u];
}

// Distribute N entrances evenly across all merged exposed wall runs of a given side.
function distributeAlongSide(runs, side, targetCount) {
  const sideRuns = runs.filter(r => r.side === side && r.totalLen >= 3.2);
  if (!sideRuns.length) return [];
  const totalLen = sideRuns.reduce((s, r) => s + r.totalLen, 0);
  if (totalLen < 12) return [];
  const out = [];
  for (let k = 0; k < targetCount; k++) {
    let target = ((k + 0.5) / targetCount) * totalLen;
    for (const run of sideRuns) {
      if (target <= run.totalLen) {
        const u = Math.max(1.4, Math.min(run.totalLen - 1.4, target));
        if (run.totalLen >= 2.8) out.push({ run, u });
        break;
      }
      target -= run.totalLen;
    }
  }
  return out;
}

// Photo-verified projecting-staircore blocks ("Radový dom so schodiskovými výstupkami")
// confirmed by SRF1 scan atlases (2201_3/13/17, 2203_12/17/37/40/42, 601_15, 604_24)
// to have real through-entrances in the narrow staircore bays on BOTH sides.
// All other blocks keep entrances ONLY on their real entrance elevation (never
// inventing doors on balcony/cellar walls such as #929, #930, #5872, #5724).
const STAIRCORE_THROUGH_BLOCKS = new Set([
  601, 603, 604,
  2201, 2203,
  2381, 2384, 2542,
]);

export function renderCityBlockEntries90(b, info, entries, builder, dem, grid) {
  if (!b.p?.length || !info?.edges?.length) return;
  if (b.h < 8.4) return; // only multi-storey apartment blocks (incl. 3-storey #1707 9.2m & #4863 8.9m)
  const pts = b.p;
  const edges = info.edges;
  const runs = buildMergedRuns(pts, edges);

  // Collect all already-rendered entrances in world XZ so we never double up.
  const placedXZ = [];
  for (const d of entries || []) {
    if (d.edge >= pts.length) continue;
    placedXZ.push(pointOnEdge(pts, d.edge, d.x ?? (edges[d.edge].len * 0.5)));
  }

  const toRender = [];
  const tryAddSpan = (x0, z0, tx, tz, nx, nz, totalLen, u, minSep = 5.2) => {
    if (totalLen < 2.95) return false;
    const uc = Math.max(1.48, Math.min(totalLen - 1.48, u));
    const wx = x0 + tx * uc;
    const wz = z0 + tz * uc;
    if (placedXZ.some(([px, pz]) => Math.hypot(wx - px, wz - pz) < minSep)) return false;
    placedXZ.push([wx, wz]);
    toRender.push({ x0, z0, tx, tz, nx, nz, u: uc });
    return true;
  };
  const tryAdd = (edge, u, minSep = 5.2, spanOverride = null) => {
    if (edge < 0 || edge >= pts.length) return false;
    const e = edges[edge];
    const effLen = spanOverride ?? e?.len ?? 0;
    if (!e || e.party || effLen < 2.95) return false;
    const [x0, z0] = pts[edge];
    return tryAddSpan(x0, z0, e.tx, e.tz, -e.tz, e.tx, effLen, u, minSep);
  };

  // 1. Explicit J. Bodona verified rear entrances (#915, #918, #921, #932)
  let explicit = b.series?.rearEntrances ?? BODONA_REAR_ENTRANCES[b.i];
  if (!explicit?.length && b.i === 932) {
    let longIdx = -1, bestLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L > bestLen) { bestLen = L; longIdx = i; }
    }
    if (longIdx >= 0 && bestLen > 40) {
      explicit = [{ edge: longIdx, u: 10.1 }, { edge: longIdx, u: 24.4 }, { edge: longIdx, u: 38.8 }];
    }
  }
  if (explicit?.length) {
    for (const spec of explicit) {
      if (spec.edge < pts.length) {
        const len = spec.span ?? edges[spec.edge]?.len ?? 0;
        tryAdd(spec.edge, spec.u ?? len * 0.5, 2.5, spec.span ?? null);
      }
    }
    for (const r of toRender) {
      renderPortalAssembly(builder, dem, r.x0, r.z0, r.tx, r.tz, r.nx, r.nz, r.u);
    }
    return;
  }

  // Skip Rimava custom flight blocks which already draw custom full-depth access decks
  if (b.rimavaFlights) return;

  // The merged BU plan on Tomášová 833/70 has three 36 m wings.
  // Never apply the old two-section atlas percentages to the six sides.
  if (b.i === 5783) {
    if (b.series?.svobodu91) rearSvobodu156(b, builder, dem, grid);
    return;
  }

  // 2B. Explicit 4-section Okružná 1486/114–116D block #1707 (its longest edge e17 is
  //     the perpendicular gable party wall, so side=0 on all four stepped street bays e22/e28/e34/e38).
  if (b.i === 1707) {
    for (const ei of [22, 28, 34, 38]) {
      const e = edges[ei];
      if (e && !e.party && e.len >= 3.5) tryAdd(ei, e.len * 0.5, 4.5);
    }
  }

  // 2C. SRF1-verified street-side & courtyard entrances on Dr. V. Clementisa (#850 & #935).
  //     (#930/#929/#927/#5724/#5872/#2317-#2320 verified in 2026 SRF1 + photos to have 0 doors
  //     on their cellar/balcony elevations; their real entrances come from blockStairs/estateFacades.)
  if (b.i === 850 && pts.length === 54) {
    // 6 stairwell towers on NE courtyard + all 6 Dr. V. Clementisa SW street-facing entrances (incl. e0 & e16!).
    for (const ei of [20, 24, 32, 36, 44, 48, 2, 6, 10, 14]) {
      const e = edges[ei];
      if (e && !e.party && e.len >= 2.95) tryAdd(ei, e.len * 0.5, 5.2);
    }
    tryAdd(0, 5.5, 5.2);
    tryAdd(16, 13.5, 5.2);
  }
  if (b.i === 935 && pts.length === 36) {
    // 3 stairwell bays facing Dr. V. Clementisa + opposite courtyard doors (SRF1 31k pts).
    for (const ei of [10, 14, 18]) {
      const e = edges[ei];
      if (!e || e.party || e.len < 2.95) continue;
      tryAdd(ei, e.len * 0.5, 5.2);
      const [px, pz] = pointOnEdge(pts, ei, e.len * 0.5);
      const hit = projectToOppositeRun(runs, px, pz, e.tz, -e.tx, -e.side);
      if (hit) tryAddSpan(hit.run.x0, hit.run.z0, hit.run.tx, hit.run.tz, hit.run.nx, hit.run.nz, hit.run.totalLen, hit.u, 5.2);
    }
  }
  if (b.i === 2374 && pts.length >= 2) {
    // P. Hostinského #2374 (SRF1 49k pts): continuous cantilevered ground-floor entrance canopy,
    // colonnade piers, and wide recessed glazed main lobby entrance along street edge 1.
    const e = edges[1];
    if (e && e.len > 25) {
      const [x0, z0] = pts[1];
      const gMid = dem.heightAt(x0 + e.tx * 8, z0 + e.tz * 8);
      const at = (u, y, d) => [x0 + e.tx * u + (-e.tz) * d, gMid + y, z0 + e.tz * u + e.tx * d];
      const nx = -e.tz, nz = e.tx;
      const CANOPY_EDGE = new Color('#364348').toArray();
      const PIER_COL = new Color('#dcd6c8').toArray();
      // Full-length projecting canopy fascia & underside along the ground floor (y = 3.25..3.68 m, depth = 1.95 m)
      addLocalBox(builder, at, e.tx, e.tz, nx, nz, 0.4, e.len - 0.4, 3.25, 3.66, -0.02, 1.95, CANOPY_EDGE);
      addLocalBox(builder, at, e.tx, e.tz, nx, nz, 0.4, e.len - 0.4, 3.18, 3.26, 0.02, 1.88, CANOPY_UNDERSIDE);
      // Regular colonnade support pillars supporting the canopy every ~5.4 m
      const numPiers = Math.max(4, Math.round((e.len - 2.0) / 5.4));
      for (let k = 0; k <= numPiers; k++) {
        const pu = 1.0 + ((e.len - 2.0) * k) / numPiers;
        addLocalBox(builder, at, e.tx, e.tz, nx, nz, pu - 0.16, pu + 0.16, -0.45, 3.25, 1.56, 1.86, PIER_COL);
      }
      // Wide recessed glazed entrance vestibule + double doors + concrete steps at main entrance (u = 5.7 m)
      addLocalBox(builder, at, e.tx, e.tz, nx, nz, 3.1, 8.3, -0.45, 0.32, -0.02, 1.95, STEP_CONCRETE);
      addLocalBox(builder, at, e.tx, e.tz, nx, nz, 3.1, 8.3, -0.45, 0.16, 1.95, 2.45, STEP_CONCRETE);
      addLocalBox(builder, at, e.tx, e.tz, nx, nz, 3.4, 8.0, 0.32, 3.18, 0.04, 0.14, DOOR_FRAME);
      builder.addQuad('shopGlass', at(3.55, 0.40, 0.16), at(7.85, 0.40, 0.16), at(7.85, 3.06, 0.16), at(3.55, 3.06, 0.16), [0, 0], [2, 0], [2, 1.5], [0, 1.5], [nx, 0, nz]);
      for (const mu of [4.65, 5.70, 6.75]) {
        addLocalBox(builder, at, e.tx, e.tz, nx, nz, mu - 0.045, mu + 0.045, 0.32, 3.18, 0.14, 0.21, DOOR_FRAME);
      }
      for (const hu of [5.48, 5.92]) {
        addLocalBox(builder, at, e.tx, e.tz, nx, nz, hu - 0.022, hu + 0.022, 1.15, 1.75, 0.18, 0.26, HANDLE_METAL);
      }
    }
  }

  // 2B. Železničná 686/23 Lekáreň Margarétka (#4926): ground-floor dark-framed pharmacy shopfront
  //     on edge 3 (u=0.45..10.45 m + recessed right entry 10.55..12.25 m) + central lilac vertical
  //     accent stripes on edges 1 & 3 (verified on rectified sf_4926_1.jpg & sf_4926_3.jpg).
  if (b.i === 4926 && pts.length === 4) {
    const LILAC = new Color('#b5a3ba').toArray();
    for (const [ei, u0, u1] of [[1, 5.00, 7.00], [3, 4.30, 7.35]]) {
      const e = edges[ei];
      if (!e) continue;
      const [x0, z0] = pts[ei];
      const nx = -e.tz, nz = e.tx;
      const gY = b.yg + 0.14;
      const at = (u, y, d) => [x0 + e.tx * u + nx * d, gY + y, z0 + e.tz * u + nz * d];
      builder.addQuad('plasterClean', at(u0, 3.05, 0.025), at(u1, 3.05, 0.025), at(u1, b.h - 0.12, 0.025), at(u0, b.h - 0.12, 0.025), [0, 0], [1, 0], [1, 2], [0, 2], [nx, 0, nz], LILAC);
    }
    const e3 = edges[3];
    if (e3) {
      const [x0, z0] = pts[3];
      const nx = -e3.tz, nz = e3.tx;
      const gY = b.yg + 0.14;
      const at = (u, y, d) => [x0 + e3.tx * u + nx * d, gY + y, z0 + e3.tz * u + nz * d];
      // Dark aluminum pharmacy curtain wall frame (u=0.45..12.35, y=0.05..2.92)
      addLocalBox(builder, at, e3.tx, e3.tz, nx, nz, 0.42, 12.38, -0.35, 2.94, -0.02, 0.09, DOOR_FRAME);
      builder.addQuad('shopGlass', at(0.50, 0.25, 0.105), at(10.42, 0.25, 0.105), at(10.42, 2.84, 0.105), at(0.50, 2.84, 0.105), [0, 0], [4, 0], [4, 1], [0, 1], [nx, 0, nz]);
      for (const mu of [2.15, 3.80, 5.45, 7.10, 8.75, 10.45]) {
        addLocalBox(builder, at, e3.tx, e3.tz, nx, nz, mu - 0.04, mu + 0.04, 0.05, 2.94, 0.08, 0.14, DOOR_FRAME);
      }
      // Recessed right pharmacy entrance door (u=10.52..12.28)
      builder.addQuad('panelakEntryDoor', at(10.56, 0.06, 0.115), at(12.24, 0.06, 0.115), at(12.24, 2.82, 0.115), at(10.56, 2.82, 0.115), [0, 0], [1, 0], [1, 1], [0, 1], [nx, 0, nz]);
      addLocalBox(builder, at, e3.tx, e3.tz, nx, nz, 10.35, 12.45, 2.88, 3.04, -0.02, 0.95, CANOPY_CONCRETE);
    }
  }

  // 2C. Explicit centered multi-address portals for blocks where generic fallback [BE]
  //     previously stole a slot on a blind/off-center wall (#2193, #2467, #4527, #2225, #2192).
  const EXPLICIT_PLANS = {
    2193: [[13, 9.26], [13, 27.79], [13, 46.32]], // Nám. Š. M. Daxnera 1254/4, 5, 6
    2467: [[9, 9.12], [9, 27.35]],                // Kuzmányho 626/5, 626/7
    4527: [[7, 6.60], [21, 13.05], [17, 2.78]],   // Škultétyho 1985/6, 8, 10
    2225: [[53, 3.95], [3, 7.15], [7, 7.10], [11, 7.28], [16, 7.08], [20, 7.10]], // Daxnera 1252/10-15
  };
  if (EXPLICIT_PLANS[b.i]) {
    for (const [ei, uPos] of EXPLICIT_PLANS[b.i]) {
      const e = edges[ei];
      if (!e) continue;
      const [x0, z0] = pts[ei];
      tryAddSpan(x0, z0, e.tx, e.tz, -e.tz, e.tx, e.len, uPos, 4.5);
    }
    // v53: since v43.02 this branch returned without drawing what it had planned,
    // so these four blocks (14 addresses) stood without a single door.
    for (const r of toRender) {
      renderPortalAssembly(builder, dem, r.x0, r.z0, r.tx, r.tz, r.nx, r.nz, r.u);
    }
    return;
  }

  // 3. Under-served multi-address apartment blocks: fill missing entrances ONLY
  //    on their real primary entrance elevation up to TARGET_SECTIONS[b.i] (strictly capped at targetN!).
  const targetN = TARGET_SECTIONS[b.i];
  const primarySeeds = [...(entries || [])].map(d => {
    const e = edges[d.edge];
    if (!e) return null;
    const u = d.x ?? (e.len * 0.5);
    const [px, pz] = pointOnEdge(pts, d.edge, u);
    return { side: e.side, px, pz, rx: e.tz, rz: -e.tx };
  }).filter(Boolean);

  if (targetN && primarySeeds.length < targetN) {
    // Pick the real entrance side (prefer already-surveyed entries' side, or street-flagged side)
    const existingSides = primarySeeds.map(d => d.side).filter(Boolean);
    let primSide = b.i === 2192 ? -1 : existingSides[0];
    if (!primSide) {
      const s1 = edges.filter(e => e.side === 1 && (b.f?.[e.i] & 2)).reduce((a, e) => a + e.len, 0);
      const sm = edges.filter(e => e.side === -1 && (b.f?.[e.i] & 2)).reduce((a, e) => a + e.len, 0);
      primSide = s1 >= sm ? 1 : -1;
    }
    const planned = distributeAlongSide(runs, primSide, targetN);
    for (const p of planned) {
      if (primarySeeds.length >= targetN) break;
      const { run, u } = p;
      if (tryAddSpan(run.x0, run.z0, run.tx, run.tz, run.nx, run.nz, run.totalLen, u, 6.5)) {
        const uc = Math.max(1.48, Math.min(run.totalLen - 1.48, u));
        primarySeeds.push({
          side: run.side,
          px: run.x0 + run.tx * uc,
          pz: run.z0 + run.tz * uc,
          rx: -run.nx,
          rz: -run.nz,
        });
      }
    }
  }

  // 4. Mirror through-entrances ONLY on photo-verified projecting-staircore blocks
  //    (Jánošíkova #2203, I. Hatvaniho #2201, Malohontská #601/#603/#604,
  //    #2381, #2384, #2542). Never invent doors on unverified balcony/cellar elevations.
  if (STAIRCORE_THROUGH_BLOCKS.has(b.i)) {
    const presentSides = new Set(primarySeeds.map(d => d.side).filter(Boolean));
    if (presentSides.size === 1) {
      for (const d of primarySeeds) {
        if (!d.side) continue;
        const hit = projectToOppositeRun(runs, d.px, d.pz, d.rx, d.rz, -d.side);
        if (hit) {
          const { run, u } = hit;
          tryAddSpan(run.x0, run.z0, run.tx, run.tz, run.nx, run.nz, run.totalLen, u, 5.2);
        }
      }
    }
  }

  // 4B. Photo-verified L. Svobodu SW street-side ground-level through-entrances on #5872 (5872_0) & #5724 (5724_0)
  if ((b.i === 5872 || b.i === 5724) && pts.length === 4 && edges[0]?.len > 60) {
    const e0 = edges[0];
    for (const j of [2, 6, 11, 15]) {
      tryAdd(0, (j + 0.5) * e0.len / 18, 5.2);
    }
  }

  // 4C. Photo-verified SW street-side under-loggia recessed entrances on #930 (sv_cache/bld_930.jpg) & #929 (929_11)
  const LOGGIA_SW_ENTRIES = {
    930: [
      [30, 1.81], [34, 1.81, 3.62], [39, 1.81, 3.62], [44, 1.81, 3.62],
      [49, 1.81], [53, 1.81, 3.62], [58, 1.81, 3.62], [63, 1.81],
    ],
    929: [
      [1, 8.68], [4, 1.86], [8, 1.75],
      [11, 1.68], [11, 16.08], [11, 30.48], [11, 44.88],
    ],
  };
  if (LOGGIA_SW_ENTRIES[b.i]) {
    for (const [ei, u, span] of LOGGIA_SW_ENTRIES[b.i]) {
      const e = edges[ei];
      const effLen = span ?? e?.len ?? 0;
      if (!e || e.party || effLen < 2.5) continue;
      const [x0, z0] = pts[ei];
      const uc = Math.max(1.2, Math.min(effLen - 1.2, u));
      const wx = x0 + e.tx * uc;
      const wz = z0 + e.tz * uc;
      if (placedXZ.some(([px, pz]) => Math.hypot(wx - px, wz - pz) < 3.0)) continue;
      placedXZ.push([wx, wz]);
      renderLoggiaEntry90(builder, dem, x0, z0, e.tx, e.tz, -e.tz, e.tx, uc);
    }
  }

  // Render all added 3D portal assemblies
  for (const r of toRender) {
    renderPortalAssembly(builder, dem, r.x0, r.z0, r.tx, r.tz, r.nx, r.nz, r.u);
  }
}

// Upgrade verified existing apartment-block fallback doors (e.g. Rožňavská / Šibeničný vrch
// #2587/#3323..3335, Školská #2597..2629, Malohontská #2229..2233, Dúžavská, Rimava)
// that previously rendered as bare flat dark rectangles without steps, canopy or walkway.
// Never invents new door positions — strictly upgrades already-placed verified doors.
export function renderBlockThreshold90(builder, dem, wx, yBase, wz, nx, nz, tx, tz, doorW, free, hasCanopy) {
  const halfW = Math.max(0.72, doorW * 0.5 + 0.24);
  const g0 = dem.heightAt(wx + nx * 0.25, wz + nz * 0.25);
  const g1 = dem.heightAt(wx + nx * 1.15, wz + nz * 1.15);
  const yStep = Math.max(yBase, g0 + 0.08);
  const at = (u, y, d) => [wx + tx * u + nx * d, y, wz + tz * u + nz * d];

  // Concrete landing + descending tread + dark steel side rail
  addLocalBox(builder, at, tx, tz, nx, nz, -halfW, halfW, g1 - 0.35, yStep + 0.02, -0.02, 0.86, STEP_CONCRETE);
  addLocalBox(builder, at, tx, tz, nx, nz, -halfW, halfW, g1 - 0.35, Math.min(yStep - 0.08, g1 + 0.14), 0.86, 1.24, STEP_CONCRETE);
  for (const s of [-1, 1]) {
    const ru = s * (halfW - 0.06);
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.022, ru + 0.022, yStep, yStep + 0.84, 0.14, 0.20, RAIL_METAL);
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.022, ru + 0.022, g1, yStep + 0.72, 1.12, 1.18, RAIL_METAL);
    addLocalBox(builder, at, tx, tz, nx, nz, ru - 0.022, ru + 0.022, yStep + 0.78, yStep + 0.83, 0.14, 1.18, RAIL_METAL);
  }
  // Intercom panel beside door
  addLocalBox(builder, at, tx, tz, nx, nz, halfW - 0.20, halfW - 0.05, yBase + 1.05, yBase + 1.34, 0.02, 0.075, INTERCOM_PANEL);

  // Projecting concrete entrance canopy (only if not already drawn by custom/standard canopy)
  if (!hasCanopy && free > 2.38) {
    const cw = Math.max(0.92, halfW + 0.16);
    const cy = yBase + 2.24;
    addLocalBox(builder, at, tx, tz, nx, nz, -cw, cw, cy, cy + 0.18, -0.02, 1.18, CANOPY_CONCRETE);
    addLocalBox(builder, at, tx, tz, nx, nz, -cw - 0.02, cw + 0.02, cy + 0.12, cy + 0.20, 1.14, 1.21, DOOR_FRAME);
    builder.addQuad(
      'plasterClean',
      at(-cw, cy - 0.005, 0.02), at(cw, cy - 0.005, 0.02),
      at(cw, cy - 0.005, 1.15), at(-cw, cy - 0.005, 1.15),
      [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], CANOPY_UNDERSIDE
    );
  }

  // Terrain-following concrete approach walkway (chodníček) 1.24..3.24 m out
  const wHalf = Math.min(0.96, halfW);
  for (let s = 0; s < 2; s++) {
    const d0 = 1.24 + s * 1.0;
    const d1 = d0 + 1.0;
    const p00 = [wx - tx * wHalf + nx * d0, dem.heightAt(wx - tx * wHalf + nx * d0, wz - tz * wHalf + nz * d0) + 0.045, wz - tz * wHalf + nz * d0];
    const p10 = [wx + tx * wHalf + nx * d0, dem.heightAt(wx + tx * wHalf + nx * d0, wz + tz * wHalf + nz * d0) + 0.045, wz + tz * wHalf + nz * d0];
    const p11 = [wx + tx * wHalf + nx * d1, dem.heightAt(wx + tx * wHalf + nx * d1, wz + tz * wHalf + nz * d1) + 0.045, wz + tz * wHalf + nz * d1];
    const p01 = [wx - tx * wHalf + nx * d1, dem.heightAt(wx - tx * wHalf + nx * d1, wz - tz * wHalf + nz * d1) + 0.045, wz - tz * wHalf + nz * d1];
    builder.addQuad('plasterClean', p00, p10, p11, p01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], WALK_PAVER);
  }
}
