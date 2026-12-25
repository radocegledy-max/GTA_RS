import {scannedHeight} from './aerialTrees.js';
import * as THREE from 'three';
import { BucketBuilder } from './city.js';

const CURB_COL = new THREE.Color('#9ea29e').toArray();
const SOIL_COL = new THREE.Color('#473b2d').toArray();
const HEDGE_BRIGHT = new THREE.Color('#c8ddba').toArray();
const HEDGE_SIDE = new THREE.Color('#a4c094').toArray();

function makeHedgeMaterial() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#2c4c22';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 9187;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const greens = ['#23401a', '#325826', '#426d30', '#517e39', '#618e44', '#2c4f21', '#1c3515', '#719b4d'];
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const rx = 2.5 + rnd() * 6.5;
    const ry = 2.0 + rnd() * 4.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.92,
    metalness: 0.0,
    vertexColors: true,
  });
}

/**
 * Renders 100% measured real city-wide greenery from /data/rs-greenery90.json:
 *  1) Malohontská dual-carriageway central curbed median island + continuous trimmed living hedge (živý plot)
 *  2) Real SRF1 & orthophoto-verified trees (deciduous + multi-tier conifers) strictly outside roads/buildings/water
 *  3) Real SRF1-measured shrubs & ornamental bushes across parks, courtyards & street verges
 */
export function buildCityGreenery90(data, dem, mats) {
  const group = new THREE.Group();
  group.name = 'CityGreenery90';
  if (!data) return group;

  if (!mats.medianHedge90) mats.medianHedge90 = mats.privetHedge || makeHedgeMaterial();

  const medianHedges = data.medianHedges || [];
  const trees = data.trees || [];
  const shrubs = data.shrubs || [];

  // 1) Malohontská & City Street Central Median Islands + Trimmed Living Hedges (živé ploty) — smoothly sloped g0 -> g1!
  const sprigPts = [];
  if (medianHedges.length) {
    const bld = new BucketBuilder();
    const addPrism = (matKey, x0, z0, x1, z1, y0A, y1A, y0B, y1B, hwBot, hwTop, tintTop, tintSide, uScale = 1.6) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.1) return;
      const nx = -dz / len, nz = dx / len;
      const p = (x, z, w, y) => [x + nx * w, y, z + nz * w];
      const u = len / uScale, v = Math.max(0.25, ((y1A - y0A) + (y1B - y0B)) * 0.5 / uScale);
      bld.addQuad(matKey, p(x0, z0, hwBot, y0A), p(x1, z1, hwBot, y0B), p(x1, z1, hwTop, y1B), p(x0, z0, hwTop, y1A), [0, 0], [u, 0], [u, v], [0, v], [nx, 0.15, nz], tintSide);
      bld.addQuad(matKey, p(x1, z1, -hwBot, y0B), p(x0, z0, -hwBot, y0A), p(x0, z0, -hwTop, y1A), p(x1, z1, -hwTop, y1B), [0, 0], [u, 0], [u, v], [0, v], [-nx, 0.15, -nz], tintSide);
      bld.addQuad(matKey, p(x0, z0, hwTop, y1A), p(x1, z1, hwTop, y1B), p(x1, z1, -hwTop, y1B), p(x0, z0, -hwTop, y1A), [0, 0], [u, 0], [u, hwTop * 2 / uScale], [0, hwTop * 2 / uScale], [0, 1, 0], tintTop);
    };

    const addCap = (matKey, x, z, tx, tz, y0, y1, hwBot, hwTop, tintSide) => {
      const nx = -tz, nz = tx;
      const p = (w, y) => [x + nx * w, y, z + nz * w];
      bld.addQuad(matKey, p(-hwBot, y0), p(hwBot, y0), p(hwTop, y1), p(-hwTop, y1), [0, 0], [1, 0], [1, 1], [0, 1], [tx, 0, tz], tintSide);
    };

    for (const run of medianHedges) {
      if (run.length < 2) continue;
      for (let i = 0; i < run.length - 1; i++) {
        const [x0, z0, hh0] = run[i], [x1, z1, hh1] = run[i + 1];
        const hedgeH = (hh0 || hh1 || 1.24);
        const g0 = dem.heightAt(x0, z0), g1 = dem.heightAt(x1, z1);
        const c0A = g0 - 0.13, c1A = g0 + 0.28, c0B = g1 - 0.13, c1B = g1 + 0.28;
        const h0A = c1A - 0.04, h1A = c1A + hedgeH, h0B = c1B - 0.04, h1B = c1B + hedgeH;

        // Raised concrete median curb bed + soil base
        addPrism('plasterClean', x0, z0, x1, z1, c0A, c1A, c0B, c1B, 0.86, 0.80, SOIL_COL, CURB_COL, 2.2);
        // Lush tapered 3D trimmed living hedge (Higgsfield PBR privet foliage)
        addPrism('medianHedge90', x0, z0, x1, z1, h0A, h1A - 0.14, h0B, h1B - 0.14, 0.56, 0.50, HEDGE_BRIGHT, HEDGE_SIDE, 1.3);
        addPrism('medianHedge90', x0, z0, x1, z1, h1A - 0.14, h1A, h1B - 0.14, h1B, 0.50, 0.34, HEDGE_BRIGHT, HEDGE_BRIGHT, 1.3);

        // Close end caps at start and end of each hedge island
        const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
        if (i === 0) {
          addCap('plasterClean', x0, z0, -dx / L, -dz / L, c0A, c1A, 0.86, 0.80, CURB_COL);
          addCap('medianHedge90', x0, z0, -dx / L, -dz / L, h0A, h1A - 0.14, 0.56, 0.50, HEDGE_SIDE);
        }
        if (i === run.length - 2) {
          addCap('plasterClean', x1, z1, dx / L, dz / L, c0B, c1B, 0.86, 0.80, CURB_COL);
          addCap('medianHedge90', x1, z1, dx / L, dz / L, h0B, h1B - 0.14, 0.56, 0.50, HEDGE_SIDE);
        }

        // Collect organic foliage sprig points along the top of the hedge so it breaks up hard geometric edges
        const sprig = Math.min(1, hedgeH / 1.24); // v53: low measured hedges get proportionally small sprigs
        sprigPts.push([0.5 * (x0 + x1), 0.5 * (h1A + h1B) - 0.25 * sprig, 0.5 * (z0 + z1), Math.atan2(dx, dz), sprig]);
      }
    }
    group.add(bld.buildMeshes(mats, false, true));
  }

  // Deterministic RNG
  let seed = 88421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 2) Real SRF1-Measured Trees (deciduous + multi-whorl spruce conifers on dedicated coniferLeafCard PBR!)
  const cardGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const decidPalette = [0xdde9c0, 0xcadcb8, 0xeae5be, 0xc7d6b4, 0xd4e2be];
  const coniferPalette = [0xc2d8bc, 0xb2cbb0, 0xcde0c5, 0xa8c4a6];

  if (trees.length) {
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.27, 1.0, 6);
    trunkGeo.translate(0, 0.5, 0);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeBark, trees.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const CARDS_DECID = 8;
    const CARDS_CONIF = 8;
    let totalDecid = 0, totalConif = 0;
    for (let i = 0; i < trees.length; i++) {
      if (trees[i][3]) totalConif += CARDS_CONIF;
      else totalDecid += CARDS_DECID;
    }

    const decidLeafInst = totalDecid ? new THREE.InstancedMesh(cardGeo, mats.treeLeafCard, totalDecid) : null;
    if (decidLeafInst) { decidLeafInst.castShadow = true; decidLeafInst.receiveShadow = true; }
    const coniferMat = mats.coniferLeafCard || mats.treeLeafCard;
    const coniferLeafInst = totalConif ? new THREE.InstancedMesh(cardGeo, coniferMat, totalConif) : null;
    if (coniferLeafInst) { coniferLeafInst.castShadow = true; coniferLeafInst.receiveShadow = true; }

    let dIdx = 0, cfIdx = 0;
    for (let i = 0; i < trees.length; i++) {
      // v53: a fifth value marks a tree re-measured on the airborne lidar:
      // its height is final and the crown radius is scaled by that factor.
      const [tx, tz, th0, isConifer, w53] = trees[i];
      const th = w53 === undefined ? scannedHeight(tx, tz, th0) : th0;
      const cw = w53 ?? 1;
      const ty = dem.heightAt(tx, tz) + (dem.channelDepth?.(tx, tz) ?? 0) - 0.14;
      const trunkH = isConifer ? th * 0.28 : th * 0.44;
      const trunkR = Math.min(1.45, Math.max(0.55, th / 10.5));

      dummy.position.set(tx, ty, tz);
      dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
      dummy.scale.set(trunkR, trunkH, trunkR);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      if (isConifer && coniferLeafInst) {
        // Multi-whorl organic spruce needle fronds (Higgsfield PBR T_RS_Spruce_Branch_Alpha.png!)
        const baseR = Math.min(3.4, th * 0.24) * cw;
        for (let w = 0; w < CARDS_CONIF; w++) {
          const frac = w / (CARDS_CONIF - 1);
          const wy = ty + trunkH + frac * (th - trunkH) * 0.88;
          const wr = baseR * (1.05 - frac * 0.72);
          const ang = w * 2.39996 + rand() * 0.4;
          dummy.position.set(tx + Math.cos(ang) * wr * 0.22, wy, tz + Math.sin(ang) * wr * 0.22);
          dummy.rotation.set(0.42 + frac * 0.35, ang, (rand() - 0.5) * 0.25);
          const sc = wr * 1.95 * (0.9 + rand() * 0.2);
          dummy.scale.set(sc, sc * 0.92, 1);
          dummy.updateMatrix();
          coniferLeafInst.setMatrixAt(cfIdx, dummy.matrix);
          col.setHex(coniferPalette[(i + w) % coniferPalette.length]);
          if (frac > 0.65) col.multiplyScalar(1.10);
          else if (frac < 0.25) col.multiplyScalar(0.86);
          coniferLeafInst.setColorAt(cfIdx, col);
          cfIdx++;
        }
      } else if (decidLeafInst) {
        const crownY = ty + trunkH + th * 0.24;
        const crownR = Math.min(4.8, th * 0.36) * cw;
        for (let c = 0; c < CARDS_DECID; c++) {
          const layer = c < 4 ? 0 : c < 7 ? 1 : 2;
          const ang = (c / (layer === 0 ? 4 : 3)) * Math.PI * 2 + layer * 0.72 + (rand() - 0.5) * 0.35;
          const rad = layer === 2 ? crownR * 0.14 : crownR * (layer === 0 ? 0.44 : 0.30);
          const dy = layer === 0 ? -crownR * 0.12 : layer === 1 ? crownR * 0.24 : crownR * 0.52;
          const sc = crownR * (layer === 2 ? 1.60 : 1.78) * (0.88 + rand() * 0.22);
          dummy.position.set(tx + Math.cos(ang) * rad, crownY + dy, tz + Math.sin(ang) * rad);
          const tilt = layer === 2 ? 0.92 : layer === 1 ? 0.46 : 0.32;
          dummy.rotation.set(tilt + (rand() - 0.5) * 0.2, ang + Math.PI * 0.5, (rand() - 0.5) * 0.25);
          dummy.scale.set(sc, sc, 1);
          dummy.updateMatrix();
          decidLeafInst.setMatrixAt(dIdx, dummy.matrix);
          col.setHex(decidPalette[(i + c) % decidPalette.length]);
          if (layer === 2) col.multiplyScalar(1.12);
          else if (layer === 0) col.multiplyScalar(0.88);
          decidLeafInst.setColorAt(dIdx, col);
          dIdx++;
        }
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    group.add(trunkInst);
    if (decidLeafInst) {
      decidLeafInst.instanceMatrix.needsUpdate = true;
      if (decidLeafInst.instanceColor) decidLeafInst.instanceColor.needsUpdate = true;
      group.add(decidLeafInst);
    }
    if (coniferLeafInst) {
      coniferLeafInst.instanceMatrix.needsUpdate = true;
      if (coniferLeafInst.instanceColor) coniferLeafInst.instanceColor.needsUpdate = true;
      group.add(coniferLeafInst);
    }
  }

  // 3) Real SRF1-Measured Shrubs/Bushes + Organic Leaf Sprigs on Malohontská Median Hedge (1 draw call!)
  const SHRUB_CARDS = 5;
  const totalBushCards = shrubs.length * SHRUB_CARDS + sprigPts.length * 2;
  if (totalBushCards > 0) {
    const bushInst = new THREE.InstancedMesh(cardGeo, mats.treeLeafCard, totalBushCards);
    bushInst.castShadow = false;
    bushInst.receiveShadow = true;
    const bushPalette = [0xa8c682, 0x8fb36a, 0xb6d08e, 0x7da25c, 0x99ba74];
    let bIdx = 0;

    for (let i = 0; i < shrubs.length; i++) {
      const [sx, sz, sh] = shrubs[i];
      const sy = dem.heightAt(sx, sz) + (dem.channelDepth?.(sx, sz) ?? 0) - 0.04;
      const sc = Math.min(2.6, Math.max(0.95, sh * 1.18));
      const baseAng = rand() * Math.PI;
      for (let k = 0; k < SHRUB_CARDS; k++) {
        const ang = baseAng + (k * Math.PI * 2) / SHRUB_CARDS;
        const isTop = k === SHRUB_CARDS - 1;
        dummy.position.set(sx + (rand() - 0.5) * 0.20, sy + sh * (isTop ? 0.56 : 0.42), sz + (rand() - 0.5) * 0.20);
        dummy.rotation.set(isTop ? 0.88 : 0.28 + (k % 2) * 0.14, ang, (rand() - 0.5) * 0.2);
        dummy.scale.set(sc * (isTop ? 0.90 : 1.05), sc * 0.88, 1);
        dummy.updateMatrix();
        bushInst.setMatrixAt(bIdx, dummy.matrix);
        col.setHex(bushPalette[(i + k) % bushPalette.length]);
        if (isTop) col.multiplyScalar(1.08);
        bushInst.setColorAt(bIdx, col);
        bIdx++;
      }
    }

    // Organic leafy crest sprigs breaking up the Malohontská living hedge top silhouette
    for (let i = 0; i < sprigPts.length; i++) {
      const [hx, hy, hz, hRot, sprig = 1] = sprigPts[i];
      for (let k = 0; k < 2; k++) {
        dummy.position.set(hx + (rand() - 0.5) * 0.22, hy + (k === 0 ? 0.08 : 0.18) * sprig, hz + (rand() - 0.5) * 0.22);
        dummy.rotation.set(k === 0 ? 0.35 : 0.95, hRot + k * 1.4 + (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.2);
        const sc = (1.18 + rand() * 0.28) * sprig;
        dummy.scale.set(sc, sc * 0.78, 1);
        dummy.updateMatrix();
        bushInst.setMatrixAt(bIdx, dummy.matrix);
        col.setHex(bushPalette[(i + k) % bushPalette.length]);
        bushInst.setColorAt(bIdx, col);
        bIdx++;
      }
    }

    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    group.add(bushInst);
  }

  return group;
}
