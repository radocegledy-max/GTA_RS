import * as THREE from 'three';
import earcut from 'earcut';
import kurinec from '../data/kurinec-osm.json' with { type: 'json' };
import { orthoSouth, world } from './worldBounds.js';

// Kurinec – Zelená voda (official OpenStreetMap geometry):
// - Vodná nádrž Kurinec (way 4351142, 205 vertices)
// - Kúpalisko Kurinec (6 thermal & swimming pools + toboggans + beach deck)
// - 286 real OSM weekend cottages (chatky), pensions & resort pavilions
// - Continuous red RS–Kurinec cycleway, Kurinecká cesta & Močiar lanes

const UP = [0, 1, 0];
const rgb = (hex) => new THREE.Color(hex).toArray();

function polyAreaSigned(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, z0] = p[i];
    const [x1, z1] = p[(i + 1) % p.length];
    a += x0 * z1 - x1 * z0;
  }
  return a * 0.5;
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function polyBBox(poly) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of poly) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return [x0, x1, z0, z1];
}

function distToSegSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const cx = ax + t * dx, cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

class SimpleBuf {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
  }
  addTri(a, b, c, ua, ub, uc, n, colRgb = [1, 1, 1]) {
    const base = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c);
    this.nor.push(...n, ...n, ...n);
    this.uv.push(...ua, ...ub, ...uc);
    this.col.push(...colRgb, ...colRgb, ...colRgb);
    this.idx.push(base, base + 1, base + 2);
  }
  addQuad(a, b, c, d, ua, ub, uc, ud, n, colRgb = [1, 1, 1]) {
    const base = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    this.nor.push(...n, ...n, ...n, ...n);
    this.uv.push(...ua, ...ub, ...uc, ...ud);
    this.col.push(...colRgb, ...colRgb, ...colRgb, ...colRgb);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  toGeometry(withColors = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (withColors) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

function addRibbon(buf, dem, pts, halfW, lift, colRgb, stepLen = 10, minZ = 1950) {
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    if (Math.max(z0, z1) < minZ) continue;
    const dx = x1 - x0, dz = z1 - z0;
    const L = Math.hypot(dx, dz);
    if (L < 0.25) continue;
    const nx = (-dz / L) * halfW, nz = (dx / L) * halfW;
    const nSteps = Math.max(1, Math.ceil(L / stepLen));
    for (let s = 0; s < nSteps; s++) {
      const t0 = s / nSteps, t1 = (s + 1) / nSteps;
      const ax = x0 + dx * t0, az = z0 + dz * t0;
      const bx = x0 + dx * t1, bz = z0 + dz * t1;
      const segL = L / nSteps;
      const al = [ax + nx, dem.heightAt(ax + nx, az + nz) + lift, az + nz];
      const ar = [ax - nx, dem.heightAt(ax - nx, az - nz) + lift, az - nz];
      const bl = [bx + nx, dem.heightAt(bx + nx, bz + nz) + lift, bz + nz];
      const br = [bx - nx, dem.heightAt(bx - nx, bz - nz) + lift, bz - nz];
      const v0 = acc / (halfW * 2), v1 = (acc + segL) / (halfW * 2);
      // Upward-facing winding (+Y normal)
      buf.addQuad(al, bl, br, ar, [0, v0], [0, v1], [1, v1], [1, v0], UP, colRgb);
      acc += segL;
    }
  }
}

function addFlatPoly(buf, dem, ring, lift, rgb, fixedY = null, uvScale = 6) {
  if (ring.length < 3) return;
  const pts = polyAreaSigned(ring) > 0 ? ring.slice().reverse() : ring;
  const indices = earcut(pts.flat());
  for (let i = 0; i < indices.length; i += 3) {
    const a = pts[indices[i]], b = pts[indices[i + 1]], c = pts[indices[i + 2]];
    const ya = fixedY ?? (dem.heightAt(a[0], a[1]) + lift);
    const yb = fixedY ?? (dem.heightAt(b[0], b[1]) + lift);
    const yc = fixedY ?? (dem.heightAt(c[0], c[1]) + lift);
    // Ensure upward winding (+Y normal)
    const crossY = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const va = [a[0], ya, a[1]], vb = [b[0], yb, b[1]], vc = [c[0], yc, c[1]];
    const ua = [a[0] / uvScale, a[1] / uvScale];
    const ub = [b[0] / uvScale, b[1] / uvScale];
    const uc = [c[0] / uvScale, c[1] / uvScale];
    if (crossY < 0) buf.addTri(va, vb, vc, ua, ub, uc, UP, rgb);
    else buf.addTri(va, vc, vb, ua, uc, ub, UP, rgb);
  }
}

function buildWaterSlide(group, dem, cx, cz, height, radius, turns, startAngle, colorHex) {
  const y0 = dem.heightAt(cx, cz) + 0.18;
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.45, metalness: 0.55 });
  const slideMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.25, metalness: 0.12 });

  // Steel support tower & stairs
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, height, 10), towerMat);
  tower.position.set(cx, y0 + height * 0.5, cz);
  tower.castShadow = true;
  group.add(tower);

  const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.22, 12), towerMat);
  plat.position.set(cx, y0 + height, cz);
  group.add(plat);

  // Spiral chute curving down into the pool
  const curvePts = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAngle + t * Math.PI * 2 * turns;
    const r = radius * (0.65 + 0.55 * t);
    const y = y0 + height * (1 - t * 0.88) + 0.35;
    curvePts.push(new THREE.Vector3(cx + Math.cos(ang) * r, y, cz + Math.sin(ang) * r));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.58, 10, false), slideMat);
  tube.castShadow = true;
  group.add(tube);

  // Support posts along curve
  for (const frac of [0.33, 0.66]) {
    const pt = curve.getPoint(frac);
    const postH = Math.max(0.5, pt.y - y0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, postH, 8), towerMat);
    post.position.set(pt.x, y0 + postH * 0.5, pt.z);
    group.add(post);
  }
}

function buildSignboard(group, dem, x, z, rotY) {
  const y0 = dem.heightAt(x, z) + 0.15;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.5, metalness: 0.5 });
  for (const dx of [-2.3, 2.3]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), postMat);
    post.position.set(x + Math.cos(rotY) * dx, y0 + 1.8, z - Math.sin(rotY) * dx);
    group.add(post);
  }
  let tex = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 320;
    const ctx = cv.getContext?.('2d');
    if (ctx && typeof ctx.fillRect === 'function') {
      const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 1024, 320) : null;
      if (grad && typeof grad.addColorStop === 'function') {
        grad.addColorStop(0, '#0c5c75');
        grad.addColorStop(1, '#128588');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = '#0e6c7c';
      }
      ctx.fillRect(0, 0, 1024, 320);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 14;
      ctx.strokeRect(12, 12, 1000, 296);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KURINEC · ZELENÁ VODA', 512, 142);
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 44px system-ui, sans-serif';
      ctx.fillText('REKREAČNÁ OBLASŤ • KÚPALISKO • CHATOVÁ OBLASŤ', 512, 232);
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
    }
  }
  const boardMat = new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : 0x0f766e,
    map: tex,
    roughness: 0.45,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.65, 0.16), boardMat);
  board.position.set(x, y0 + 3.05, z);
  board.rotation.y = rotY;
  board.castShadow = true;
  group.add(board);
}

export function buildKurinec90(cityRoot, dem, mats, colliderGrid) {
  const group = new THREE.Group();
  group.name = 'KurinecZelenaVoda90';

  const lakePoly = kurinec.lake || [];
  const lakeBox = lakePoly.length >= 3 ? polyBBox(lakePoly) : [0, 0, 0, 0];
  const beachPolys = kurinec.beaches || [];
  const beachBoxes = beachPolys.map(b => polyBBox(b.p));

  // 1. KURINEC SOUTH VALLEY TERRAIN STRIP (z = 2205 .. world.south = 4880)
  // Seamlessly fuses at z = orthoSouth (2205 m) with exact DemField elevation.
  {
    const xMin = -1800, xMax = 1800;
    const zMin = orthoSouth, zMax = world.south;
    const step = 21.0;
    const cols = Math.round((xMax - xMin) / step) + 1;
    const rows = Math.round((zMax - zMin) / step) + 1;
    const pos = new Float32Array(cols * rows * 3);
    const uv = new Float32Array(cols * rows * 2);
    const col = new Float32Array(cols * rows * 3);
    const idx = [];

    for (let r = 0; r < rows; r++) {
      const z = zMin + (r / (rows - 1)) * (zMax - zMin);
      for (let c = 0; c < cols; c++) {
        const x = xMin + (c / (cols - 1)) * (xMax - xMin);
        const y = dem.heightAt(x, z);
        const k = r * cols + c;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        uv[k * 2] = x / 28;
        uv[k * 2 + 1] = z / 28;

        // True linear vertex colors (Three.js BufferAttribute color is linear, not sRGB!)
        const nearLake = x >= lakeBox[0] - 85 && x <= lakeBox[1] + 85 && z >= lakeBox[2] - 85 && z <= lakeBox[3] + 85;
        const isForest = z > 3400 && (x < -550 || x > 260);
        const cVec = isForest ? rgb('#4f7339') : nearLake ? rgb('#7ea355') : rgb('#6a9147');
        col[k * 3] = cVec[0];
        col[k * 3 + 1] = cVec[1];
        col[k * 3 + 2] = cVec[2];
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const i00 = r * cols + c;
        const i10 = i00 + 1;
        const i01 = i00 + cols;
        const i11 = i01 + 1;
        idx.push(i00, i01, i11, i00, i11, i10);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const terMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: mats.grass?.map ?? null,
      normalMap: mats.grass?.normalMap ?? null,
      roughness: 0.94,
      metalness: 0.0,
    });
    const terMesh = new THREE.Mesh(geo, terMat);
    terMesh.receiveShadow = true;
    group.add(terMesh);
  }

  // 2. CONTINUOUS RED CYCLEWAY (Cyklotrasa RS – Kurinec) & KURINEC ROADS + PARKING LOTS
  const roadBuf = new SimpleBuf();
  const cycleBuf = new SimpleBuf();
  const roadColor = rgb('#4e5259');
  const laneColor = rgb('#62666e');
  const trackColor = rgb('#9c8d72');
  const parkColor = rgb('#5c6068');
  const cycleRed = rgb('#b83c32');

  for (const r of kurinec.roads || []) {
    const t = r.t || 'service';
    const hw = t === 'unclassified' || t === 'tertiary' ? 3.2 : t === 'residential' ? 2.4 : t === 'service' ? 1.9 : 1.5;
    const col = t === 'track' ? trackColor : t === 'unclassified' ? roadColor : laneColor;
    const lift = t === 'unclassified' ? 0.165 : t === 'track' ? 0.125 : 0.145;
    addRibbon(roadBuf, dem, r.p, hw, lift, col, 10, 2110);
  }
  for (const pk of kurinec.parkings || []) {
    addFlatPoly(roadBuf, dem, pk, 0.14, parkColor, null, 8);
  }
  if (roadBuf.idx.length) {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: mats.roadPlain?.map ?? null,
      normalMap: mats.roadPlain?.normalMap ?? null,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });
    const roadMesh = new THREE.Mesh(roadBuf.toGeometry(true), roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
  }

  for (const cw of kurinec.cycleways || []) {
    addRibbon(cycleBuf, dem, cw.p, 1.55, 0.19, cycleRed, 10, 2005);
  }
  if (cycleBuf.idx.length) {
    const cwMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const cwMesh = new THREE.Mesh(cycleBuf.toGeometry(true), cwMat);
    cwMesh.receiveShadow = true;
    group.add(cwMesh);
  }

  // 3. VODNÁ NÁDRŽ KURINEC (ZELENÁ VODA) LAKE + WOODEN PIERS + BEACH
  const waterBuf = new SimpleBuf();
  const lakeY = dem.heightAt(-350, 4280) + 0.20;
  if (lakePoly.length >= 3) {
    addFlatPoly(waterBuf, dem, lakePoly, 0, rgb('#18726d'), lakeY, 18);
  }

  // Wooden swimming & fishing piers extending from Kurinec north resort beach into the lake
  const pierBuf = new SimpleBuf();
  const woodColor = rgb('#8a623c');
  const pierCoords = [
    [-315, 4125, -315, 4158],
    [-228, 4118, -228, 4152],
    [-145, 4108, -145, 4140],
    [-55, 4092, -55, 4126],
  ];
  for (const [x0, z0, x1, z1] of pierCoords) {
    const py = lakeY + 0.44;
    const hw = 1.45;
    pierBuf.addQuad([x0 - hw, py, z0], [x1 - hw, py, z1], [x1 + hw, py, z1], [x0 + hw, py, z0],
      [0, 0], [0, 10], [1, 10], [1, 0], UP, woodColor);
    for (let t = 0; t <= 1; t += 0.25) {
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      for (const sx of [-1.2, 1.2]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.12, 1.35, 6),
          new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 })
        );
        post.position.set(px + sx, lakeY - 0.12, pz);
        group.add(post);
      }
    }
  }
  if (pierBuf.idx.length) {
    const pierMesh = new THREE.Mesh(
      pierBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })
    );
    pierMesh.castShadow = true;
    pierMesh.receiveShadow = true;
    group.add(pierMesh);
  }

  // 4. KÚPALISKO KURINEC — 6 REAL OSM THERMAL & SWIMMING POOLS + TOBOGGANS + DECK
  const poolWaterBuf = new SimpleBuf();
  const poolTrimBuf = new SimpleBuf();
  const copingColor = rgb('#eaece8');
  const deckColor = rgb('#c9c4b6');

  for (const pool of kurinec.pools || []) {
    const ring = polyAreaSigned(pool.p) > 0 ? pool.p.slice().reverse() : pool.p;
    const [x0, x1, z0, z1] = polyBBox(ring);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const py = dem.heightAt(cx, cz) + 0.24;

    // Sunbathing paved terrace apron around pool
    const pad = 4.5;
    const apron = [[x0 - pad, z0 - pad], [x1 + pad, z0 - pad], [x1 + pad, z1 + pad], [x0 - pad, z1 + pad]];
    addFlatPoly(poolTrimBuf, dem, apron, 0, deckColor, py - 0.04, 4);

    // Pool sparkling turquoise thermal water
    addFlatPoly(poolWaterBuf, dem, ring, 0, rgb('#1fb6d8'), py + 0.09, 4);

    // Crisp white ceramic coping rim around pool perimeter
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 0.1) continue;
      const nx = (-dz / L) * 0.58, nz = (dx / L) * 0.58;
      const yTop = py + 0.20, yBot = py - 0.18;
      poolTrimBuf.addQuad([ax, yTop, az], [bx, yTop, bz], [bx + nx, yTop, bz + nz], [ax + nx, yTop, az + nz],
        [0, 0], [L, 0], [L, 1], [0, 1], UP, copingColor);
      poolTrimBuf.addQuad([ax + nx, yBot, az + nz], [bx + nx, yBot, bz + nz], [bx + nx, yTop, bz + nz], [ax + nx, yTop, az + nz],
        [0, 0], [L, 0], [L, 1], [0, 1], [nx / 0.58, 0, nz / 0.58], copingColor);
    }
  }

  if (waterBuf.idx.length) {
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.16,
      metalness: 0.22,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    });
    const lakeMesh = new THREE.Mesh(waterBuf.toGeometry(true), lakeMat);
    lakeMesh.receiveShadow = true;
    group.add(lakeMesh);
  }
  if (poolWaterBuf.idx.length) {
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.10,
      metalness: 0.16,
      side: THREE.DoubleSide,
    });
    const poolMesh = new THREE.Mesh(poolWaterBuf.toGeometry(true), poolMat);
    poolMesh.receiveShadow = true;
    group.add(poolMesh);
  }
  if (poolTrimBuf.idx.length) {
    const trimMesh = new THREE.Mesh(
      poolTrimBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })
    );
    trimMesh.receiveShadow = true;
    group.add(trimMesh);
  }

  // Signature Kurinec water slides (tobogany) descending into the main pool complex!
  buildWaterSlide(group, dem, -206, 4052, 9.2, 3.6, 1.35, 0.4, 0xf59e0b); // Golden-yellow spiral toboggan
  buildWaterSlide(group, dem, -220, 4062, 7.6, 3.1, 1.15, 2.2, 0x2563eb); // Royal-blue toboggan
  buildSignboard(group, dem, -214, 3972, 0.08);

  // 5. 286 REAL OSM COTTAGES (CHATKY), PENSIONS & RESORT PAVILIONS
  const wallBuf = new SimpleBuf();
  const roofBuf = new SimpleBuf();
  const winBuf = new SimpleBuf();

  const wallPalette = [
    rgb('#ded1ba'), // warm cream plaster
    rgb('#a6784e'), // natural pine timber
    rgb('#825738'), // dark cabin log wood
    rgb('#e6e1d5'), // crisp white-cream
    rgb('#d8ba88'), // sunlit ochre
    rgb('#b5c4ab'), // soft cottage sage
    rgb('#d9ac94'), // warm peach-terracotta
  ];
  const roofPalette = [
    rgb('#9c402e'), // terracotta tile
    rgb('#5c392b'), // dark brown cabin roof
    rgb('#454c57'), // anthracite slate
    rgb('#335e44'), // forest green chalet metal
    rgb('#853229'), // oxide red cottage roof
  ];
  const plinthRgb = rgb('#595652');
  const doorRgb = rgb('#593824');
  const glassRgb = rgb('#2b4b66');

  const cottageBoxes = [];
  for (let cIdx = 0; cIdx < (kurinec.cottages || []).length; cIdx++) {
    const c = kurinec.cottages[cIdx];
    const ring = polyAreaSigned(c.p) > 0 ? c.p.slice().reverse() : c.p;
    if (ring.length < 3) continue;
    const [x0, x1, z0, z1] = polyBBox(ring);
    cottageBoxes.push([x0 - 2.5, x1 + 2.5, z0 - 2.5, z1 + 2.5]);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const yBase = dem.heightAt(cx, cz) - 0.65;
    const yGround = dem.heightAt(cx, cz) + 0.12;
    const h = c.h || 3.2;
    const yTop = yGround + h;

    const wRgb = c.t === 'pension' ? wallPalette[0] : wallPalette[cIdx % wallPalette.length];
    const rRgb = roofPalette[(cIdx * 3 + 1) % roofPalette.length];

    // Add building collider so cars don't drive through cottages
    if (colliderGrid?.addPolygon) {
      colliderGrid.addPolygon(ring);
    }

    // Walls + cozy windows & front door
    let bestEdge = 0, bestLen = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const L = Math.hypot(bx - ax, bz - az);
      if (L > bestLen) { bestLen = L; bestEdge = i; }
    }

    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 0.25) continue;
      // Outward normal for clockwise ring in (x, z)
      const nx = -dz / L, nz = dx / L;
      const n = [nx, 0, nz];
      const yPlinth = yGround + 0.42;

      wallBuf.addQuad([ax, yBase, az], [bx, yBase, bz], [bx, yPlinth, bz], [ax, yPlinth, az],
        [0, 0], [L / 3, 0], [L / 3, 0.3], [0, 0.3], n, plinthRgb);
      wallBuf.addQuad([ax, yPlinth, az], [bx, yPlinth, bz], [bx, yTop, bz], [ax, yTop, az],
        [0, 0], [L / 3, 0], [L / 3, h / 3], [0, h / 3], n, wRgb);

      // Windows & front door (inset slightly forward +0.03 m)
      if (L >= 2.6) {
        const tx = dx / L, tz = dz / L;
        const off = 0.035;
        const floors = h >= 5.0 ? 2 : 1;
        const count = Math.max(1, Math.min(6, Math.floor(L / 2.6)));
        const step = L / count;
        for (let fl = 0; fl < floors; fl++) {
          const wy0 = yGround + (fl === 0 ? 1.05 : 3.65);
          const wy1 = Math.min(yTop - 0.32, wy0 + 1.15);
          if (wy1 - wy0 < 0.45) continue;
          for (let j = 0; j < count; j++) {
            const u = (j + 0.5) * step;
            if (i === bestEdge && fl === 0 && j === Math.floor(count / 2)) {
              // Wooden cottage entrance door
              const dw = 0.48;
              const p0 = [ax + tx * (u - dw) + nx * off, yGround, az + tz * (u - dw) + nz * off];
              const p1 = [ax + tx * (u + dw) + nx * off, yGround, az + tz * (u + dw) + nz * off];
              const p2 = [ax + tx * (u + dw) + nx * off, yGround + 2.08, az + tz * (u + dw) + nz * off];
              const p3 = [ax + tx * (u - dw) + nx * off, yGround + 2.08, az + tz * (u - dw) + nz * off];
              winBuf.addQuad(p0, p1, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], n, doorRgb);
            } else {
              const ww = Math.min(0.58, step * 0.28);
              const p0 = [ax + tx * (u - ww) + nx * off, wy0, az + tz * (u - ww) + nz * off];
              const p1 = [ax + tx * (u + ww) + nx * off, wy0, az + tz * (u + ww) + nz * off];
              const p2 = [ax + tx * (u + ww) + nx * off, wy1, az + tz * (u + ww) + nz * off];
              const p3 = [ax + tx * (u - ww) + nx * off, wy1, az + tz * (u - ww) + nz * off];
              winBuf.addQuad(p0, p1, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], n, glassRgb);
            }
          }
        }
      }
    }

    // Steep pitched cottage roof (pyramid/hip rising to ridge above centroid)
    const span = Math.min(x1 - x0, z1 - z0);
    const rise = Math.max(1.35, Math.min(3.4, span * (c.t === 'cabin' ? 0.42 : 0.32)));
    const apex = [cx, yTop + rise, cz];
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      // Slight 0.22 m eave overhang
      const exA = ax + (ax - cx) * 0.04, ezA = az + (az - cz) * 0.04;
      const exB = bx + (bx - cx) * 0.04, ezB = bz + (bz - cz) * 0.04;
      const vA = [exA, yTop - 0.06, ezA], vB = [exB, yTop - 0.06, ezB];
      // Compute true outward roof normal (vB - vA) x (apex - vA)
      const ux = vB[0] - vA[0], uy = vB[1] - vA[1], uz = vB[2] - vA[2];
      const vx = apex[0] - vA[0], vy = apex[1] - vA[1], vz = apex[2] - vA[2];
      let rnx = uy * vz - uz * vy, rny = uz * vx - ux * vz, rnz = ux * vy - uy * vx;
      const rl = Math.hypot(rnx, rny, rnz) || 1;
      if (rny < 0) { rnx = -rnx; rny = -rny; rnz = -rnz; }
      const rn = [rnx / rl, rny / rl, rnz / rl];
      if ((uy * vz - uz * vy) * rnx + (uz * vx - ux * vz) * rny + (ux * vy - uy * vx) * rnz >= 0) {
        roofBuf.addTri(vA, vB, apex, [0, 0], [2, 0], [1, 2], rn, rRgb);
      } else {
        roofBuf.addTri(vB, vA, apex, [0, 0], [2, 0], [1, 2], rn, rRgb);
      }
    }
  }

  if (wallBuf.idx.length) {
    const wallMesh = new THREE.Mesh(
      wallBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.plasterClean?.map ?? null,
        roughness: 0.86,
      })
    );
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
  }
  if (roofBuf.idx.length) {
    const roofMesh = new THREE.Mesh(
      roofBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.roofTerra?.map ?? null,
        roughness: 0.78,
      })
    );
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    group.add(roofMesh);
  }
  if (winBuf.idx.length) {
    const winMesh = new THREE.Mesh(
      winBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.25,
        metalness: 0.35,
      })
    );
    group.add(winMesh);
  }

  // 6. KURINSKÝ LES & LAKESIDE TREES (InstancedMesh — clear of roads, lake, pools & cottages!)
  const roadSegs = [];
  for (const r of kurinec.roads || []) {
    for (let i = 0; i < r.p.length - 1; i++) {
      roadSegs.push([r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1]]);
    }
  }
  for (const cw of kurinec.cycleways || []) {
    for (let i = 0; i < cw.p.length - 1; i++) {
      roadSegs.push([cw.p[i][0], cw.p[i][1], cw.p[i + 1][0], cw.p[i + 1][1]]);
    }
  }
  const poolBoxes = (kurinec.pools || []).map(p => {
    const [x0, x1, z0, z1] = polyBBox(p.p);
    return [x0 - 8, x1 + 8, z0 - 8, z1 + 8];
  });
  const parkBoxes = (kurinec.parkings || []).map(p => {
    const [x0, x1, z0, z1] = polyBBox(p);
    return [x0 - 3, x1 + 3, z0 - 3, z1 + 3];
  });

  function isClearForTree(x, z) {
    if (x >= lakeBox[0] - 8 && x <= lakeBox[1] + 8 && z >= lakeBox[2] - 8 && z <= lakeBox[3] + 8) {
      if (pointInPoly(x, z, lakePoly)) return false;
    }
    for (const [x0, x1, z0, z1] of poolBoxes) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
    for (const [x0, x1, z0, z1] of parkBoxes) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
    for (const [x0, x1, z0, z1] of cottageBoxes) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
    for (const [ax, az, bx, bz] of roadSegs) {
      if (distToSegSq(x, z, ax, az, bx, bz) < 42) return false; // 6.5 m clear of road centerline
    }
    return true;
  }

  // Deterministic LCG for Kurinec trees
  let seed = 90241;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const treeList = [];

  // A) Scenic tree avenue along the red cycleway from Včelinec to Kurinec!
  for (const cw of kurinec.cycleways || []) {
    let distAcc = 0;
    for (let i = 0; i < cw.p.length - 1; i++) {
      const [ax, az] = cw.p[i], [bx, bz] = cw.p[i + 1];
      if (Math.max(az, bz) < 2220) continue;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 1) continue;
      const nx = -dz / L, nz = dx / L;
      for (let d = 0; d < L; d += 26) {
        distAcc += 26;
        const t = d / L;
        const side = (Math.floor(distAcc / 26) % 2 === 0) ? 1 : -1;
        const tx = ax + dx * t + nx * side * (8.5 + rand() * 3.5);
        const tz = az + dz * t + nz * side * (8.5 + rand() * 3.5);
        if (isClearForTree(tx, tz)) treeList.push([tx, tz, 0.85 + rand() * 0.45, rand() > 0.35]);
      }
    }
  }

  // B) Lush lakeside forest & cottage-area groves (Kurinský les)
  for (let k = 0; k < 950; k++) {
    const x = -1150 + rand() * 1750;
    const z = 3450 + rand() * 1280;
    if (treeList.length >= 620) break;
    if (isClearForTree(x, z)) {
      treeList.push([x, z, 0.78 + rand() * 0.65, rand() > 0.42]);
    }
  }

  if (treeList.length) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.2, 6);
    trunkGeo.translate(0, 1.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.95 });
    const leafGeo = new THREE.DodecahedronGeometry(2.6, 1);
    leafGeo.translate(0, 4.9, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e34, roughness: 0.88 });
    const pineGeo = new THREE.ConeGeometry(2.1, 6.2, 7);
    pineGeo.translate(0, 5.2, 0);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x265232, roughness: 0.90 });

    const deciduous = treeList.filter(t => t[3]);
    const conifers = treeList.filter(t => !t[3]);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeList.length);
    const crowns = new THREE.InstancedMesh(leafGeo, leafMat, deciduous.length);
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, conifers.length);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    let dI = 0, cI = 0;
    for (let i = 0; i < treeList.length; i++) {
      const [x, z, sc, isDec] = treeList[i];
      const y = dem.heightAt(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, (i * 1.618) % (Math.PI * 2), 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      if (isDec) {
        crowns.setMatrixAt(dI, dummy.matrix);
        tint.setHSL(0.28 + ((i * 17) % 10) * 0.006, 0.42, 0.28 + ((i * 13) % 7) * 0.015);
        crowns.setColorAt(dI, tint);
        dI++;
      } else {
        pines.setMatrixAt(cI, dummy.matrix);
        tint.setHSL(0.38 + ((i * 11) % 8) * 0.005, 0.36, 0.21 + ((i * 7) % 6) * 0.012);
        pines.setColorAt(cI, tint);
        cI++;
      }
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    pines.instanceMatrix.needsUpdate = true;
    if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
    crowns.castShadow = true;
    pines.castShadow = true;
    group.add(trunks, crowns, pines);
  }

  cityRoot.add(group);
  return group;
}
