/**
 * Building shells from footprints: walls, flat or gabled roofs, and a simplified collision prism.
 *
 * What is real and what is assumed (kept honest on purpose):
 *   - footprint position/shape ........ real (OpenStreetMap)
 *   - height and roof shape ............ real where the state laser scan saw the building
 *                                        (emitMeasured, 1 m roof raster); otherwise assumed from
 *                                        the footprint and type (emitBuilding)
 *   - roof imagery ..................... real (state orthophoto, mapped from above at runtime)
 *   - facade ............................ schematic window grid, NOT the real facade
 * Real facades need street-level capture (docs/CAPTURE.md).
 */
import { triangulate, subdivide } from './mesh.mjs';
import { toPath, intersection, toPolygons, offsetPolys } from './clip.mjs';

const FLAT_TYPES = new Set([
  'garage', 'garages', 'industrial', 'commercial', 'office', 'apartments', 'hangar', 'hospital', 'retail',
  'supermarket', 'warehouse', 'school', 'train_station', 'public', 'service', 'farm_auxiliary', 'roof',
]);
const NO_WINDOW_TYPES = new Set(['garage', 'garages', 'hangar', 'industrial', 'warehouse', 'farm_auxiliary', 'service', 'roof']);

// Typical plaster tones of the region. Which house has which colour is NOT known: assigned by hash.
const PLASTER = [
  [0.74, 0.70, 0.60], [0.70, 0.64, 0.52], [0.78, 0.72, 0.56], [0.66, 0.63, 0.57],
  [0.79, 0.77, 0.71], [0.74, 0.62, 0.48], [0.62, 0.60, 0.54], [0.72, 0.60, 0.50],
  [0.68, 0.71, 0.62], [0.76, 0.68, 0.62], [0.60, 0.64, 0.66], [0.80, 0.74, 0.50],
];
const ROOF_TILE = [[0.56, 0.27, 0.20], [0.52, 0.25, 0.19], [0.47, 0.25, 0.20], [0.42, 0.28, 0.24], [0.36, 0.34, 0.34]];
const ROOF_FLAT = [[0.42, 0.43, 0.45], [0.36, 0.37, 0.38], [0.48, 0.48, 0.47]];

function hash(i) {
  let x = (i + 1) * 2654435761;
  x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

export function ringArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Drop the closing duplicate and near-duplicate vertices; orient with positive (x, z) area. */
export function cleanRing(pts) {
  const ring = [];
  for (const p of pts) {
    const last = ring[ring.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.05) ring.push([p[0], p[1]]);
  }
  if (ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.05) ring.pop();
  if (ring.length < 3) return null;
  if (ringArea(ring) < 0) ring.reverse();
  return ring;
}

/** Minimum-area oriented bounding rectangle. Returns centre, long axis u, short axis v, half extents. */
export function orientedBox(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.2) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const p of ring) {
      const pu = p[0] * ux + p[1] * uz;
      const pv = -p[0] * uz + p[1] * ux;
      if (pu < minU) minU = pu;
      if (pu > maxU) maxU = pu;
      if (pv < minV) minV = pv;
      if (pv > maxV) maxV = pv;
    }
    const area = (maxU - minU) * (maxV - minV);
    if (!best || area < best.area) best = { area, ux, uz, minU, maxU, minV, maxV };
  }
  if (!best) return null;
  let { ux, uz } = best;
  let hl = (best.maxU - best.minU) / 2, hw = (best.maxV - best.minV) / 2;
  const cu = (best.minU + best.maxU) / 2, cv = (best.minV + best.maxV) / 2;
  const cx = cu * ux - cv * uz, cz = cu * uz + cv * ux;
  let vx = -uz, vz = ux;
  if (hw > hl) {
    [hl, hw] = [hw, hl];
    [ux, uz, vx, vz] = [vx, vz, -ux, -uz];
  }
  return { cx, cz, ux, uz, vx, vz, hl, hw, area: best.area };
}

/**
 * Decide the building's shape parameters.
 * @returns {{eave:number, ridge:number, box:object|null, wallColor:number[], roofColor:number[], windows:boolean, canopy:boolean}}
 */
export function classify(b, ring, index) {
  const area = ringArea(ring);
  const type = b.t || 'yes';
  const total = Math.max(2.4, b.h || 6);
  const box = orientedBox(ring);
  const fill = box ? area / box.area : 0;
  let gabled;
  if (b.r) gabled = b.r === 'gabled' || b.r === 'hipped';
  else if (type === 'church') gabled = !!box;
  else gabled = !FLAT_TYPES.has(type) && area < 420 && total < 10 && box && fill > 0.74 && box.hw <= 8.5;
  let ridge = 0;
  if (gabled && box) {
    ridge = Math.min(box.hw * (type === 'church' ? 1.0 : 0.62), type === 'church' ? 7 : 4.2, total - 2.4);
    if (ridge < 0.6) ridge = 0;
  }
  const r = hash(index);
  let wallColor = PLASTER[Math.floor(r * PLASTER.length)];
  if (type === 'garage' || type === 'garages') wallColor = [0.62, 0.60, 0.56];
  else if (type === 'industrial' || type === 'hangar' || type === 'warehouse') wallColor = [0.62, 0.64, 0.66];
  else if (type === 'apartments') wallColor = [[0.74, 0.74, 0.70], [0.70, 0.72, 0.74], [0.76, 0.72, 0.64], [0.68, 0.70, 0.66]][Math.floor(r * 4)];
  else if (type === 'church') wallColor = [0.80, 0.76, 0.64];
  const r2 = hash(index * 7 + 3);
  const roofColor = ridge > 0 ? ROOF_TILE[Math.floor(r2 * ROOF_TILE.length)] : ROOF_FLAT[Math.floor(r2 * ROOF_FLAT.length)];
  return {
    eave: total - ridge,
    ridge,
    box: ridge > 0 ? box : null,
    wallColor,
    roofColor,
    windows: !NO_WINDOW_TYPES.has(type) && total >= 3.2,
    canopy: type === 'roof',
  };
}

/** Insert the points where ring edges cross the ridge line (d = 0). */
function splitAtRidge(ring, box) {
  const d = (p) => (p[0] - box.cx) * box.vx + (p[1] - box.cz) * box.vz;
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    out.push(a);
    const da = d(a), db = d(b);
    if ((da > 0.02 && db < -0.02) || (da < -0.02 && db > 0.02)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/**
 * Emit one building.
 * @param {object} out   { wall: MeshBuilder, roof: MeshBuilder, collision: MeshBuilder|null }
 * @param {number[][]} ring  cleaned footprint
 * @param {object} cls   result of classify()
 * @param {Dem} dem
 * @param {{ox:number, oz:number, visual:boolean}} o
 */
export function emitBuilding(out, ring, cls, dem, { ox, oz, visual = true }) {
  let ground = Infinity, top = -Infinity, sum = 0;
  for (const p of ring) {
    const y = dem.heightAt(p[0], p[1]);
    if (y < ground) ground = y;
    if (y > top) top = y;
    sum += y;
  }
  const floorY = sum / ring.length;
  const eaveY = floorY + cls.eave;
  const baseY = ground - 0.4;
  const { box, ridge } = cls;
  const roofAt = box
    ? (p) => eaveY + ridge * Math.max(0, 1 - Math.abs((p[0] - box.cx) * box.vx + (p[1] - box.cz) * box.vz) / box.hw)
    : () => eaveY;

  if (cls.canopy) {
    // Open canopy (petrol station, bus shelter): a slab on the footprint, no walls, no collision.
    if (visual) roofSurface(out.roof, [{ outer: ring, holes: [] }], () => eaveY, cls.roofColor, ox, oz, true);
    return;
  }

  if (visual) {
    const wring = box ? splitAtRidge(ring, box) : ring;
    const style = cls.windows ? 1 : 0;
    const color = [cls.wallColor[0], cls.wallColor[1], cls.wallColor[2], style];
    for (let i = 0; i < wring.length; i++) {
      const a = wring[i], b = wring[(i + 1) % wring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.05) continue;
      const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
      const ta = roofAt(a), tb = roofAt(b);
      const wall = [cls.eave, len];
      const bi = out.wall.vertex(a[0] - ox, baseY, a[1] - oz, nx, 0, nz, { uv: [0, baseY - floorY], color, wall });
      const bj = out.wall.vertex(b[0] - ox, baseY, b[1] - oz, nx, 0, nz, { uv: [len, baseY - floorY], color, wall });
      const ti = out.wall.vertex(a[0] - ox, ta, a[1] - oz, nx, 0, nz, { uv: [0, ta - floorY], color, wall });
      const tj = out.wall.vertex(b[0] - ox, tb, b[1] - oz, nx, 0, nz, { uv: [len, tb - floorY], color, wall });
      out.wall.tri(bi, tj, bj);
      out.wall.tri(bi, ti, tj);
    }
    if (box) {
      // Two roof planes: clip the footprint by each side of the ridge line.
      const far = (box.hl + box.hw) * 4 + 10;
      for (const side of [1, -1]) {
        const a = [box.cx - box.ux * far, box.cz - box.uz * far];
        const b = [box.cx + box.ux * far, box.cz + box.uz * far];
        const c = [b[0] + box.vx * far * side, b[1] + box.vz * far * side];
        const d = [a[0] + box.vx * far * side, a[1] + box.vz * far * side];
        const half = toPolygons(intersection([toPath(ring)], [toPath([a, b, c, d])]), 0.02);
        roofSurface(out.roof, half, roofAt, cls.roofColor, ox, oz, false);
      }
    } else {
      roofSurface(out.roof, [{ outer: ring, holes: [] }], roofAt, cls.roofColor, ox, oz, false);
    }
  }

  if (out.collision) {
    const topY = eaveY + ridge * 0.5;
    const base = out.collision.count;
    for (const p of ring) {
      out.collision.vertex(p[0] - ox, baseY - 2, p[1] - oz, 0, 1, 0);
      out.collision.vertex(p[0] - ox, topY, p[1] - oz, 0, 1, 0);
    }
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      out.collision.tri(base + i * 2, base + j * 2 + 1, base + j * 2);
      out.collision.tri(base + i * 2, base + i * 2 + 1, base + j * 2 + 1);
    }
    const soup = triangulate({ outer: ring, holes: [] });
    for (let i = 0; i < soup.length; i += 6) {
      const v = [0, 1, 2].map((k) => out.collision.vertex(soup[i + k * 2] - ox, topY, soup[i + k * 2 + 1] - oz, 0, 1, 0));
      const cross = (soup[i + 2] - soup[i]) * (soup[i + 5] - soup[i + 1]) - (soup[i + 3] - soup[i + 1]) * (soup[i + 4] - soup[i]);
      if (cross < 0) out.collision.tri(v[0], v[1], v[2]);
      else out.collision.tri(v[0], v[2], v[1]);
    }
  }
}

function roofSurface(mb, polys, heightAt, color, ox, oz, doubleSided) {
  const col = [color[0], color[1], color[2], 1];
  for (const poly of polys) {
    const soup = triangulate(poly);
    for (let i = 0; i < soup.length; i += 6) {
      let P = [0, 1, 2].map((k) => {
        const x = soup[i + k * 2], z = soup[i + k * 2 + 1];
        return [x, heightAt([x, z]), z];
      });
      const cross = (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]);
      if (cross > 0) P = [P[0], P[2], P[1]];
      const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]];
      const e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1];
      let ny = e1[2] * e2[0] - e1[0] * e2[2];
      let nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const v = P.map((p) => mb.vertex(p[0] - ox, p[1], p[2] - oz, nx, ny, nz, { color: col }));
      mb.tri(v[0], v[1], v[2]);
      if (doubleSided) {
        const w = P.map((p) => mb.vertex(p[0] - ox, p[1] - 0.25, p[2] - oz, -nx, -ny, -nz, { color: col }));
        mb.tri(w[0], w[2], w[1]);
      }
    }
  }
}

/**
 * Emit one building whose roof was measured by laser scanning.
 * @param {object} out   { wall, roof, collision } builders; roof has uv (orthophoto mapping), wall as usual
 * @param {number[][]} ring  cleaned footprint
 * @param {object} cls   result of classify() (colours, windows)
 * @param {Dem} dem
 * @param {(x:number,z:number)=>number} roofAt  roof height above ground at a world point
 * @param {{ox:number, oz:number, visual:boolean, eave:number, top:number, uvOf:(x:number,z:number)=>number[], maxEdge?:number}} o
 */
export function emitMeasured(out, ring, cls, dem, roofAt, { ox, oz, visual = true, eave, top, uvOf, maxEdge = 2 }) {
  let ground = Infinity, sum = 0;
  for (const p of ring) {
    const y = dem.heightAt(p[0], p[1]);
    if (y < ground) ground = y;
    sum += y;
  }
  const floorY = sum / ring.length;
  const baseY = ground - 0.4;
  const surface = (x, z) => dem.heightAt(x, z) + roofAt(x, z);

  if (visual && !cls.canopy) {
    const color = [cls.wallColor[0], cls.wallColor[1], cls.wallColor[2], cls.windows ? 1 : 0];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.05) continue;
      const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
      const wall = [eave, len];
      const steps = Math.max(1, Math.ceil(len / maxEdge));
      let pb = -1, pt = -1;
      for (let s = 0; s <= steps; s++) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps, z = a[1] + ((b[1] - a[1]) * s) / steps;
        const u = (len * s) / steps;
        const topY = Math.max(baseY + 0.5, surface(x, z) - 0.03);
        const vb = out.wall.vertex(x - ox, baseY, z - oz, nx, 0, nz, { uv: [u, baseY - floorY], color, wall });
        const vt = out.wall.vertex(x - ox, topY, z - oz, nx, 0, nz, { uv: [u, topY - floorY], color, wall });
        if (s > 0) {
          out.wall.tri(pb, vt, vb);
          out.wall.tri(pb, pt, vt);
        }
        pb = vb; pt = vt;
      }
    }
  }

  if (visual) {
    // Roof = the scanned surface over the footprint, with a small overhang that also hides the wall tops.
    const polys = toPolygons(offsetPolys([toPath(ring)], cls.canopy ? 0 : 0.3), 0.02);
    for (const poly of polys) {
      const soup = subdivide(triangulate(poly), maxEdge);
      for (let i = 0; i < soup.length; i += 6) {
        const v = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          const x = soup[i + k * 2], z = soup[i + k * 2 + 1];
          const gx = surface(x + 0.5, z) - surface(x - 0.5, z);
          const gz = surface(x, z + 0.5) - surface(x, z - 0.5);
          const nl = Math.hypot(gx, 1, gz);
          v[k] = out.roof.vertex(x - ox, surface(x, z), z - oz, -gx / nl, 1 / nl, -gz / nl, { uv: uvOf(x, z) });
        }
        const cross = (soup[i + 2] - soup[i]) * (soup[i + 5] - soup[i + 1]) - (soup[i + 3] - soup[i + 1]) * (soup[i + 4] - soup[i]);
        if (cross < 0) out.roof.tri(v[0], v[1], v[2]);
        else out.roof.tri(v[0], v[2], v[1]);
      }
    }
  }

  if (out.collision && !cls.canopy) {
    const topY = floorY + top;
    const base = out.collision.count;
    for (const p of ring) {
      out.collision.vertex(p[0] - ox, baseY - 2, p[1] - oz, 0, 1, 0);
      out.collision.vertex(p[0] - ox, topY, p[1] - oz, 0, 1, 0);
    }
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      out.collision.tri(base + i * 2, base + j * 2 + 1, base + j * 2);
      out.collision.tri(base + i * 2, base + i * 2 + 1, base + j * 2 + 1);
    }
    const soup = triangulate({ outer: ring, holes: [] });
    for (let i = 0; i < soup.length; i += 6) {
      const v = [0, 1, 2].map((k) => out.collision.vertex(soup[i + k * 2] - ox, topY, soup[i + k * 2 + 1] - oz, 0, 1, 0));
      const cross = (soup[i + 2] - soup[i]) * (soup[i + 5] - soup[i + 1]) - (soup[i + 3] - soup[i + 1]) * (soup[i + 4] - soup[i]);
      if (cross < 0) out.collision.tri(v[0], v[1], v[2]);
      else out.collision.tri(v[0], v[2], v[1]);
    }
  }
}
