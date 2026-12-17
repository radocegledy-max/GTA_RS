/**
 * 3D LoD3 Architectural Building Compiler for GTA: Rimavská Sobota (v20).
 * Powered by Mapbox Earcut + Shapely-precompiled footprints/roofs + GPU InstancedMesh.
 *
 * Replaces blurry 256px Street View photo-wallpapers with crisp real 3D architecture:
 *  - Street-anchored stone plinths (zero floating facades on sloped terrain)
 *  - Real 3D roof cornices & inter-floor belt courses on exposed facades only (0 party-wall clashes)
 *  - Real 3D instanced windows (trim surround, sill, lintel, dark mullions, reflective glass)
 *  - Real 3D street-level glazed shopfronts, portals, wrought-iron balconies & crisp 3D shop signs
 *  - Watertight Mapbox-earcut + Shapely overhang hip & mansard roofs with true 3D slope normals
 */
import * as THREE from 'three';
import earcut from 'earcut';
import { addReveals } from './facadeRelief.js';
import { roofSurvey } from './roofSurvey.js';

// Express the ridge in the plane of each roof face. A shorter ridge must
// not stretch the last rows of shingles to the full length of the eave.
function ridgeUV(p, x0, z0, x1, z1, length, height) {
  const dx = (x1 - x0) / Math.max(length, 1e-6);
  const dz = (z1 - z0) / Math.max(length, 1e-6);
  const x = p[0] - x0, z = p[2] - z0;
  return [(x * dx + z * dz) / 3.2, Math.hypot(x * dz - z * dx, height) / 3.2];
}

function triangulateEarcut(outerRing, holeRings = []) {
  const flat = [];
  const holeIndices = [];
  for (let i = 0; i < outerRing.length; i++) {
    flat.push(outerRing[i][0], outerRing[i][1]);
  }
  for (const h of holeRings) {
    if (!h || h.length < 3) continue;
    holeIndices.push(flat.length / 2);
    for (let i = 0; i < h.length; i++) {
      flat.push(h[i][0], h[i][1]);
    }
  }
  const indices = earcut(flat, holeIndices.length ? holeIndices : undefined, 2);
  const allPts = [];
  for (let i = 0; i < flat.length; i += 2) {
    allPts.push([flat[i], flat[i + 1]]);
  }
  return { indices, allPts };
}

function makeShopSignTexture(title, sub, bgHex, fgHex) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d');

  ctx.fillStyle = bgHex || '#1e293b';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fgHex || '#f8fafc';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 498, 114);
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = fgHex || '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fs = 46;
  ctx.font = `800 ${fs}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
  while (ctx.measureText(title).width > 466 && fs > 20) {
    fs -= 2;
    ctx.font = `800 ${fs}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
  }
  ctx.fillText(title, 256, sub ? 48 : 66);

  if (sub) {
    ctx.globalAlpha = 0.88;
    let sfs = 24;
    ctx.font = `600 ${sfs}px -apple-system, BlinkMacSystemFont, sans-serif`;
    while (ctx.measureText(sub).width > 458 && sfs > 14) {
      sfs -= 2;
      ctx.font = `600 ${sfs}px -apple-system, BlinkMacSystemFont, sans-serif`;
    }
    ctx.fillText(sub, 256, 94);
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

class InstancePool {
  constructor() {
    this.transforms = [];
  }

  pushBox(cx, cy, cz, sx, sy, sz, rotY) {
    this.transforms.push(cx, cy, cz, sx, sy, sz, rotY);
  }

  buildMesh(geo, mat, castShadow = false, receiveShadow = true) {
    const count = this.transforms.length / 7;
    if (!count) return null;
    const im = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const o = i * 7;
      dummy.position.set(this.transforms[o], this.transforms[o + 1], this.transforms[o + 2]);
      dummy.rotation.set(0, this.transforms[o + 6], 0);
      dummy.scale.set(this.transforms[o + 3], this.transforms[o + 4], this.transforms[o + 5]);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    return im;
  }
}

export function buildLoD3Buildings(buildings3d, dem, mats, bldBuilder, colliderGrid, scanFacades = null) {
  const root = new THREE.Group();
  const tmpColor = new THREE.Color();

  // Instanced pools for photorealistic multi-variety 3D architecture (10 GPU draw calls city-wide!)
  const trimPool = new InstancePool();
  const framePool = new InstancePool();
  const glassHistPool = new InstancePool();
  const glassHistBPool = new InstancePool();
  const glassModPool = new InstancePool();
  const shopGlassPool = new InstancePool();
  const shopBoutiquePool = new InstancePool();
  const shopBookPool = new InstancePool();
  const shopDoorPool = new InstancePool();
  const ironPool = new InstancePool();
  const shopSignsGroup = new THREE.Group();

  const addWindow3D = (wx, wy, wz, nx, nz, tx, tz, rotY, w, h, style, variant = 0) => {
    // 1) Photorealistic UV-mapped Higgsfield window pane (alternating lace-curtain oak, sunlit-sky walnut, or modern white PVC!)
    const gx = wx + nx * 0.052;
    const gz = wz + nz * 0.052;
    if (style === 'historic' || style === 'house') {
      if ((variant & 1) === 1) glassHistBPool.pushBox(gx, wy, gz, w - 0.04, h - 0.04, 0.05, rotY);
      else glassHistPool.pushBox(gx, wy, gz, w - 0.04, h - 0.04, 0.05, rotY);
    } else {
      glassModPool.pushBox(gx, wy, gz, w - 0.04, h - 0.04, 0.05, rotY);
    }

    // 2) Subtle dark 3D recessed outer reveal frame (no opaque inner cross-bars covering photorealistic mullions/curtains!)
    const fx = wx + nx * 0.068;
    const fz = wz + nz * 0.068;
    const fw = 0.048;
    framePool.pushBox(fx - tx * (w * 0.5 - fw * 0.5), wy, fz - tz * (w * 0.5 - fw * 0.5), fw, h, 0.075, rotY);
    framePool.pushBox(fx + tx * (w * 0.5 - fw * 0.5), wy, fz + tz * (w * 0.5 - fw * 0.5), fw, h, 0.075, rotY);
    framePool.pushBox(fx, wy + h * 0.5 - fw * 0.5, fz, w, fw, 0.075, rotY);
    framePool.pushBox(fx, wy - h * 0.5 + fw * 0.5, fz, w, fw, 0.075, rotY);

    // 3) 3D White stucco architectural surround (sill + lintel/pediment + side pilasters for historic!)
    const sx = wx + nx * 0.118;
    const sz = wz + nz * 0.118;
    // Projecting window sill
    trimPool.pushBox(sx, wy - h * 0.5 - 0.045, sz, w + 0.24, 0.10, 0.19, rotY);
    if (style === 'historic') {
      // Molded side architraves & classical lintel cornice above every historic window!
      const px = wx + nx * 0.058;
      const pz = wz + nz * 0.058;
      trimPool.pushBox(px - tx * (w * 0.5 + 0.065), wy, pz - tz * (w * 0.5 + 0.065), 0.13, h + 0.12, 0.095, rotY);
      trimPool.pushBox(px + tx * (w * 0.5 + 0.065), wy, pz + tz * (w * 0.5 + 0.065), 0.13, h + 0.12, 0.095, rotY);
      trimPool.pushBox(sx, wy + h * 0.5 + 0.09, sz, w + 0.34, 0.14, 0.21, rotY);
    } else {
      // Clean modern top trim bar
      trimPool.pushBox(wx + nx * 0.072, wy + h * 0.5 + 0.05, wz + nz * 0.072, w + 0.14, 0.08, 0.12, rotY);
    }
  };

  const addShopfrontBay3D = (wx, yStreet, wz, nx, nz, tx, tz, rotY, w, h, isDoor, shopKind = 0) => {
    const baseY = isDoor ? yStreet + 0.02 : yStreet + 0.32;
    const bayH = isDoor ? h : Math.max(1.6, h - 0.30);
    const cy = baseY + bayH * 0.5;

    // Photorealistic Higgsfield glazed shopfront display (3 distinct types!) OR espresso-oak brass-handle double shop door!
    if (isDoor) {
      shopDoorPool.pushBox(wx + nx * 0.055, cy, wz + nz * 0.055, w - 0.06, bayH - 0.06, 0.06, rotY);
    } else if (shopKind === 1) {
      shopBoutiquePool.pushBox(wx + nx * 0.055, cy, wz + nz * 0.055, w - 0.06, bayH - 0.06, 0.06, rotY);
    } else if (shopKind === 2) {
      shopBookPool.pushBox(wx + nx * 0.055, cy, wz + nz * 0.055, w - 0.06, bayH - 0.06, 0.06, rotY);
    } else {
      shopGlassPool.pushBox(wx + nx * 0.055, cy, wz + nz * 0.055, w - 0.06, bayH - 0.06, 0.06, rotY);
    }

    // Crisp outer 3D storefront perimeter reveal frame
    const fx = wx + nx * 0.08;
    const fz = wz + nz * 0.08;
    const fw = 0.065;
    framePool.pushBox(fx - tx * (w * 0.5 - fw * 0.5), cy, fz - tz * (w * 0.5 - fw * 0.5), fw, bayH, 0.11, rotY);
    framePool.pushBox(fx + tx * (w * 0.5 - fw * 0.5), cy, fz + tz * (w * 0.5 - fw * 0.5), fw, bayH, 0.11, rotY);
    framePool.pushBox(fx, baseY + bayH - fw * 0.5, fz, w, fw, 0.11, rotY);
    framePool.pushBox(fx, baseY + fw * 0.5, fz, w, fw, 0.11, rotY);
    // Stone surround lintel above shopfront bay
    trimPool.pushBox(wx + nx * 0.095, baseY + bayH + 0.07, wz + nz * 0.095, w + 0.18, 0.12, 0.15, rotY);
  };

  const addBalcony3D = (bx, by, bz, nx, nz, tx, tz, rotY, bw = 3.2, depth = 0.88) => {
    const cx = bx + nx * (depth * 0.5 + 0.03);
    const cz = bz + nz * (depth * 0.5 + 0.03);
    // Stone floor slab + 2 supporting consoles (compact drop so shop signs below stay 100% clear)
    trimPool.pushBox(cx, by, cz, bw, 0.15, depth, rotY);
    trimPool.pushBox(bx + nx * (depth * 0.35) - tx * (bw * 0.36), by - 0.13, bz + nz * (depth * 0.35) - tz * (bw * 0.36), 0.16, 0.16, depth * 0.62, rotY);
    trimPool.pushBox(bx + nx * (depth * 0.35) + tx * (bw * 0.36), by - 0.13, bz + nz * (depth * 0.35) + tz * (bw * 0.36), 0.16, 0.16, depth * 0.62, rotY);

    // Wrought-iron railing (top rail + bottom rail + posts)
    const railH = 0.92;
    const frontX = bx + nx * (depth - 0.02);
    const frontZ = bz + nz * (depth - 0.02);
    ironPool.pushBox(frontX, by + railH, frontZ, bw, 0.055, 0.055, rotY);
    ironPool.pushBox(frontX, by + 0.14, frontZ, bw, 0.04, 0.04, rotY);
    // Side handrails
    ironPool.pushBox(cx - tx * (bw * 0.5 - 0.03), by + railH, cz - tz * (bw * 0.5 - 0.03), 0.05, 0.05, depth, rotY);
    ironPool.pushBox(cx + tx * (bw * 0.5 - 0.03), by + railH, cz + tz * (bw * 0.5 - 0.03), 0.05, 0.05, depth, rotY);
    // Balusters
    const nPosts = Math.max(5, Math.round(bw / 0.32));
    for (let k = 0; k <= nPosts; k++) {
      const f = (k / nPosts) - 0.5;
      ironPool.pushBox(frontX + tx * f * (bw - 0.08), by + railH * 0.5 + 0.05, frontZ + tz * f * (bw - 0.08), 0.035, railH - 0.06, 0.035, rotY);
    }
  };

  const addHorizontalBand = (matKey, x0, z0, x1, z1, nx, nz, yBot, yTopBand, depth) => {
    const ox0 = x0 + nx * depth, oz0 = z0 + nz * depth;
    const ox1 = x1 + nx * depth, oz1 = z1 + nz * depth;
    const seg = Math.hypot(x1 - x0, z1 - z0);
    // Front face
    bldBuilder.addQuad(matKey, [ox0, yBot, oz0], [ox1, yBot, oz1], [ox1, yTopBand, oz1], [ox0, yTopBand, oz0], [0, 0], [seg / 3, 0], [seg / 3, 0.25], [0, 0.25], [nx, 0, nz]);
    // Underside (soffit)
    bldBuilder.addQuad(matKey, [x0, yBot, z0], [x1, yBot, z1], [ox1, yBot, oz1], [ox0, yBot, oz0], [0, 0], [seg / 3, 0], [seg / 3, 0.2], [0, 0.2], [0, -1, 0]);
    // Top ledge
    bldBuilder.addQuad(matKey, [x0, yTopBand, z0], [ox0, yTopBand, oz0], [ox1, yTopBand, oz1], [x1, yTopBand, z1], [0, 0], [0.2, 0], [0.2, seg / 3], [0, seg / 3], [0, 1, 0]);
  };

  for (let bi = 0; bi < buildings3d.length; bi++) {
    const b = buildings3d[bi];
    const idx = b.i;
    const pts = b.p;
    if (!pts || pts.length < 3) continue;

    // 1. Open architectural canopies (Autobusová stanica, gas stations)
    if (b.c === 'canopy') {
      const yDeck = b.y0 + (b.h || 4.3);
      const deckThick = 0.42;
      let cx = 0, cz = 0;
      for (const p of pts) { cx += p[0]; cz += p[1]; }
      cx /= pts.length; cz /= pts.length;

      for (let i = 0; i < pts.length; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[(i + 1) % pts.length];
        const seg = Math.hypot(x1 - x0, z1 - z0);
        if (seg < 0.2) continue;
        const outN = [-(z1 - z0) / seg, 0, (x1 - x0) / seg];
        bldBuilder.addQuad('anthraciteMetal', [x0, yDeck - deckThick, z0], [x1, yDeck - deckThick, z1], [x1, yDeck, z1], [x0, yDeck, z0], [0, 0], [seg / 4, 0], [seg / 4, 0.2], [0, 0.2], outN);
      }
      const { indices, allPts } = triangulateEarcut(pts);
      for (let t = 0; t < indices.length; t += 3) {
        const a = allPts[indices[t]], bb = allPts[indices[t + 1]], c = allPts[indices[t + 2]];
        bldBuilder.addTri('roofFlatWhite', [a[0], yDeck, a[1]], [bb[0], yDeck, bb[1]], [c[0], yDeck, c[1]], [a[0] / 5, a[1] / 5], [bb[0] / 5, bb[1] / 5], [c[0] / 5, c[1] / 5], [0, 1, 0]);
        bldBuilder.addTri('roofSoffit', [a[0], yDeck - deckThick, a[1]], [c[0], yDeck - deckThick, c[1]], [bb[0], yDeck - deckThick, bb[1]], [0, 0], [1, 0], [1, 1], [0, -1, 0]);
      }
      const colStep = Math.max(1, Math.floor(pts.length / 6));
      for (let i = 0; i < pts.length; i += colStep) {
        const px = pts[i][0] * 0.86 + cx * 0.14;
        const pz = pts[i][1] * 0.86 + cz * 0.14;
        const py0 = dem.heightAt(px, pz) - 0.3;
        const r = 0.22;
        const cPts = [[px - r, pz - r], [px + r, pz - r], [px + r, pz + r], [px - r, pz + r]];
        for (let k = 0; k < 4; k++) {
          const [ax, az] = cPts[k], [bx, bz] = cPts[(k + 1) % 4];
          bldBuilder.addQuad('anthraciteMetal', [ax, py0, az], [bx, py0, bz], [bx, yDeck - deckThick, bz], [ax, yDeck - deckThick, az], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, 1]);
        }
      }
      continue;
    }

    // 2. Collision registration (preserve Škultétyho underpass split collider for B#4529 -> blocked = 0!)
    if (idx === 4529) {
      colliderGrid.addOrientedBox(-498.5, -216.0, 9.5, 9.0, -0.785);
      colliderGrid.addOrientedBox(-467.5, -192.0, 12.0, 11.5, -0.785);
    } else {
      colliderGrid.addPolygon(pts);
    }

    const cat = b.c;
    const isLoD3 = b.l === 1;
    let roofKey = mats[b.r] ? b.r : 'roofTerra';
    const measured = roofSurvey[idx];
    const roofRgb = measured ? measured.map(c => c / 1000) : null;
    // Keep landmarks and unsurveyed roofs on their original material.
    // The Blender exporter uses plain material keys and reads the same
    // measurements directly from rs-roof-survey.json by object ID.
    if (roofRgb && mats[roofKey]?.isMaterial) {
      const surveyKey = 'rs_' + roofKey;
      if (!mats[surveyKey]) {
        mats[surveyKey] = mats[roofKey].clone();
        mats[surveyKey].vertexColors = true;
      }
      roofKey = surveyKey;
    }
    const flags = b.f || [];
    const holes = b.ho || [];

    // Street-anchored vertical metrics (NEVER floats 1m+ above sidewalks on sloped squares!)
    const yBase = b.y0 - 2.5;
    const yStreet = b.yg + 0.14;
    const plinthH = cat === 'garage' ? 0.18 : (cat === 'historic' ? 0.42 : 0.36);
    const yPlinth = yStreet + plinthH;
    const yTop = yStreet + b.h;
    const wallH = Math.max(2.2, yTop - yPlinth);

    // Clean vertex tint RGB from Street View color
    tmpColor.set(b.x || '#eae2d2');
    const wallRgb = [tmpColor.r, tmpColor.g, tmpColor.b];

    // Decide wall material: LoD3 uses crisp pure plasterClean + real 3D instanced windows/cornices!
    // Outer non-LoD3 buildings keep clean tiled PBR textures (zero blurry 256px SV wallpapers anywhere!)
    let wallMatKey = isLoD3 ? 'plasterClean' : (mats[b.w] ? b.w : 'svHouse');
    if (cat === 'industrial') wallMatKey = 'industrialWall';
    else if (cat === 'garage') wallMatKey = 'garageWall';
    else if (cat === 'supermarket' && mats[b.w]) wallMatKey = b.w;

    const usePureLoD3Wall = isLoD3 && wallMatKey === 'plasterClean';
    const uvM = cat === 'cinziak' ? 14.0 : (cat === 'tower' ? 15.0 : (cat === 'garage' ? 4.2 : 10.5));

    // Find primary street facade edge (prefer Hlavné námestie plaza-facing front walls over longer side alleys!)
    let primaryStreetEdge = -1;
    let bestStreetScore = -1;
    for (let i = 0; i < pts.length; i++) {
      const fl = flags[i] || 0;
      if ((fl & 1) !== 0) continue; // skip party wall
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[(i + 1) % pts.length];
      const dx = x1 - x0, dz = z1 - z0;
      const seg = Math.hypot(dx, dz);
      if (seg < 3.5) continue;
      const isSt = (fl & 2) !== 0;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const nxE = -dz / seg, nzE = dx / seg;
      const toSqX = -327 - mx, toSqZ = -86 - mz;
      const dSq = Math.hypot(toSqX, toSqZ);
      const sqDot = dSq > 1e-4 ? (nxE * toSqX + nzE * toSqZ) / dSq : 0;
      const plazaBonus = (dSq < 118 && sqDot > 0.45) ? (220 + sqDot * 80 - dSq * 0.5) : 0;
      const score = plazaBonus + (isSt ? 100 : 0) + seg;
      if (score > bestStreetScore) {
        bestStreetScore = score;
        primaryStreetEdge = i;
      }
    }

    // 3. Emit Walls, Street-Anchored Plinths, 3D Cornices, 3D Windows, Shopfronts & Balconies
    let uAcc = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[(i + 1) % pts.length];
      const dx = x1 - x0, dz = z1 - z0;
      const seg = Math.hypot(dx, dz);
      if (seg < 0.02) continue;

      const nx = -dz / seg;
      const nz = dx / seg;
      const tx = dx / seg;
      const tz = dz / seg;
      const outN = [nx, 0, nz];
      const fl = flags[i] || 0;
      const isParty = (fl & 1) !== 0;
      const isStreet = (fl & 2) !== 0;
      const u0 = uAcc / uvM;
      const u1 = (uAcc + seg) / uvM;
      uAcc += seg;

      // REAL 2026 5cm/PIXEL PHOTO-PROJECTED FACADE FROM CECO'S 1.2 TB LIDAR SCAN!
      const sf = (!isParty && scanFacades && scanFacades.facades) ? scanFacades.facades[`${idx}_${i}`] : null;
      if (sf && mats[`scanAtlas_${sf[0]}`]) {
        const [atlasIdx, su0, sv0, su1, sv1] = sf;
        // Grounded stone skirt below yStreet so sloped streets never show gaps
        bldBuilder.addQuad(
          'plinthArch',
          [x0, yBase, z0], [x1, yBase, z1], [x1, yStreet, z1], [x0, yStreet, z0],
          [u0, 0], [u1, 0], [u1, 0.25], [u0, 0.25],
          outN
        );
        // Solid watertight facade mapped 1:1 to real 2026 photographed LiDAR atlas!
        bldBuilder.addQuad(
          `scanAtlas_${atlasIdx}`,
          [x0, yStreet, z0], [x1, yStreet, z1], [x1, yTop, z1], [x0, yTop, z0],
          [su0, sv0], [su1, sv0], [su1, sv1], [su0, sv1],
          outN
        );
        addReveals(bldBuilder, idx, i, x0, z0, x1, z1, yStreet, yTop);
        // Subtle 3D roof cornice cap for sharp Hollywood silhouette & sun shadow
        if (seg >= 0.8) {
          const corniceMat = (cat === 'tower' || cat === 'commercial') ? 'anthraciteMetal' : 'trimWhite';
          addHorizontalBand(corniceMat, x0, z0, x1, z1, nx, nz, yTop - 0.22, yTop + 0.04, 0.18);
        }
        continue;
      }

      // Grounded stone plinth (extends 2.5m underground so slopes NEVER show gaps!)
      bldBuilder.addQuad(
        'plinthArch',
        [x0, yBase, z0], [x1, yBase, z1], [x1, yPlinth, z1], [x0, yPlinth, z0],
        [u0, 0], [u1, 0], [u1, 0.35], [u0, 0.35],
        outN
      );

      // Main wall face
      let vTop;
      if (usePureLoD3Wall) vTop = wallH / 4.2;
      else if (cat === 'garage') vTop = 1.0;
      else if (cat === 'cinziak') vTop = Math.max(0.55, wallH / 16.5);
      else if (cat === 'tower') vTop = Math.max(1.2, wallH / 15.2);
      else if (cat === 'house') vTop = wallH < 4.7 ? 0.52 : 1.0;
      else vTop = Math.max(0.5, wallH / 9.8);

      bldBuilder.addQuad(
        wallMatKey,
        [x0, yPlinth, z0], [x1, yPlinth, z1], [x1, yTop, z1], [x0, yTop, z0],
        usePureLoD3Wall ? [0, 0] : [u0, 0],
        usePureLoD3Wall ? [seg / 4.2, 0] : [u1, 0],
        usePureLoD3Wall ? [seg / 4.2, vTop] : [u1, vTop],
        usePureLoD3Wall ? [0, vTop] : [u0, vTop],
        outN,
        (usePureLoD3Wall || wallMatKey.startsWith('sv')) ? wallRgb : null
      );

      // Skip all 3D facade ornament on interior party walls touching neighbors!
      if (isParty || !usePureLoD3Wall) continue;

      // 3D Stone plinth molding cap & 3D Roof cornice on every exposed LoD3 facade!
      if (seg >= 0.8) {
        addHorizontalBand('plinthArch', x0, z0, x1, z1, nx, nz, yPlinth - 0.08, yPlinth + 0.02, 0.07);
        const corniceMat = (cat === 'tower' || cat === 'commercial') ? 'anthraciteMetal' : 'trimWhite';
        addHorizontalBand(corniceMat, x0, z0, x1, z1, nx, nz, yTop - 0.26, yTop + 0.04, 0.22);
      }

      // 3D Inter-floor belt course separating ground floor from upper stories on historic/commercial buildings
      const groundH = (cat === 'historic' || cat === 'commercial') ? Math.min(3.75, b.h * 0.46) : 3.0;
      if ((cat === 'historic' || cat === 'commercial') && b.h >= 6.0 && seg >= 1.2) {
        addHorizontalBand('trimWhite', x0, z0, x1, z1, nx, nz, yStreet + groundH - 0.12, yStreet + groundH + 0.12, 0.14);
      }

      // Real 3D Instanced Windows, Shopfronts, Balconies & 3D Shop Signs!
      if (seg < 2.4) continue;
      const rotY = Math.atan2(nx, nz);

      if (cat === 'historic') {
        const bayW = 2.65;
        const nCols = Math.max(1, Math.min(18, Math.floor((seg - 0.9) / bayW)));
        const step = (seg - 0.9) / nCols;
        const startS = 0.45 + step * 0.5;
        const hasShopfront = isStreet || i === primaryStreetEdge;

        // Ground floor: real 3D glazed shopfronts (3 distinct interior styles!) + central oak entry portal grounded on sidewalk!
        if (hasShopfront && b.h >= 4.2) {
          const doorCol = Math.floor(nCols * 0.5);
          const sfH = Math.min(2.65, groundH - 0.72);
          const shopTitle = (b.s && b.s[0] ? String(b.s[0]) : '').toUpperCase();
          let shopKind = idx % 3;
          if (/KNÍH|KNIŽ|GALÉR|MATICA|ÚRAD/.test(shopTitle)) shopKind = 2;
          else if (/MEDTEX|STYLE|SALÓN|LEKÁREŇ|TETA|OPTIKA|ZLATN|BANKA|RE\/MAX/.test(shopTitle)) shopKind = 1;
          else if (/KAVIAREŇ|BISTRO|CUBANA|KVETY/.test(shopTitle)) shopKind = 0;
          for (let c = 0; c < nCols; c++) {
            const s = startS + c * step;
            const wx = x0 + tx * s, wz = z0 + tz * s;
            const bayWidth = Math.min(1.88, step * 0.74);
            addShopfrontBay3D(wx, yStreet, wz, nx, nz, tx, tz, rotY, bayWidth, sfH, c === doorCol, shopKind);
          }
          // Crisp 3D vector shop sign + optional 3D wrought-iron balcony on primary square facade!
          if (i === primaryStreetEdge && b.s) {
            const [title, sub, bgHex, fgHex, hasBalc] = b.s;
            const mx = (x0 + x1) * 0.5;
            const mz = (z0 + z1) * 0.5;
            const signW = Math.min(5.2, Math.max(2.8, seg * 0.52));
            const signH = Math.min(hasBalc ? 0.72 : 0.84, signW * 0.20);
            const signY = yStreet + Math.min(groundH - (hasBalc ? 0.58 : 0.48), hasBalc ? 2.96 : 3.10);
            const tex = makeShopSignTexture(title, sub, bgHex, fgHex);
            const sMat = new THREE.MeshStandardMaterial({
              map: tex,
              roughness: 0.42,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
            });
            const signMesh = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.14), sMat);
            signMesh.position.set(mx + nx * 0.16, signY, mz + nz * 0.16);
            signMesh.rotation.y = rotY;
            signMesh.castShadow = true;
            shopSignsGroup.add(signMesh);

            if (hasBalc && b.h >= 6.8 && seg >= 5.5) {
              addBalcony3D(mx, yStreet + groundH + 0.10, mz, nx, nz, tx, tz, rotY, Math.min(3.5, seg * 0.36), 0.88);
            }
          }
        } else {
          // Courtyard / side ground-floor windows
          const wy0 = yPlinth + 1.45;
          if (wy0 + 0.9 < yTop - 0.5) {
            for (let c = 0; c < nCols; c++) {
              const s = startS + c * step;
              addWindow3D(x0 + tx * s, wy0, z0 + tz * s, nx, nz, tx, tz, rotY, 1.15, 1.55, 'historic', idx + c);
            }
          }
        }

        // Upper story classical 3D windows with architraves, sills & lintels (natural building-to-building variety!)
        const upperStart = yStreet + groundH + 0.16;
        const upperSpan = (yTop - 0.42) - upperStart;
        const nUpper = Math.max(0, Math.round(upperSpan / 3.35));
        if (nUpper > 0) {
          const flStep = upperSpan / nUpper;
          for (let flIdx = 0; flIdx < nUpper; flIdx++) {
            const wy = upperStart + (flIdx + 0.52) * flStep;
            const winH = Math.min(1.92, flStep * 0.62);
            for (let c = 0; c < nCols; c++) {
              const s = startS + c * step;
              addWindow3D(x0 + tx * s, wy, z0 + tz * s, nx, nz, tx, tz, rotY, 1.18, winH, 'historic', idx + flIdx);
            }
          }
        }
      } else if (cat === 'cinziak' || cat === 'tower') {
        const bayW = 3.1;
        const nCols = Math.max(1, Math.min(18, Math.floor((seg - 1.2) / bayW)));
        const step = (seg - 1.2) / nCols;
        const startS = 0.6 + step * 0.5;
        const nFloors = Math.max(2, Math.round((yTop - yPlinth - 0.6) / 2.95));
        const flStep = (yTop - yPlinth - 0.6) / nFloors;
        for (let flIdx = 0; flIdx < nFloors; flIdx++) {
          const wy = yPlinth + 0.25 + (flIdx + 0.52) * flStep;
          for (let c = 0; c < nCols; c++) {
            const s = startS + c * step;
            const wx = x0 + tx * s, wz = z0 + tz * s;
            const isBalcCol = flIdx >= 1 && nCols >= 3 && (c % 3 === 1);
            addWindow3D(wx, wy, wz, nx, nz, tx, tz, rotY, 1.55, 1.38, 'modern');
            if (isBalcCol && isStreet) {
              addBalcony3D(wx, wy - 0.92, wz, nx, nz, tx, tz, rotY, Math.min(2.35, step * 0.78), 0.72);
            }
          }
        }
      } else if (cat === 'commercial') {
        const bayW = 3.0;
        const nCols = Math.max(1, Math.min(16, Math.floor((seg - 1.0) / bayW)));
        const step = (seg - 1.0) / nCols;
        const startS = 0.5 + step * 0.5;
        const doorCol = Math.floor(nCols * 0.5);
        for (let c = 0; c < nCols; c++) {
          const s = startS + c * step;
          addShopfrontBay3D(x0 + tx * s, yStreet, z0 + tz * s, nx, nz, tx, tz, rotY, Math.min(2.15, step * 0.76), Math.min(2.7, groundH - 0.6), c === doorCol);
        }
        const upperStart = yStreet + groundH + 0.2;
        const upperSpan = (yTop - 0.45) - upperStart;
        const nUpper = Math.max(0, Math.round(upperSpan / 3.2));
        if (nUpper > 0) {
          const flStep = upperSpan / nUpper;
          for (let flIdx = 0; flIdx < nUpper; flIdx++) {
            const wy = upperStart + (flIdx + 0.5) * flStep;
            for (let c = 0; c < nCols; c++) {
              const s = startS + c * step;
              addWindow3D(x0 + tx * s, wy, z0 + tz * s, nx, nz, tx, tz, rotY, 1.75, 1.45, 'modern');
            }
          }
        }
      } else if (cat === 'house') {
        const bayW = 3.1;
        const nCols = Math.max(1, Math.min(8, Math.floor((seg - 1.2) / bayW)));
        const step = (seg - 1.2) / nCols;
        const startS = 0.6 + step * 0.5;
        const nFloors = b.h >= 5.8 ? 2 : 1;
        const flStep = (yTop - yPlinth - 0.45) / nFloors;
        for (let flIdx = 0; flIdx < nFloors; flIdx++) {
          const wy = yPlinth + 0.18 + (flIdx + 0.52) * flStep;
          for (let c = 0; c < nCols; c++) {
            const s = startS + c * step;
            if (flIdx === 0 && isStreet && c === 0 && nCols >= 2) {
              addShopfrontBay3D(x0 + tx * s, yStreet, z0 + tz * s, nx, nz, tx, tz, rotY, 1.05, 2.15, true);
            } else {
              addWindow3D(x0 + tx * s, wy, z0 + tz * s, nx, nz, tx, tz, rotY, 1.28, 1.24, 'modern');
            }
          }
        }
      }
    }

    // 4. Watertight Shapely + Mapbox Earcut 3D Roofs with Real Overhangs & True Slope Normals!
    const rf = b.rf || { m: 'flat' };
    const eavePts = rf.e || pts;

    // Emit clean roof soffit (underside closing eave overhang gap when looking up from street!)
    if (rf.e && rf.e.length === pts.length) {
      for (let i = 0; i < pts.length; i++) {
        const j = (i + 1) % pts.length;
        const d0 = Math.hypot(eavePts[i][0] - pts[i][0], eavePts[i][1] - pts[i][1]);
        const d1 = Math.hypot(eavePts[j][0] - pts[j][0], eavePts[j][1] - pts[j][1]);
        if (d0 > 0.04 || d1 > 0.04) {
          bldBuilder.addQuad(
            'roofSoffit',
            [pts[i][0], yTop, pts[i][1]], [pts[j][0], yTop, pts[j][1]],
            [eavePts[j][0], yTop, eavePts[j][1]], [eavePts[i][0], yTop, eavePts[i][1]],
            [0, 0], [1, 0], [1, 1], [0, 1],
            [0, -1, 0]
          );
        }
      }
    }

    if (rf.m === 'hip') {
      let bestLen = 0, ux = 1, uz = 0;
      for (let i = 0; i < eavePts.length; i++) {
        const [x0, z0] = eavePts[i];
        const [x1, z1] = eavePts[(i + 1) % eavePts.length];
        const l = Math.hypot(x1 - x0, z1 - z0);
        if (l > bestLen) { bestLen = l; ux = (x1 - x0) / l; uz = (z1 - z0) / l; }
      }
      const vx = -uz, vz = ux;
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      let cx = 0, cz = 0;
      for (const [px, pz] of eavePts) {
        cx += px; cz += pz;
        const u = px * ux + pz * uz;
        const v = px * vx + pz * vz;
        if (u < minU) minU = u; if (u > maxU) maxU = u;
        if (v < minV) minV = v; if (v > maxV) maxV = v;
      }
      cx /= eavePts.length; cz /= eavePts.length;
      const spanU = maxU - minU;
      const spanV = maxV - minV;
      const midV = 0.5 * (minV + maxV);
      const ridgeH = Math.min(3.2, Math.max(1.45, Math.min(spanU, spanV) * 0.24));

      if (spanU > spanV * 1.24) {
        const inset = Math.min(spanV * 0.45, spanU * 0.32);
        const uA = minU + inset;
        const uB = maxU - inset;
        const rA = [uA * ux + midV * vx, yTop + ridgeH, uA * uz + midV * vz];
        const rB = [uB * ux + midV * vx, yTop + ridgeH, uB * uz + midV * vz];
        const dU = Math.max(0.1, uB - uA);
        for (let i = 0; i < eavePts.length; i++) {
          const [x0, z0] = eavePts[i];
          const [x1, z1] = eavePts[(i + 1) % eavePts.length];
          const seg = Math.hypot(x1 - x0, z1 - z0);
          const t0 = Math.max(0, Math.min(1, ((x0 * ux + z0 * uz) - uA) / dU));
          const t1 = Math.max(0, Math.min(1, ((x1 * ux + z1 * uz) - uA) / dU));
          const pR0 = [rA[0] + (rB[0] - rA[0]) * t0, yTop + ridgeH, rA[2] + (rB[2] - rA[2]) * t0];
          const pR1 = [rA[0] + (rB[0] - rA[0]) * t1, yTop + ridgeH, rA[2] + (rB[2] - rA[2]) * t1];
          const rDist = Math.hypot(pR1[0] - pR0[0], pR1[2] - pR0[2]);
          if (rDist < 0.25) {
            bldBuilder.addTri(roofKey, [x0, yTop, z0], [x1, yTop, z1], pR0, [0, 0], [seg / 3.2, 0], ridgeUV(pR0, x0, z0, x1, z1, seg, ridgeH), [0, 1, 0], roofRgb, true);
          } else {
            bldBuilder.addQuad(roofKey, [x0, yTop, z0], [x1, yTop, z1], pR1, pR0, [0, 0], [seg / 3.2, 0], ridgeUV(pR1, x0, z0, x1, z1, seg, ridgeH), ridgeUV(pR0, x0, z0, x1, z1, seg, ridgeH), [0, 1, 0], roofRgb, true);
          }
        }
      } else {
        const peak = [cx, yTop + ridgeH, cz];
        for (let i = 0; i < eavePts.length; i++) {
          const [x0, z0] = eavePts[i];
          const [x1, z1] = eavePts[(i + 1) % eavePts.length];
          const seg = Math.hypot(x1 - x0, z1 - z0);
          bldBuilder.addTri(roofKey, [x0, yTop, z0], [x1, yTop, z1], peak, [0, 0], [seg / 3.2, 0], ridgeUV(peak, x0, z0, x1, z1, seg, ridgeH), [0, 1, 0], roofRgb, true);
        }
      }
    } else if (rf.m === 'mansard' && rf.k && rf.k.length) {
      // Watertight Shapely-buffer + Mapbox-earcut ring-with-holes sloped mansard!
      // Outer ring vertices sit at yTop; every inner Shapely deck ring vertex is lifted to yTop + mH!
      const mH = Math.min(2.4, Math.max(1.05, (rf.d || 1.2) * 1.18));
      const deckExteriors = rf.k.map((dk) => dk[0]);

      // 1) Sloped skirt: earcut(eavePts, deckExteriors) guarantees 0 holes & 0 self-intersections!
      const skirt = triangulateEarcut(eavePts, deckExteriors);
      const outerCount = eavePts.length;
      for (let t = 0; t < skirt.indices.length; t += 3) {
        const i0 = skirt.indices[t], i1 = skirt.indices[t + 1], i2 = skirt.indices[t + 2];
        const a = skirt.allPts[i0], bb = skirt.allPts[i1], c = skirt.allPts[i2];
        const ya = i0 < outerCount ? yTop : yTop + mH;
        const yb = i1 < outerCount ? yTop : yTop + mH;
        const yc = i2 < outerCount ? yTop : yTop + mH;
        bldBuilder.addTri(
          roofKey,
          [a[0], ya, a[1]], [bb[0], yb, bb[1]], [c[0], yc, c[1]],
          [a[0] / 3.4, a[1] / 3.4], [bb[0] / 3.4, bb[1] / 3.4], [c[0] / 3.4, c[1] / 3.4],
          [0, 1, 0], roofRgb, true
        );
      }

      // 2) Upper roof deck(s) at yTop + mH
      for (const [dExt, dHoles] of rf.k) {
        const cap = triangulateEarcut(dExt, dHoles || []);
        for (let t = 0; t < cap.indices.length; t += 3) {
          const a = cap.allPts[cap.indices[t]], bb = cap.allPts[cap.indices[t + 1]], c = cap.allPts[cap.indices[t + 2]];
          bldBuilder.addTri(
            roofKey,
            [a[0], yTop + mH, a[1]], [bb[0], yTop + mH, bb[1]], [c[0], yTop + mH, c[1]],
            [a[0] / 3.6, a[1] / 3.6], [bb[0] / 3.6, bb[1] / 3.6], [c[0] / 3.6, c[1] / 3.6],
            [0, 1, 0], roofRgb
          );
        }
      }
    } else {
      // Flat roof with crisp parapet rim + Mapbox earcut watertight cap
      if (cat !== 'garage') {
        const yParapet = yTop + 0.42;
        const rimMat = (cat === 'tower' || cat === 'commercial' || cat === 'supermarket') ? 'anthraciteMetal' : 'trimWhite';
        for (let i = 0; i < pts.length; i++) {
          const [x0, z0] = pts[i];
          const [x1, z1] = pts[(i + 1) % pts.length];
          const seg = Math.hypot(x1 - x0, z1 - z0);
          if (seg < 0.02) continue;
          const outN = [-(z1 - z0) / seg, 0, (x1 - x0) / seg];
          bldBuilder.addQuad(rimMat, [x0, yTop, z0], [x1, yTop, z1], [x1, yParapet, z1], [x0, yParapet, z0], [0, 0], [seg / 4, 0], [seg / 4, 0.2], [0, 0.2], outN);
        }
      }
      const cap = triangulateEarcut(pts, holes);
      for (let t = 0; t < cap.indices.length; t += 3) {
        const a = cap.allPts[cap.indices[t]], bb = cap.allPts[cap.indices[t + 1]], c = cap.allPts[cap.indices[t + 2]];
        bldBuilder.addTri(roofKey, [a[0], yTop + 0.08, a[1]], [bb[0], yTop + 0.08, bb[1]], [c[0], yTop + 0.08, c[1]], [a[0] / 5, a[1] / 5], [bb[0] / 5, bb[1] / 5], [c[0] / 5, c[1] / 5], [0, 1, 0], roofRgb);
      }
    }

    // 5. Paved perimeter aprons around paneláky, supermarkets & industrial halls
    const wantsApron = ((cat === 'tower' || cat === 'cinziak') && b.h >= 10.5)
      || cat === 'commercial' || cat === 'supermarket' || cat === 'industrial';
    if (wantsApron) {
      const apronW = (cat === 'commercial' || cat === 'supermarket' || cat === 'industrial') ? 4.2 : 2.4;
      const apronMat = (cat === 'industrial' || cat === 'supermarket') ? 'parkingLot' : 'sidewalk';
      for (let i = 0; i < pts.length; i++) {
        const fl = flags[i] || 0;
        if ((fl & 1) !== 0) continue;
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[(i + 1) % pts.length];
        const seg = Math.hypot(x1 - x0, z1 - z0);
        if (seg < 0.8) continue;
        const nx = -(z1 - z0) / seg;
        const nz = (x1 - x0) / seg;
        const ox0 = x0 + nx * apronW, oz0 = z0 + nz * apronW;
        const ox1 = x1 + nx * apronW, oz1 = z1 + nz * apronW;
        const ya0 = dem.heightAt(x0, z0) + 0.125;
        const ya1 = dem.heightAt(x1, z1) + 0.125;
        const yo0 = dem.heightAt(ox0, oz0) + 0.112;
        const yo1 = dem.heightAt(ox1, oz1) + 0.112;
        bldBuilder.addQuad(
          apronMat,
          [x0, ya0, z0], [x1, ya1, z1], [ox1, yo1, oz1], [ox0, yo0, oz0],
          [0, 0], [seg / 5, 0], [seg / 5, apronW / 5], [0, apronW / 5],
          [0, 1, 0]
        );
      }
    }
  }

  // Build batched GPU InstancedMeshes (10 draw calls total for all 3D photorealistic windows, shopfronts, doors, trims & balconies!)
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const trimMesh = trimPool.buildMesh(unitBox, mats.trimWhite, false, true);
  const frameMesh = framePool.buildMesh(unitBox, mats.winFrameDark, false, true);
  const glassHistMesh = glassHistPool.buildMesh(unitBox, mats.winGlassArch, false, false);
  const glassHistBMesh = glassHistBPool.buildMesh(unitBox, mats.winGlassArchB, false, false);
  const glassModMesh = glassModPool.buildMesh(unitBox, mats.winGlassModern, false, false);
  const shopGlassMesh = shopGlassPool.buildMesh(unitBox, mats.shopGlassWarm, false, false);
  const shopBoutiqueMesh = shopBoutiquePool.buildMesh(unitBox, mats.shopGlassBoutique, false, false);
  const shopBookMesh = shopBookPool.buildMesh(unitBox, mats.shopGlassBookshop, false, false);
  const shopDoorMesh = shopDoorPool.buildMesh(unitBox, mats.shopDoorArch, false, false);
  const ironMesh = ironPool.buildMesh(unitBox, mats.balconyIron, false, true);

  if (trimMesh) root.add(trimMesh);
  if (frameMesh) root.add(frameMesh);
  if (glassHistMesh) root.add(glassHistMesh);
  if (glassHistBMesh) root.add(glassHistBMesh);
  if (glassModMesh) root.add(glassModMesh);
  if (shopGlassMesh) root.add(shopGlassMesh);
  if (shopBoutiqueMesh) root.add(shopBoutiqueMesh);
  if (shopBookMesh) root.add(shopBookMesh);
  if (shopDoorMesh) root.add(shopDoorMesh);
  if (ironMesh) root.add(ironMesh);
  root.add(shopSignsGroup);

  return root;
}
