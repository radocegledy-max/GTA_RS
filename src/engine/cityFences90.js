import * as THREE from 'three';
import { BucketBuilder } from './city.js';

const PLINTH_COL = new THREE.Color('#959893').toArray();
const POST_DARK = new THREE.Color('#343a42').toArray();
const POST_GREEN = new THREE.Color('#284b2e').toArray();
const POST_GALV = new THREE.Color('#8e969e').toArray();
const RAIL_STEEL = new THREE.Color('#bcc4cd').toArray();
const WALL_COL = new THREE.Color('#dad6cc').toArray();
const WHITE = [1, 1, 1];

function makeAlphaTexture(size, drawFn, repeatX = 1, repeatY = 1) {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeOpaqueTexture(size, drawFn) {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function ensureFenceMaterials(mats) {
  if (mats.fenceMeshGreen) return;

  // 1) See-through green PVC-coated diamond wire mesh (Slovak "pletivo")
  const drawChainlink = (strokeMain, strokeHi) => (ctx, s) => {
    const step = s / 8;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? strokeMain : strokeHi;
      ctx.lineWidth = pass === 0 ? 4.4 : 1.6;
      ctx.beginPath();
      for (let i = -8; i <= 16; i++) {
        ctx.moveTo(i * step, 0);
        ctx.lineTo((i + 8) * step, s);
        ctx.moveTo(i * step, s);
        ctx.lineTo((i + 8) * step, 0);
      }
      ctx.stroke();
    }
    // Horizontal tension wires top, middle, bottom
    ctx.fillStyle = strokeMain;
    ctx.fillRect(0, 2, s, 4);
    ctx.fillRect(0, s * 0.5 - 1.5, s, 3);
    ctx.fillRect(0, s - 6, s, 4);
  };

  mats.fenceMeshGreen = new THREE.MeshStandardMaterial({
    map: makeAlphaTexture(256, drawChainlink('#24552d', '#45804f')),
    alphaTest: 0.35,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.65,
    metalness: 0.15,
    vertexColors: true,
  });

  mats.fenceMeshGalv = new THREE.MeshStandardMaterial({
    map: makeAlphaTexture(256, drawChainlink('#7f8992', '#c8d0d8')),
    alphaTest: 0.35,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.45,
    metalness: 0.55,
    vertexColors: true,
  });

  // 2) See-through dark anthracite vertical metal picket / wrought-iron bars
  mats.fenceIronPicket = new THREE.MeshStandardMaterial({
    map: makeAlphaTexture(256, (ctx, s) => {
      const nBars = 8;
      const colW = s / nBars;
      // Top & bottom horizontal stringers
      ctx.fillStyle = '#252a32';
      ctx.fillRect(0, 14, s, 12);
      ctx.fillRect(0, s - 22, s, 12);
      // Crisp vertical pickets with generous transparent gaps (~68% open!)
      for (let i = 0; i < nBars; i++) {
        const cx = (i + 0.5) * colW;
        ctx.fillStyle = '#232830';
        ctx.fillRect(cx - 5, 4, 10, s - 8);
        ctx.fillStyle = '#47515e';
        ctx.fillRect(cx - 2, 4, 3, s - 8);
        // Subtle pointed finial tip
        ctx.fillStyle = '#2c323b';
        ctx.beginPath();
        ctx.moveTo(cx - 6, 14);
        ctx.lineTo(cx, 1);
        ctx.lineTo(cx + 6, 14);
        ctx.closePath();
        ctx.fill();
      }
    }),
    alphaTest: 0.42,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.45,
    vertexColors: true,
  });

  // 3) See-through natural spaced vertical wooden slat fence (Slovak "latkový plot")
  mats.fenceWoodSlat = new THREE.MeshStandardMaterial({
    map: makeAlphaTexture(256, (ctx, s) => {
      const nSlats = 6;
      const colW = s / nSlats;
      // Horizontal rear rails
      ctx.fillStyle = '#7e5d3c';
      ctx.fillRect(0, 36, s, 14);
      ctx.fillRect(0, s - 48, s, 14);
      // Warm natural vertical wooden pickets with ~36% see-through daylight gaps
      const shades = ['#b48a5b', '#a87d50', '#bc9363', '#9f754a', '#b88d5d', '#ab8154'];
      for (let i = 0; i < nSlats; i++) {
        const x = i * colW + 7;
        const w = colW - 15;
        ctx.fillStyle = shades[i % shades.length];
        ctx.fillRect(x, 6, w, s - 10);
        // Subtle vertical wood grain highlight
        ctx.fillStyle = 'rgba(255,240,210,0.16)';
        ctx.fillRect(x + 3, 8, 4, s - 14);
        ctx.fillStyle = 'rgba(60,36,16,0.18)';
        ctx.fillRect(x + w - 4, 8, 3, s - 14);
      }
    }),
    alphaTest: 0.42,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.0,
    vertexColors: true,
  });

  // 4) Lush multi-tone trimmed green living hedge texture (živý plot / tuje / vtáčí zob)
  mats.fenceHedge = new THREE.MeshStandardMaterial({
    map: makeOpaqueTexture(256, (ctx, s) => {
      ctx.fillStyle = '#2d4e24';
      ctx.fillRect(0, 0, s, s);
      let seed = 1337;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const cols = ['#24441c', '#355c29', '#456f32', '#527f3b', '#2d5123', '#618d43', '#1e3817'];
      for (let i = 0; i < 1400; i++) {
        const x = rnd() * s;
        const y = rnd() * s;
        const rx = 3 + rnd() * 7;
        const ry = 2 + rnd() * 5;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rnd() * Math.PI);
        ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }),
    roughness: 0.92,
    metalness: 0.0,
    vertexColors: true,
  });
}

/**
 * Builds toggleable real cadastral residential fences, living hedges and river road guardrails
 * from /data/rs-fences90.json (classified from 157M SRF1 laser scans + rs-parcels.json + OSM).
 * Styles:
 *   0 = See-through green PVC diamond wire mesh (pletivo)
 *   1 = See-through dark anthracite metal bar / wrought-iron picket on low concrete plinth
 *   2 = Steel W-beam highway/river guardrail
 *   3 = Real SRF1-measured 3D green living hedge (živý plot)
 *   4 = See-through natural spaced wooden slat fence (latkový plot)
 *   5 = See-through galvanized silver diamond wire mesh (pozinkované pletivo)
 *   6 = Real SRF1-measured pale plaster/concrete masonry wall
 */
export function buildCityFences90(fencesData, dem, mats) {
  const group = new THREE.Group();
  group.name = 'CityFences90';
  if (!Array.isArray(fencesData) || !fencesData.length) return group;

  ensureFenceMaterials(mats);

  const builder = new BucketBuilder();

  const addBar = (matKey, x0, z0, x1, z1, y0, y1, halfThick, tint = WHITE, uScale = 2.4, vScale = 1.4) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return;
    const nx = (-dz / len) * halfThick;
    const nz = (dx / len) * halfThick;
    const nOut = [-dz / len, 0, dx / len];
    const nIn = [dz / len, 0, -dx / len];
    const a0 = [x0 + nx, y0, z0 + nz], a1 = [x1 + nx, y0, z1 + nz];
    const a2 = [x1 + nx, y1, z1 + nz], a3 = [x0 + nx, y1, z0 + nz];
    const b0 = [x0 - nx, y0, z0 - nz], b1 = [x1 - nx, y0, z1 - nz];
    const b2 = [x1 - nx, y1, z1 - nz], b3 = [x0 - nx, y1, z0 - nz];
    const u = len / uScale, v = Math.max(0.25, (y1 - y0) / vScale);
    builder.addQuad(matKey, a0, a1, a2, a3, [0, 0], [u, 0], [u, v], [0, v], nOut, tint);
    builder.addQuad(matKey, b1, b0, b3, b2, [0, 0], [u, 0], [u, v], [0, v], nIn, tint);
    builder.addQuad(matKey, a3, a2, b2, b3, [0, 0], [u, 0], [u, Math.max(0.18, halfThick * 2 / uScale)], [0, Math.max(0.18, halfThick * 2 / uScale)], [0, 1, 0], tint);
  };

  // Single double-sided see-through alpha-cutout panel (pletivo / metal bars / spaced wood slats)
  const addScreen = (matKey, x0, z0, x1, z1, y0, y1, uScale = 1.2, vScale = 1.15) => {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return;
    const nOut = [-dz / len, 0, dx / len];
    const u = len / uScale;
    const v = Math.max(0.5, (y1 - y0) / vScale);
    builder.addQuad(
      matKey,
      [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0],
      [0, 0], [u, 0], [u, v], [0, v],
      nOut, WHITE
    );
  };

  const addPost = (matKey, px, pz, y0, y1, r, tint = WHITE) => {
    builder.addQuad(matKey, [px - r, y0, pz + r], [px + r, y0, pz + r], [px + r, y1, pz + r], [px - r, y1, pz + r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, 1], tint);
    builder.addQuad(matKey, [px + r, y0, pz - r], [px - r, y0, pz - r], [px - r, y1, pz - r], [px + r, y1, pz - r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, -1], tint);
    builder.addQuad(matKey, [px + r, y0, pz + r], [px + r, y0, pz - r], [px + r, y1, pz - r], [px + r, y1, pz + r], [0, 0], [1, 0], [1, 1], [0, 1], [1, 0, 0], tint);
    builder.addQuad(matKey, [px - r, y0, pz - r], [px - r, y0, pz + r], [px - r, y1, pz + r], [px - r, y1, pz - r], [0, 0], [1, 0], [1, 1], [0, 1], [-1, 0, 0], tint);
    builder.addQuad(matKey, [px - r, y1, pz + r], [px + r, y1, pz + r], [px + r, y1, pz - r], [px - r, y1, pz - r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0], tint);
  };

  for (let idx = 0; idx < fencesData.length; idx++) {
    const [ax, az, bx, bz, style] = fencesData[idx];
    const totalLen = Math.hypot(bx - ax, bz - az);
    if (totalLen < 1.2) continue;
    const chunkStep = style === 3 ? 4.5 : (style === 1 || style === 4 ? 3.2 : 3.4);
    const chunks = Math.max(1, Math.ceil(totalLen / chunkStep));

    for (let c = 0; c < chunks; c++) {
      const t0 = c / chunks, t1 = (c + 1) / chunks;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const g0 = dem.heightAt(x0, z0);
      const g1 = dem.heightAt(x1, z1);
      const gBase = Math.min(g0, g1) - 0.12;
      const gTop = 0.5 * (g0 + g1) + 0.06;

      if (style === 2) {
        // Steel W-beam road/river guardrail
        addBar('anthraciteMetal', x0, z0, x1, z1, gTop + 0.44, gTop + 0.74, 0.045, RAIL_STEEL);
        addPost('anthraciteMetal', x0, z0, gBase, gTop + 0.76, 0.045, POST_DARK);
        if (c === chunks - 1) addPost('anthraciteMetal', x1, z1, gBase, gTop + 0.76, 0.045, POST_DARK);
      } else if (style === 3) {
        // Real SRF1-measured 3D green living hedge (živý plot)
        addBar('fenceHedge', x0, z0, x1, z1, gBase, gTop + 1.38, 0.30, WHITE, 1.5, 1.3);
      } else if (style === 1) {
        // Street-facing see-through dark anthracite metal bar / wrought-iron picket on low concrete plinth
        addBar('plasterClean', x0, z0, x1, z1, gBase, gTop + 0.32, 0.085, PLINTH_COL);
        addScreen('fenceIronPicket', x0, z0, x1, z1, gTop + 0.32, gTop + 1.34, 1.15, 1.02);
        addPost('plasterClean', x0, z0, gBase, gTop + 1.40, 0.105, PLINTH_COL);
        if (c === chunks - 1) addPost('plasterClean', x1, z1, gBase, gTop + 1.40, 0.105, PLINTH_COL);
      } else if (style === 4) {
        // See-through spaced natural wooden slat fence (latkový plot) on low plinth
        addBar('plasterClean', x0, z0, x1, z1, gBase, gTop + 0.24, 0.075, PLINTH_COL);
        addScreen('fenceWoodSlat', x0, z0, x1, z1, gTop + 0.24, gTop + 1.28, 1.05, 1.04);
        addPost('anthraciteMetal', x0, z0, gBase, gTop + 1.30, 0.048, POST_DARK);
        if (c === chunks - 1) addPost('anthraciteMetal', x1, z1, gBase, gTop + 1.30, 0.048, POST_DARK);
      } else if (style === 6) {
        // SRF1-measured solid pale plaster/concrete masonry wall
        addBar('plasterClean', x0, z0, x1, z1, gBase, gTop + 1.42, 0.11, WALL_COL);
        addBar('plasterClean', x0, z0, x1, z1, gTop + 1.42, gTop + 1.49, 0.14, PLINTH_COL);
        addPost('plasterClean', x0, z0, gBase, gTop + 1.54, 0.13, PLINTH_COL);
        if (c === chunks - 1) addPost('plasterClean', x1, z1, gBase, gTop + 1.54, 0.13, PLINTH_COL);
      } else if (style === 5) {
        // See-through galvanized silver wire mesh (pozinkované pletivo)
        addScreen('fenceMeshGalv', x0, z0, x1, z1, gTop + 0.02, gTop + 1.32, 0.95, 0.95);
        addPost('anthraciteMetal', x0, z0, gBase, gTop + 1.36, 0.036, POST_GALV);
        if (c === chunks - 1) addPost('anthraciteMetal', x1, z1, gBase, gTop + 1.36, 0.036, POST_GALV);
      } else {
        // Style 0: See-through green PVC diamond wire mesh (zelené pletivo)
        addScreen('fenceMeshGreen', x0, z0, x1, z1, gTop + 0.02, gTop + 1.32, 0.95, 0.95);
        addPost('anthraciteMetal', x0, z0, gBase, gTop + 1.36, 0.036, POST_GREEN);
        if (c === chunks - 1) addPost('anthraciteMetal', x1, z1, gBase, gTop + 1.36, 0.036, POST_GREEN);
      }
    }
  }

  const meshes = builder.buildMeshes(mats, false, true);
  group.add(meshes);
  return group;
}
