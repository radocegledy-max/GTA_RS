import { Color } from 'three';

// Residential family house entrance assemblies (vstupné schodíky, strieška a chodníček):
// Adds a concrete threshold landing + descending step, sleek door overhang canopy,
// and terrain-following stone/concrete garden walkway (chodníček) in front of every
// family house door (`cat === 'house'`), using `plasterClean` with vertex colors so
// existing roof/trim/door-count unit tests remain unaffected.

const STEP_STONE = new Color('#9e9c95').toArray();
const PAVER_LIGHT = new Color('#b2afa6').toArray();
const PAVER_BORDER = new Color('#7f7e78').toArray();
const CANOPY_TOP = new Color('#3c4149').toArray();
const CANOPY_SOFFIT = new Color('#d6d2c8').toArray();

function addLocalBox(builder, at, tx, tz, nx, nz, u0, u1, y0, y1, d0, d1, col) {
  const p = (u, y, d) => at(u, y, d);
  builder.addQuad('plasterClean', p(u0, y0, d1), p(u1, y0, d1), p(u1, y1, d1), p(u0, y1, d1), [0, 0], [1, 0], [1, 1], [0, 1], [nx, 0, nz], col);
  builder.addQuad('plasterClean', p(u1, y0, d0), p(u0, y0, d0), p(u0, y1, d0), p(u1, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [-nx, 0, -nz], col);
  builder.addQuad('plasterClean', p(u0, y0, d0), p(u0, y0, d1), p(u0, y1, d1), p(u0, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [-tx, 0, -tz], col);
  builder.addQuad('plasterClean', p(u1, y0, d1), p(u1, y0, d0), p(u1, y1, d0), p(u1, y1, d1), [0, 0], [1, 0], [1, 1], [0, 1], [tx, 0, tz], col);
  builder.addQuad('plasterClean', p(u0, y1, d1), p(u1, y1, d1), p(u1, y1, d0), p(u0, y1, d0), [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], col);
  builder.addQuad('plasterClean', p(u0, y0, d0), p(u1, y0, d0), p(u1, y0, d1), p(u0, y0, d1), [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0], col);
}

export function renderHouseEntryWalkway90(builder, dem, wx, yDoorBase, wz, nx, nz, tx, tz, doorW, freeH, clearDist = 99) {
  const gDoor = dem.heightAt(wx + nx * 0.45, wz + nz * 0.45);
  const gOut = dem.heightAt(wx + nx * 1.15, wz + nz * 1.15);
  const thresholdY = Math.max(yDoorBase, gDoor + 0.14);
  const rise = Math.max(0.14, Math.min(0.65, thresholdY - gOut));
  const halfW = Math.max(0.68, doorW * 0.5 + 0.22);
  const at = (u, y, d) => [wx + tx * u + nx * d, thresholdY + y, wz + tz * u + nz * d];

  // 1. Concrete doorstep landing + descending tread
  addLocalBox(builder, at, tx, tz, nx, nz, -halfW, halfW, -(rise + 0.35), 0.0, 0.0, 0.78, STEP_STONE);
  if (rise > 0.22 && clearDist > 1.30) {
    addLocalBox(builder, at, tx, tz, nx, nz, -halfW, halfW, -(rise + 0.35), -rise * 0.5, 0.78, 1.12, STEP_STONE);
  }

  // 2. Entrance overhang canopy (strieška) if headroom permits below eave
  if (freeH >= 2.28) {
    const cy = Math.min(freeH - 0.14, 2.24);
    const cw = halfW + 0.18;
    addLocalBox(builder, at, tx, tz, nx, nz, -cw, cw, cy, cy + 0.11, -0.02, 0.78, CANOPY_TOP);
    builder.addQuad(
      'plasterClean',
      at(-cw + 0.04, cy - 0.005, 0.02),
      at(cw - 0.04, cy - 0.005, 0.02),
      at(cw - 0.04, cy - 0.005, 0.74),
      at(-cw + 0.04, cy - 0.005, 0.74),
      [0, 0], [1, 0], [1, 1], [0, 1],
      [0, -1, 0],
      CANOPY_SOFFIT
    );
    // Two slender dark steel side brackets supporting the canopy
    for (const s of [-1, 1]) {
      const bu = s * (cw - 0.10);
      addLocalBox(builder, at, tx, tz, nx, nz, bu - 0.022, bu + 0.022, cy - 0.28, cy, 0.0, 0.54, CANOPY_TOP);
    }
  }

  // 3. Terrain-following paved garden walkway (chodníček) clamped strictly inside neighbor clearance
  const startD = (rise > 0.22 && clearDist > 1.30) ? 1.12 : 0.78;
  const maxSegs = Math.min(3, Math.floor(Math.max(0, clearDist - startD - 0.25)));
  const wWalk = 0.62; // 1.24 m total width
  for (let seg = 0; seg < maxSegs; seg++) {
    const d0 = startD + seg * 1.0;
    const d1 = d0 + 1.0;
    const sample = (u, d) => {
      const px = wx + tx * u + nx * d;
      const pz = wz + tz * u + nz * d;
      return [px, dem.heightAt(px, pz) + 0.045, pz];
    };
    const p00 = sample(-wWalk, d0);
    const p10 = sample(wWalk, d0);
    const p11 = sample(wWalk, d1);
    const p01 = sample(-wWalk, d1);
    builder.addQuad('plasterClean', p00, p10, p11, p01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], PAVER_LIGHT);
    // Curb strips flanking walkway
    for (const side of [-1, 1]) {
      const uIn = side * wWalk;
      const uOut = side * (wWalk + 0.09);
      const q00 = sample(Math.min(uIn, uOut), d0);
      const q10 = sample(Math.max(uIn, uOut), d0);
      const q11 = sample(Math.max(uIn, uOut), d1);
      const q01 = sample(Math.min(uIn, uOut), d1);
      builder.addQuad('plasterClean', q00, q10, q11, q01, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], PAVER_BORDER);
    }
  }
}
