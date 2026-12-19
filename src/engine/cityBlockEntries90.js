import { Color } from 'three';
import { BODONA_REAR_ENTRANCES } from './bodonaRearEntries90.js';

// City-wide apartment block entrances (vchody panelákov) for Rimavská Sobota:
// 1. Preserves all verified J. Bodona rear entrances (#915, #918, #921, #932).
// 2. Adds verified entrances on under-served multi-address blocks (#5783, #929,
//    #930, #931, #602, #2225, #2192, #2193, #2482-#2487, #4527, #4529, etc.).
// 3. Projects through-staircase (priechodné vchody) onto the opposite street/
//    courtyard elevation of every slab apartment block whose opposite long wall
//    currently lacks entrances (L. Svobodu #5872/#5724/#5783/#929/#930,
//    L. Novomeského, T. Vansovej, Por. Ušiaka, Dr. V. Clementisa, Kirejevská,
//    Rybárska, Sídlisko Rimava, Malohontská, P. Dobšinského, Rožňavská, etc.).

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
  5783: 2, // L. Svobodu (2 staircores verified in 5783_2 & 5783_5)
  929: 7,  // L. Svobodu 1741/21–27
  930: 7,  // L. Svobodu 1751/29–35
  931: 4,  // L. Novomeského 1735/2–8
  927: 7,  // T. Vansovej 1750/1–7
  933: 7,  // L. Novomeského 1752/1–11
  2225: 6, // Nám. Š. M. Daxnera 1252/10–15
  602: 4,  // Športová 1539/2–8
  4529: 4, // Škultétyho 350/1–2A
  1707: 4, // Okružná 1486/114–116D
  4527: 3, // Škultétyho 1985/6–10
  2192: 3, // Nám. Š. M. Daxnera 1253/7–9
  2193: 3, // Nám. Š. M. Daxnera 1254/4–6
  2483: 3, // Družstevná 842/20–24
  2486: 3, // Družstevná 843/26–30
  2484: 3, // Družstevná 846/40–44
  2487: 3, // Družstevná 840/10–14
  945: 2,  // Sedliacka 123/14–16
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

  // Dark aluminum entrance frame & glazed double door leaf + upper transom
  addLocalBox(builder, at, tx, tz, nx, nz, -0.98, 0.98, yBot, yTop, 0.06, 0.13, DOOR_FRAME);
  builder.addQuad(
    'plasterClean',
    at(-0.85, yBot + 0.04, 0.14),
    at(0.85, yBot + 0.04, 0.14),
    at(0.85, yBot + 0.72, 0.14),
    at(-0.85, yBot + 0.72, 0.14),
    [0, 0], [1, 0], [1, 1], [0, 1],
    [nx, 0, nz],
    DOOR_PANEL
  );
  for (const [l, r] of [[-0.83, -0.045], [0.045, 0.83]]) {
    builder.addQuad(
      'shopGlass',
      at(l, yBot + 0.76, 0.145),
      at(r, yBot + 0.76, 0.145),
      at(r, yBot + 1.96, 0.145),
      at(l, yBot + 1.96, 0.145),
      [0, 0], [1, 0], [1, 1], [0, 1],
      [nx, 0, nz]
    );
  }
  builder.addQuad(
    'shopGlass',
    at(-0.85, yBot + 2.04, 0.145),
    at(0.85, yBot + 2.04, 0.145),
    at(0.85, yTop - 0.06, 0.145),
    at(-0.85, yTop - 0.06, 0.145),
    [0, 0], [1, 0], [1, 1], [0, 1],
    [nx, 0, nz]
  );
  // Vertical stainless pull handles + intercom keypad on right pier
  for (const hx of [-0.14, 0.14]) {
    addLocalBox(builder, at, tx, tz, nx, nz, hx - 0.02, hx + 0.02, yBot + 0.90, yBot + 1.34, 0.14, 0.20, HANDLE_METAL);
  }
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

// Project point (px, pz) along ray (rx, rz) onto any candidate edge on oppSide.
function projectToOppositeEdge(pts, edges, px, pz, rx, rz, oppSide) {
  let best = null;
  for (const e of edges) {
    if (e.side !== oppSide || e.party || e.len < 2.8) continue;
    const [x0, z0] = pts[e.i];
    const [x1, z1] = pts[(e.i + 1) % pts.length];
    const ex = x1 - x0, ez = z1 - z0;
    // Solve: (px, pz) + t*(rx, rz) = (x0, z0) + s*(ex, ez)
    const denom = rx * ez - rz * ex;
    if (Math.abs(denom) < 1e-5) continue;
    const dx = x0 - px, dz = z0 - pz;
    const t = (dx * ez - dz * ex) / denom;
    const s = (dx * rz - dz * rx) / denom;
    if (t < 6.0 || t > 26.0) continue; // realistic apartment block depth 6..26 m
    const u = s * e.len;
    if (u < 1.35 || u > e.len - 1.35) continue;
    if (!best || t < best.t) best = { edge: e.i, u, t };
  }
  return best;
}

function pointOnEdge(pts, edge, u) {
  const [x0, z0] = pts[edge];
  const [x1, z1] = pts[(edge + 1) % pts.length];
  const len = Math.hypot(x1 - x0, z1 - z0) || 1;
  return [x0 + ((x1 - x0) / len) * u, z0 + ((z1 - z0) / len) * u];
}

// Distribute N entrances evenly across all long exposed edges of a given side.
function distributeAlongSide(pts, edges, side, targetCount) {
  const sideEdges = edges.filter(e => e.side === side && !e.party && e.len >= 3.2);
  if (!sideEdges.length) return [];
  const totalLen = sideEdges.reduce((s, e) => s + e.len, 0);
  if (totalLen < 12) return [];
  const out = [];
  for (let k = 0; k < targetCount; k++) {
    let target = ((k + 0.5) / targetCount) * totalLen;
    for (const e of sideEdges) {
      if (target <= e.len) {
        const u = Math.max(1.4, Math.min(e.len - 1.4, target));
        if (e.len >= 2.8) out.push({ edge: e.i, u });
        break;
      }
      target -= e.len;
    }
  }
  return out;
}

export function renderCityBlockEntries90(b, info, entries, builder, dem) {
  if (!b.p?.length || !info?.edges?.length) return;
  if (b.h < 9.5) return; // only multi-storey apartment blocks
  const pts = b.p;
  const edges = info.edges;

  // Collect all already-rendered entrances in world XZ so we never double up.
  const placedXZ = [];
  for (const d of entries || []) {
    if (d.edge >= pts.length) continue;
    placedXZ.push(pointOnEdge(pts, d.edge, d.x ?? (edges[d.edge].len * 0.5)));
  }

  const toRender = [];
  const tryAdd = (edge, u, minSep = 5.2) => {
    if (edge < 0 || edge >= pts.length) return false;
    const e = edges[edge];
    if (!e || e.party || e.len < 2.4) return false;
    const uc = Math.max(1.25, Math.min(e.len - 1.25, u));
    const [wx, wz] = pointOnEdge(pts, edge, uc);
    if (placedXZ.some(([px, pz]) => Math.hypot(wx - px, wz - pz) < minSep)) return false;
    placedXZ.push([wx, wz]);
    toRender.push({ edge, u: uc });
    return true;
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
        const len = edges[spec.edge]?.len ?? 0;
        tryAdd(spec.edge, spec.u ?? len * 0.5, 2.5);
      }
    }
    for (const r of toRender) {
      const e = edges[r.edge];
      const [x0, z0] = pts[r.edge];
      renderPortalAssembly(builder, dem, x0, z0, e.tx, e.tz, -e.tz, e.tx, r.u);
    }
    return;
  }

  // Skip Rimava custom flight blocks which already draw custom full-depth access decks
  if (b.rimavaFlights) return;

  // 2. Explicit 2-section L. Svobodu green/ochre block #5783 (verified in 5783_2 & 5783_5)
  if (b.i === 5783) {
    for (const e of edges) {
      if (e.len > 30 && !e.party) {
        tryAdd(e.i, e.len * 0.285, 6.0);
        tryAdd(e.i, e.len * 0.715, 6.0);
      }
    }
  }

  // 3. Under-served multi-address apartment blocks: fill missing primary-side
  //    entrances up to TARGET_SECTIONS[b.i] before mirroring to the far side.
  const targetN = TARGET_SECTIONS[b.i];
  const primarySeeds = [...(entries || [])];
  if (targetN && primarySeeds.length < targetN) {
    // Pick the primary long side (prefer existing entries' side, or street-flagged side)
    const existingSides = primarySeeds.map(d => edges[d.edge]?.side).filter(Boolean);
    let primSide = existingSides[0];
    if (!primSide) {
      const s1 = edges.filter(e => e.side === 1 && (b.f?.[e.i] & 2)).reduce((a, e) => a + e.len, 0);
      const sm = edges.filter(e => e.side === -1 && (b.f?.[e.i] & 2)).reduce((a, e) => a + e.len, 0);
      primSide = s1 >= sm ? 1 : -1;
    }
    const planned = distributeAlongSide(pts, edges, primSide, targetN);
    for (const p of planned) {
      if (tryAdd(p.edge, p.u, 6.5)) {
        primarySeeds.push({ edge: p.edge, x: p.u });
      }
    }
  }

  // 4. Mirror every long-side entrance through the slab onto the opposite long
  //    elevation so every slab apartment block has real street + courtyard
  //    through-entrances (priechodné vchody) instead of blank cellar plinths.
  if (info.slab || b.h >= 14.0) {
    const presentSides = new Set(primarySeeds.map(d => edges[d.edge]?.side).filter(Boolean));
    if (presentSides.size === 1) {
      for (const d of primarySeeds) {
        const e = edges[d.edge];
        if (!e || !e.side) continue;
        const u = d.x ?? (e.len * 0.5);
        const [px, pz] = pointOnEdge(pts, d.edge, u);
        // Outward normal is (-e.tz, e.tx), so inward across slab is (e.tz, -e.tx)
        const hit = projectToOppositeEdge(pts, edges, px, pz, e.tz, -e.tx, -e.side);
        if (hit) {
          tryAdd(hit.edge, hit.u, 5.2);
        }
      }
    }
  }

  // Render all added 3D portal assemblies
  for (const r of toRender) {
    const e = edges[r.edge];
    const [x0, z0] = pts[r.edge];
    renderPortalAssembly(builder, dem, x0, z0, e.tx, e.tz, -e.tz, e.tx, r.u);
  }
}
