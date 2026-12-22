import { Color } from 'three';

// Street-side rear entrances (concrete overhang canopy + recessed dark-framed
// double entrance door + entry threshold) on J. Bodona apartment blocks:
//   #915 (J. Bodona 1649/2–10): 5 street-side staircore bays (e3+e4, e8, e14, e18, e22)
//   #918 (J. Bodona / Rybárska): 5 street-side staircore bays (e5, e9, e13, e19, e23)
//   #921 (J. Bodona 1702/12–24): 7 street-side staircore bays (e3, e7, e11, e17, e21, e27, e31)
//   #932 (J. Bodona 1721/1–5): 3 street-side entrances along e23 (50.49 m street wall)
// Verified directly in rectified scan atlas frames 915_13 and 918_12/13.

const CANOPY_CONCRETE = new Color('#b8b6b0').toArray();
const CANOPY_UNDERSIDE = new Color('#7c7d7f').toArray();
const STEP_CONCRETE = new Color('#a6a49e').toArray();
const DOOR_FRAME = new Color('#2e343c').toArray();
const DOOR_PANEL = new Color('#3b424b').toArray();
const HANDLE_METAL = new Color('#c9cdd2').toArray();

// Map of building ID -> list of { edge, u (optional; defaults to edge midpoint) }
export const BODONA_REAR_ENTRANCES = {
  915: [
    { edge: 4, u: 1.95, span: 3.89 }, // split bay e4 (2.19m) + e5 (1.70m)
    { edge: 9 },
    { edge: 15 },
    { edge: 19 },
    { edge: 23 },
  ],
  918: [
    { edge: 5 },
    { edge: 9 },
    { edge: 13 },
    { edge: 19 },
    { edge: 23 },
  ],
  921: [
    { edge: 4 },
    { edge: 8 },
    { edge: 12 },
    { edge: 18 },
    { edge: 22 },
    { edge: 28 },
    { edge: 32, u: 2.41, span: 4.81 }, // split bay e32 (2.69m) + e33 (2.12m)
  ],
  932: [
    { edge: 0, u: 11.7 },
    { edge: 0, u: 26.1 },
    { edge: 0, u: 40.4 },
  ],
};

export function isBodonaRearEntranceEdge(id, edge) {
  const list = BODONA_REAR_ENTRANCES[id];
  if (!list) return false;
  if (id === 915 && (edge === 4 || edge === 5)) return true;
  if (id === 921 && (edge === 32 || edge === 33)) return true;
  if (id === 932) return false; // e0 is the long 50.49 m wall; keep cellar vents elsewhere
  return list.some(e => e.edge === edge);
}

function addLocalBox(builder, at, tx, tz, nx, nz, u0, u1, y0, y1, d0, d1, col, mat = 'plasterClean') {
  const p = (u, y, d) => at(u, y, d);
  // Front (+n, d1)
  builder.addQuad(mat, p(u0, y0, d1), p(u1, y0, d1), p(u1, y1, d1), p(u0, y1, d1), [0, 0], [1, 0], [1, 1], [0, 1], [nx, 0, nz], col);
  // Back (-n, d0)
  builder.addQuad(mat, p(u1, y0, d0), p(u0, y0, d0), p(u0, y1, d0), p(u1, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [-nx, 0, -nz], col);
  // Left (-t, u0)
  builder.addQuad(mat, p(u0, y0, d0), p(u0, y0, d1), p(u0, y1, d1), p(u0, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [-tx, 0, -tz], col);
  // Right (+t, u1)
  builder.addQuad(mat, p(u1, y0, d1), p(u1, y0, d0), p(u1, y1, d0), p(u1, y1, d1), [0, 0], [1, 0], [1, 1], [0, 1], [tx, 0, tz], col);
  // Top (+y, y1)
  builder.addQuad(mat, p(u0, y1, d1), p(u1, y1, d1), p(u1, y1, d0), p(u0, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
  // Bottom (-y, y0)
  builder.addQuad(mat, p(u0, y0, d0), p(u1, y0, d0), p(u1, y0, d1), p(u0, y0, d1), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col);
}

export function renderBodonaRearEntries90(b, builder, dem) {
  if (!b.p?.length) return;
  const pts = b.p;
  let list = b.series?.rearEntrances;
  if (!list?.length && b.i === 932) {
    // Dynamically locate #932's ~50.5 m street wall regardless of polygon rotation
    let longIdx = -1, bestLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (L > bestLen) { bestLen = L; longIdx = i; }
    }
    if (longIdx >= 0 && bestLen > 40) {
      list = [
        { edge: longIdx, u: 10.1 },
        { edge: longIdx, u: 24.4 },
        { edge: longIdx, u: 38.8 },
      ];
    }
  }
  if (!list?.length) return;
  for (const spec of list) {
    if (spec.edge >= pts.length) continue;
    const [x0, z0] = pts[spec.edge];
    const [x1, z1] = pts[(spec.edge + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 1.5) continue;
    const tx = (x1 - x0) / len, tz = (z1 - z0) / len;
    const nx = -tz, nz = tx; // exact buildings3d.js outN formula
    const uc = spec.u ?? (len * 0.5);
    const cx = x0 + tx * uc, cz = z0 + tz * uc;
    const g = dem.heightAt(cx + nx * 0.6, cz + nz * 0.6);
    const at = (u, y, d) => [x0 + tx * (uc + u) + nx * d, g + y, z0 + tz * (uc + u) + nz * d];

    // 1. Raised concrete threshold step (2.5 m wide x 1.05 m deep x 0.22 m above grade)
    addLocalBox(builder, at, tx, tz, nx, nz, -1.25, 1.25, -0.35, 0.22, -0.02, 1.05, STEP_CONCRETE);
    addLocalBox(builder, at, tx, tz, nx, nz, -1.25, 1.25, -0.35, 0.11, 1.05, 1.38, STEP_CONCRETE);

    // 2. Dark aluminum entrance portal surround (1.96 m wide x 2.32 m tall above step)
    const yBot = 0.22, yTop = 2.52;
    addLocalBox(builder, at, tx, tz, nx, nz, -0.98, 0.98, yBot, yTop, 0.0, 0.09, DOOR_FRAME);

    // 3. Glazed double door leaf + upper transom glass (proud of wall face by 0.095 m)
    // Lower kick panel
    builder.addQuad(
      'plasterClean',
      at(-0.84, yBot + 0.04, 0.10),
      at(0.84, yBot + 0.04, 0.10),
      at(0.84, yBot + 0.72, 0.10),
      at(-0.84, yBot + 0.72, 0.10),
      [0, 0], [1, 0], [1, 1], [0, 1],
      [nx, 0, nz],
      DOOR_PANEL
    );
    // Main door glass panes (left & right leaf)
    for (const [l, r] of [[-0.82, -0.05], [0.05, 0.82]]) {
      builder.addQuad(
        'shopGlass',
        at(l, yBot + 0.76, 0.105),
        at(r, yBot + 0.76, 0.105),
        at(r, yBot + 1.94, 0.105),
        at(l, yBot + 1.94, 0.105),
        [0, 0], [1, 0], [1, 1], [0, 1],
        [nx, 0, nz]
      );
    }
    // Upper glazed transom fanlight
    builder.addQuad(
      'shopGlass',
      at(-0.84, yBot + 2.02, 0.105),
      at(0.84, yBot + 2.02, 0.105),
      at(0.84, yTop - 0.06, 0.105),
      at(-0.84, yTop - 0.06, 0.105),
      [0, 0], [1, 0], [1, 1], [0, 1],
      [nx, 0, nz]
    );
    // Stainless vertical door pull handles
    for (const hx of [-0.14, 0.14]) {
      addLocalBox(builder, at, tx, tz, nx, nz, hx - 0.02, hx + 0.02, yBot + 0.88, yBot + 1.32, 0.10, 0.16, HANDLE_METAL);
    }

    // 4. Projecting concrete entrance canopy slab (2.86 m wide x 1.38 m deep x 0.22 m thick)
    addLocalBox(builder, at, tx, tz, nx, nz, -1.43, 1.43, yTop + 0.02, yTop + 0.24, -0.04, 1.38, CANOPY_CONCRETE);
    // Dark metal drip fascia & underside soffit shadow
    addLocalBox(builder, at, tx, tz, nx, nz, -1.45, 1.45, yTop + 0.16, yTop + 0.25, 1.34, 1.41, DOOR_FRAME);
    builder.addQuad(
      'plasterClean',
      at(-1.38, yTop + 0.015, 0.0),
      at(1.38, yTop + 0.015, 0.0),
      at(1.38, yTop + 0.015, 1.34),
      at(-1.38, yTop + 0.015, 1.34),
      [0, 0], [1, 0], [1, 1], [0, 1],
      [0, -1, 0],
      CANOPY_UNDERSIDE
    );
  }
}
