import * as THREE from 'three';
import earcut from 'earcut';
import kurinec from '../data/kurinec-osm.json' with { type: 'json' };
import { orthoSouth, world } from './worldBounds.js';

// Kurinec – Zelená voda (AAA photorealistic recreation from official OpenStreetMap data):
// - Vodná nádrž Kurinec (205-vertex lake, shimmering physical water, OSM sandy/pebble beaches,
//   lakeside reeds, timber piers with railings & benches, moored pedal boats)
// - Kúpalisko Kurinec (6 real OSM thermal/swimming/wave pools with textured paver terraces,
//   lane ropes, stainless ladders, 5-lane rainbow wave slide tower + 2 spiral steel-truss
//   toboggans, lifeguard tower, entrance ticket pavilion, pergola buffets, changing cabins,
//   75 beach umbrellas & 110 loungers)
// - 286 real OSM cottages & pensions (stone plinths, plaster/timber walls, framed reflective
//   windows with sills & mullions, timber doors with entrance canopies/steps/walkways,
//   overhanging tiled gable/hip roofs with brick chimneys)
// - 720+ photorealistic multi-card foliage trees (reusing mats.treeLeafCard + mats.treeBark)
//   across Kurinský les, lakeside willows, and the red RS–Kurinec cycleway avenue.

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
  addBox(cx, cy, cz, w, h, d, colRgb = [1, 1, 1], rotY = 0) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, cy + ly, cz - lx * sn + lz * cs];
    const nf = (nx, ny, nz) => [nx * cs + nz * sn, ny, -nx * sn + nz * cs];
    // +Z
    this.addQuad(xf(-hw, -hh, hd), xf(hw, -hh, hd), xf(hw, hh, hd), xf(-hw, hh, hd), [0, 0], [w / 2, 0], [w / 2, h / 2], [0, h / 2], nf(0, 0, 1), colRgb);
    // -Z
    this.addQuad(xf(hw, -hh, -hd), xf(-hw, -hh, -hd), xf(-hw, hh, -hd), xf(hw, hh, -hd), [0, 0], [w / 2, 0], [w / 2, h / 2], [0, h / 2], nf(0, 0, -1), colRgb);
    // +X
    this.addQuad(xf(hw, -hh, hd), xf(hw, -hh, -hd), xf(hw, hh, -hd), xf(hw, hh, hd), [0, 0], [d / 2, 0], [d / 2, h / 2], [0, h / 2], nf(1, 0, 0), colRgb);
    // -X
    this.addQuad(xf(-hw, -hh, -hd), xf(-hw, -hh, hd), xf(-hw, hh, hd), xf(-hw, hh, -hd), [0, 0], [d / 2, 0], [d / 2, h / 2], [0, h / 2], nf(-1, 0, 0), colRgb);
    // +Y
    this.addQuad(xf(-hw, hh, hd), xf(hw, hh, hd), xf(hw, hh, -hd), xf(-hw, hh, -hd), [0, 0], [w / 2, 0], [w / 2, d / 2], [0, d / 2], UP, colRgb);
    // -Y
    this.addQuad(xf(-hw, -hh, -hd), xf(hw, -hh, -hd), xf(hw, -hh, hd), xf(-hw, -hh, hd), [0, 0], [w / 2, 0], [w / 2, d / 2], [0, d / 2], [0, -1, 0], colRgb);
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

function makeWaterRippleTexture() {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext?.('2d');
  if (!ctx || typeof ctx.createImageData !== 'function') return null;
  const img = ctx.createImageData(256, 256);
  if (!img || !img.data) return null;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const w =
        Math.sin(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 7 - v * 5) * 0.25 +
        Math.sin(u * 13 + v * 11) * 0.15 +
        Math.cos(u * 3 + v * 9) * 0.25;
      const g = Math.max(0, Math.min(255, Math.round(128 + w * 90)));
      const i = (y * 256 + x) * 4;
      img.data[i] = g; img.data[i + 1] = g; img.data[i + 2] = g; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function makeCanvasSignTex(title, subtitle, bg1, bg2, accent) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 320;
  const ctx = cv.getContext?.('2d');
  if (!ctx || ['fillRect','strokeRect','fillText'].some(method => typeof ctx[method] !== 'function')) return null;
  const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, 1024, 320) : null;
  if (grad && typeof grad.addColorStop === 'function') {
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = bg1;
  }
  ctx.fillRect(0, 0, 1024, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 1000, 296);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 80px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 140);
  ctx.fillStyle = accent;
  ctx.font = '600 42px system-ui, sans-serif';
  ctx.fillText(subtitle, 512, 232);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
      buf.addQuad(al, bl, br, ar, [0, v0], [0, v1], [1, v1], [1, v0], UP, colRgb);
      acc += segL;
    }
  }
}

function addFlatPoly(buf, dem, ring, lift, colRgb, fixedY = null, uvScale = 6) {
  if (ring.length < 3) return;
  const pts = polyAreaSigned(ring) > 0 ? ring.slice().reverse() : ring;
  const indices = earcut(pts.flat());
  for (let i = 0; i < indices.length; i += 3) {
    const a = pts[indices[i]], b = pts[indices[i + 1]], c = pts[indices[i + 2]];
    const ya = fixedY ?? (dem.heightAt(a[0], a[1]) + lift);
    const yb = fixedY ?? (dem.heightAt(b[0], b[1]) + lift);
    const yc = fixedY ?? (dem.heightAt(c[0], c[1]) + lift);
    const crossY = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const va = [a[0], ya, a[1]], vb = [b[0], yb, b[1]], vc = [c[0], yc, c[1]];
    const ua = [a[0] / uvScale, a[1] / uvScale];
    const ub = [b[0] / uvScale, b[1] / uvScale];
    const uc = [c[0] / uvScale, c[1] / uvScale];
    if (crossY < 0) buf.addTri(va, vb, vc, ua, ub, uc, UP, colRgb);
    else buf.addTri(va, vc, vb, ua, uc, ub, UP, colRgb);
  }
}

// Detailed multi-chute rainbow Kamikaze/Wave Slide complex (iconic Kurinec 5-lane water slide!)
function buildFiveLaneSlideComplex(group, dem, cx, cz, dirAngle) {
  const y0 = dem.heightAt(cx, cz) + 0.16;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.38, metalness: 0.68 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x38434f, roughness: 0.45, metalness: 0.6 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x9ca5b0, roughness: 0.65, metalness: 0.35 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.45 });

  const slideGroup = new THREE.Group();
  slideGroup.position.set(cx, y0, cz);
  slideGroup.rotation.y = dirAngle;

  const towerH = 9.4;
  const towerW = 7.4;
  const towerD = 3.6;

  // 4 steel corner truss columns + cross bracing + shaded launch platform
  for (const sx of [-towerW * 0.46, 0, towerW * 0.46]) {
    for (const sz of [-towerD * 0.45, towerD * 0.45]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, towerH, 8), steelMat);
      col.position.set(sx, towerH * 0.5, sz);
      col.castShadow = true;
      slideGroup.add(col);
    }
  }
  // Intermediate horizontal truss beams & launch deck
  for (const bh of [3.2, 6.3, towerH]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(towerW, 0.24, towerD), bh === towerH ? deckMat : steelMat);
    beam.position.set(0, bh, 0);
    slideGroup.add(beam);
  }
  // Safety perimeter railings on top platform + sunshade roof
  const backRail = new THREE.Mesh(new THREE.BoxGeometry(towerW, 1.15, 0.10), railMat);
  backRail.position.set(0, towerH + 0.62, -towerD * 0.48);
  slideGroup.add(backRail);
  for (const sx of [-towerW * 0.48, towerW * 0.48]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.15, towerD), railMat);
    sideRail.position.set(sx, towerH + 0.62, 0);
    slideGroup.add(sideRail);
    const roofPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), steelMat);
    roofPost.position.set(sx, towerH + 1.3, 0);
    slideGroup.add(roofPost);
  }
  const shadeRoof = new THREE.Mesh(new THREE.BoxGeometry(towerW + 0.8, 0.18, towerD + 0.8), canopyMat);
  shadeRoof.position.set(0, towerH + 2.65, 0);
  shadeRoof.castShadow = true;
  slideGroup.add(shadeRoof);

  // Rear access stairway climbing up the back of the slide tower
  const nSteps = 22;
  for (let s = 0; s < nSteps; s++) {
    const frac = s / nSteps;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.34), deckMat);
    tread.position.set(towerW * 0.25, frac * towerH + 0.2, -towerD * 0.5 - (1 - frac) * 7.8);
    slideGroup.add(tread);
  }

  // 5 iconic colorful Kurinec parallel undulating wave chutes curving into the splash pool
  const laneColors = [0xf59e0b, 0xef4444, 0x22c55e, 0x0ea5e9, 0xfacc15];
  for (let lane = 0; lane < 5; lane++) {
    const lx = (lane - 2) * 1.28;
    const laneMat = new THREE.MeshStandardMaterial({
      color: laneColors[lane],
      roughness: 0.20,
      metalness: 0.08,
    });
    const pts = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const lz = towerD * 0.45 + t * 20.5;
      // Smooth S-wave multi-bump profile descending from towerH -> 0.55 m
      const baseLine = towerH * (1 - t) * (1 - 0.18 * t) + 0.48;
      const bump = Math.sin(t * Math.PI * 3.0) * 0.42 * Math.sin(t * Math.PI);
      pts.push(new THREE.Vector3(lx, Math.max(0.45, baseLine + bump), lz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const chute = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.50, 8, false), laneMat);
    chute.scale.set(1.08, 0.62, 1.0); // open trough feel
    chute.castShadow = true;
    slideGroup.add(chute);
  }
  // Intermediate mid-span steel portal frame supporting the 5 chutes
  for (const lz of [8.2, 15.0]) {
    const hSup = lz < 10 ? 5.6 : 2.6;
    for (const sx of [-3.2, 0, 3.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, hSup, 8), steelMat);
      p.position.set(sx, hSup * 0.5, lz);
      slideGroup.add(p);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 0.24), steelMat);
    cross.position.set(0, hSup, lz);
    slideGroup.add(cross);
  }

  group.add(slideGroup);
}

// Spiral steel-truss water slide (spiral toboggan) with realistic support structure
function buildSpiralToboggan(group, dem, cx, cz, height, radius, turns, startAngle, colorHex) {
  const y0 = dem.heightAt(cx, cz) + 0.18;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.40, metalness: 0.65 });
  const slideMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.10 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.55 });

  // Open 3-leg steel truss tower instead of a single cartoon pipe
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, height, 8), steelMat);
    leg.position.set(cx + Math.cos(a) * 0.95, y0 + height * 0.5, cz + Math.sin(a) * 0.95);
    leg.castShadow = true;
    group.add(leg);
  }
  for (let y = 1.6; y <= height; y += 2.2) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 12), steelMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(cx, y0 + y, cz);
    group.add(ring);
  }
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.22, 14), steelMat);
  plat.position.set(cx, y0 + height, cz);
  group.add(plat);
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.06, 6, 16), railMat);
  topRail.rotation.x = Math.PI * 0.5;
  topRail.position.set(cx, y0 + height + 1.05, cz);
  group.add(topRail);

  const curvePts = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAngle + t * Math.PI * 2 * turns;
    const r = radius * (0.62 + 0.58 * t);
    const y = y0 + height * (1 - t * 0.89) + 0.36;
    curvePts.push(new THREE.Vector3(cx + Math.cos(ang) * r, y, cz + Math.sin(ang) * r));
  }
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 42, 0.56, 12, false), slideMat);
  tube.castShadow = true;
  group.add(tube);

  for (const frac of [0.25, 0.50, 0.75]) {
    const pt = curve.getPoint(frac);
    const postH = Math.max(0.5, pt.y - y0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, postH, 8), steelMat);
    post.position.set(pt.x, y0 + postH * 0.5, pt.z);
    group.add(post);
  }
}

// Timber buffet pergola pavilion with counter, menu board, pitched roof & picnic tables
function buildResortPavilion(group, dem, mats, x, z, w, d, rotY, title, subtitle, roofHex = '#6b3e26') {
  const y0 = dem.heightAt(x, z) + 0.14;
  const pav = new THREE.Group();
  pav.position.set(x, y0, z);
  pav.rotation.y = rotY;

  const deckMat = new THREE.MeshStandardMaterial({ color: 0xa07850, map: mats.benchWood?.map ?? null, roughness: 0.84 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, map: mats.treeBark?.map ?? null, roughness: 0.88 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe0, map: mats.plasterClean?.map ?? null, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, map: mats.roofTerra?.map ?? null, roughness: 0.76 });
  const glassMat = mats.shopGlass ?? new THREE.MeshStandardMaterial({ color: 0x264158, roughness: 0.18, metalness: 0.5 });

  // Raised timber terrace deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 3.2, 0.24, d + 3.6), deckMat);
  deck.position.set(0, 0.12, 0.6);
  deck.receiveShadow = true;
  pav.add(deck);

  // Enclosed rear kitchen/kiosk body
  const bodyH = 2.85;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d * 0.62), wallMat);
  body.position.set(0, 0.24 + bodyH * 0.5, -d * 0.18);
  body.castShadow = true;
  body.receiveShadow = true;
  pav.add(body);

  // Wide glazed serving window + wooden counter ledge
  const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.25, 0.08), glassMat);
  win.position.set(0, 1.85, d * 0.13);
  pav.add(win);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.14, 0.68), timberMat);
  counter.position.set(0, 1.18, d * 0.34);
  pav.add(counter);

  // Timber pergola posts supporting overhanging roof
  const nPosts = Math.max(3, Math.round(w / 2.6) + 1);
  for (let i = 0; i < nPosts; i++) {
    const px = -w * 0.52 + (w * 1.04 * i) / (nPosts - 1);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, bodyH + 0.1, 0.18), timberMat);
    post.position.set(px, 0.24 + bodyH * 0.5, d * 0.65);
    post.castShadow = true;
    pav.add(post);
  }

  // Pitched resort pavilion roof with wide shady eaves
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.75, 4), roofMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.scale.set((w + 2.4) / (Math.max(w, d) * 1.1), 1.0, (d + 3.2) / (Math.max(w, d) * 1.1));
  roof.position.set(0, 0.24 + bodyH + 0.86, 0.35);
  roof.castShadow = true;
  pav.add(roof);

  // Fascia sign above serving counter
  const tex = makeCanvasSignTex(title, subtitle, '#115e59', '#0f766e', '#fde68a');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(5.2, w * 0.8), 0.78, 0.10),
    new THREE.MeshStandardMaterial({ color: tex ? 0xffffff : 0x0f766e, map: tex, roughness: 0.42 })
  );
  sign.position.set(0, 0.24 + bodyH - 0.15, d * 0.72);
  pav.add(sign);

  // Outdoor timber picnic tables with benches on front terrace
  for (let t = -1; t <= 1; t += 2) {
    const tx = t * Math.min(2.6, w * 0.30);
    const tz = d * 0.5 + 1.35;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.76), deckMat);
    top.position.set(tx, 0.96, tz);
    pav.add(top);
    for (const bz of [-0.62, 0.62]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.30), timberMat);
      bench.position.set(tx, 0.64, tz + bz);
      pav.add(bench);
    }
  }

  group.add(pav);
}

// Lifeguard lookout tower beside the main wave/thermal pool
function buildLifeguardTower(group, dem, x, z, rotY) {
  const y0 = dem.heightAt(x, z) + 0.18;
  const g = new THREE.Group();
  g.position.set(x, y0, z);
  g.rotation.y = rotY;
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.6 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });

  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 0.12), whiteMat);
      leg.position.set(sx, 1.4, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 1.85), whiteMat);
  deck.position.set(0, 2.8, 0);
  g.add(deck);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.0, 1.65), redMat);
  cab.position.set(0, 3.35, 0);
  g.add(cab);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.78, 4), redMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.set(0, 4.95, 0);
  roof.castShadow = true;
  g.add(roof);
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-0.72, 0.72]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), whiteMat);
      p.position.set(sx, 3.75, sz);
      g.add(p);
    }
  }
  group.add(g);
}

// Row of timber beach changing cabins
function buildChangingCabins(group, dem, mats, x, z, count, rotY) {
  const y0 = dem.heightAt(x, z) + 0.16;
  const g = new THREE.Group();
  g.position.set(x, y0, z);
  g.rotation.y = rotY;
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc29362, map: mats.benchWood?.map ?? null, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.72 });
  const doorCols = [0x0ea5e9, 0xf59e0b, 0x10b981, 0xf97316];
  const totalW = count * 1.45;
  const back = new THREE.Mesh(new THREE.BoxGeometry(totalW, 2.25, 1.35), woodMat);
  back.position.set(0, 1.12, 0);
  back.castShadow = true;
  g.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.5, 0.14, 1.95), roofMat);
  roof.position.set(0, 2.32, 0.18);
  roof.rotation.x = 0.08;
  g.add(roof);
  for (let i = 0; i < count; i++) {
    const dm = new THREE.MeshStandardMaterial({ color: doorCols[i % doorCols.length], roughness: 0.55 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.82, 0.08), dm);
    door.position.set(-totalW * 0.5 + (i + 0.5) * 1.45, 1.05, 0.70);
    g.add(door);
  }
  group.add(g);
}

function buildWelcomeGate(group, dem, x, z, rotY) {
  const y0 = dem.heightAt(x, z) + 0.15;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
  const tex = makeCanvasSignTex('KURINEC · ZELENÁ VODA', 'REKREAČNÁ OBLASŤ • TERMÁLNE KÚPALISKO • CHATY', '#0b556b', '#0d8488', '#fde047');
  const gate = new THREE.Group();
  gate.position.set(x, y0, z);
  gate.rotation.y = rotY;
  for (const dx of [-3.0, 3.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 0.24), postMat);
    post.position.set(dx, 2.2, 0);
    post.castShadow = true;
    gate.add(post);
  }
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.75, 0.18),
    new THREE.MeshStandardMaterial({ color: tex ? 0xffffff : 0x0f766e, map: tex, roughness: 0.40 })
  );
  board.position.set(0, 3.65, 0);
  board.castShadow = true;
  gate.add(board);
  group.add(gate);
}

// Moored colorful pedal boats (vodné bicykle) floating gently by the Kurinec wooden piers
function buildPedalBoats(group, lakeY) {
  const boats = [
    [-312.0, 4144, 0.25, 0xef4444],
    [-318.2, 4151, -0.35, 0xf59e0b],
    [-225.0, 4138, 0.15, 0x0ea5e9],
    [-231.5, 4146, 0.45, 0x22c55e],
    [-142.0, 4128, -0.20, 0xfacc15],
    [-52.0, 4114, 0.30, 0xec4899],
  ];
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  for (const [bx, bz, rot, hex] of boats) {
    const b = new THREE.Group();
    b.position.set(bx, lakeY + 0.16, bz);
    b.rotation.y = rot;
    const colMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, 3.1), colMat);
    hull.castShadow = true;
    b.add(hull);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.65), whiteMat);
    seat.position.set(0, 0.26, -0.25);
    b.add(seat);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 1.45), whiteMat);
    canopy.position.set(0, 1.22, -0.15);
    b.add(canopy);
    group.add(b);
  }
}

export function buildKurinec90(cityRoot, dem, mats, colliderGrid) {
  const group = new THREE.Group();
  group.name = 'KurinecZelenaVoda90';

  const lakePoly = kurinec.lake || [];
  const lakeBox = lakePoly.length >= 3 ? polyBBox(lakePoly) : [0, 0, 0, 0];
  const beachPolys = kurinec.beaches || [];
  const forestPolys = kurinec.forests || [];

  // 1. KURINEC SOUTH VALLEY TERRAIN STRIP (z = orthoSouth .. world.south)
  // Higher vertex density & organic meadow/forest/shoreline tonal blending
  {
    const xMin = -1800, xMax = 1800;
    const zMin = orthoSouth, zMax = world.south;
    const step = 18.0;
    const cols = Math.round((xMax - xMin) / step) + 1;
    const rows = Math.round((zMax - zMin) / step) + 1;
    const pos = new Float32Array(cols * rows * 3);
    const uv = new Float32Array(cols * rows * 2);
    const col = new Float32Array(cols * rows * 3);
    const idx = [];

    const cForest = rgb('#446632');
    const cMeadow = rgb('#668c44');
    const cParkLawn = rgb('#7aa152');
    const cShore = rgb('#9ea66e');

    for (let r = 0; r < rows; r++) {
      const z = zMin + (r / (rows - 1)) * (zMax - zMin);
      for (let c = 0; c < cols; c++) {
        const x = xMin + (c / (cols - 1)) * (xMax - xMin);
        const y = dem.heightAt(x, z);
        const k = r * cols + c;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        uv[k * 2] = x / 22;
        uv[k * 2 + 1] = z / 22;

        const nVal = Math.sin(x * 0.017) * Math.cos(z * 0.019) * 0.06;
        const nearPools = x >= -380 && x <= -110 && z >= 3940 && z <= 4150;
        const nearLake = x >= lakeBox[0] - 55 && x <= lakeBox[1] + 55 && z >= lakeBox[2] - 55 && z <= lakeBox[3] + 55;
        const isForest = (z > 3450 && (x < -580 || x > 230)) || forestPolys.some(fp => pointInPoly(x, z, fp));
        const baseC = isForest ? cForest : nearPools ? cParkLawn : nearLake ? cShore : cMeadow;
        col[k * 3] = Math.max(0.05, baseC[0] + nVal);
        col[k * 3 + 1] = Math.max(0.05, baseC[1] + nVal);
        col[k * 3 + 2] = Math.max(0.05, baseC[2] + nVal * 0.6);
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

  // 2. CONTINUOUS RED CYCLEWAY, ASPHALT ROADS, PARKING LOTS & RESORT PROMENADE
  const roadBuf = new SimpleBuf();
  const cycleBuf = new SimpleBuf();
  const stripeBuf = new SimpleBuf();
  const roadColor = rgb('#4a4e56');
  const laneColor = rgb('#5d616a');
  const trackColor = rgb('#9c8d74');
  const parkColor = rgb('#555a63');
  const cycleRed = rgb('#b83c32');
  const stripeWhite = rgb('#e5e7eb');

  for (const r of kurinec.roads || []) {
    const t = r.t || 'service';
    const hw = t === 'unclassified' || t === 'tertiary' ? 3.3 : t === 'residential' ? 2.45 : t === 'service' ? 1.95 : 1.5;
    const col = t === 'track' ? trackColor : t === 'unclassified' ? roadColor : laneColor;
    const lift = t === 'unclassified' ? 0.165 : t === 'track' ? 0.125 : 0.145;
    addRibbon(roadBuf, dem, r.p, hw, lift, col, 10, 2110);
  }
  for (const pk of kurinec.parkings || []) {
    addFlatPoly(roadBuf, dem, pk, 0.14, parkColor, null, 8);
    // Painted white parking bay markings inside larger resort parking lots
    const [x0, x1, z0, z1] = polyBBox(pk);
    if ((x1 - x0) > 12 && (z1 - z0) > 12) {
      for (let px = x0 + 3.5; px < x1 - 3.5; px += 3.2) {
        const mz = (z0 + z1) * 0.5;
        if (pointInPoly(px, mz, pk)) {
          const py = dem.heightAt(px, mz) + 0.165;
          stripeBuf.addQuad([px - 0.06, py, mz - 2.4], [px + 0.06, py, mz - 2.4], [px + 0.06, py, mz + 2.4], [px - 0.06, py, mz + 2.4],
            [0, 0], [1, 0], [1, 1], [0, 1], UP, stripeWhite);
        }
      }
    }
  }
  if (roadBuf.idx.length) {
    const roadMesh = new THREE.Mesh(
      roadBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.roadPlain?.map ?? null,
        normalMap: mats.roadPlain?.normalMap ?? null,
        roughness: 0.85,
        side: THREE.DoubleSide,
      })
    );
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
  }
  if (stripeBuf.idx.length) {
    group.add(new THREE.Mesh(stripeBuf.toGeometry(true), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8 })));
  }

  for (const cw of kurinec.cycleways || []) {
    addRibbon(cycleBuf, dem, cw.p, 1.55, 0.19, cycleRed, 10, 2005);
  }
  if (cycleBuf.idx.length) {
    const cwMesh = new THREE.Mesh(
      cycleBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.roadPlain?.map ?? null,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
    );
    cwMesh.receiveShadow = true;
    group.add(cwMesh);
  }

  // 3. VODNÁ NÁDRŽ KURINEC (ZELENÁ VODA) — PHYSICAL WATER + REAL OSM BEACHES + PIERS + REEDS + BOATS
  const rippleTex = makeWaterRippleTexture();
  const waterBuf = new SimpleBuf();
  const beachBuf = new SimpleBuf();
  const lakeY = dem.heightAt(-350, 4280) + 0.22;

  // Render real OSM grassy sunbathing beach lawns along the resort shore
  const lawnColor = rgb('#7aa64e');
  for (const b of beachPolys) {
    addFlatPoly(beachBuf, dem, b.p, 0.13, lawnColor, null, 18);
  }
  if (beachBuf.idx.length) {
    const beachMesh = new THREE.Mesh(
      beachBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.grass?.map ?? null,
        normalMap: mats.grass?.normalMap ?? null,
        roughness: 0.93,
        side: THREE.DoubleSide,
      })
    );
    beachMesh.receiveShadow = true;
    group.add(beachMesh);
  }

  if (lakePoly.length >= 3) {
    addFlatPoly(waterBuf, dem, lakePoly, 0, rgb('#116d64'), lakeY, 22);
    const lakeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      bumpMap: rippleTex,
      bumpScale: 0.14,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.52,
      side: THREE.DoubleSide,
    });
    const lakeMesh = new THREE.Mesh(waterBuf.toGeometry(true), lakeMat);
    lakeMesh.receiveShadow = true;
    group.add(lakeMesh);
  }

  // Detailed timber lakeside jetties with plank decking, pilings, safety railings & lakeside benches
  const pierBuf = new SimpleBuf();
  const woodDeckCol = rgb('#9c7046');
  const woodRailCol = rgb('#66452a');
  const pierCoords = [
    [-315, 4122, -315, 4158],
    [-228, 4116, -228, 4152],
    [-145, 4106, -145, 4140],
    [-55, 4090, -55, 4126],
  ];
  for (const [x0, z0, x1, z1] of pierCoords) {
    const py = lakeY + 0.46;
    const hw = 1.65;
    pierBuf.addQuad([x0 - hw, py, z0], [x1 - hw, py, z1], [x1 + hw, py, z1], [x0 + hw, py, z0],
      [0, 0], [0, 12], [1.5, 12], [1.5, 0], UP, woodDeckCol);
    // Side fascia beams
    pierBuf.addBox(x0 - hw, py - 0.10, (z0 + z1) * 0.5, 0.14, 0.22, Math.abs(z1 - z0), woodRailCol);
    pierBuf.addBox(x0 + hw, py - 0.10, (z0 + z1) * 0.5, 0.14, 0.22, Math.abs(z1 - z0), woodRailCol);
    // Pilings & wooden handrail posts
    for (let t = 0; t <= 1.001; t += 0.2) {
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      for (const sx of [-1.52, 1.52]) {
        pierBuf.addBox(px + sx, lakeY + 0.25, pz, 0.18, 1.75, 0.18, woodRailCol);
      }
    }
    // Top handrails along left & right edges
    pierBuf.addBox(x0 - 1.52, py + 0.92, (z0 + z1) * 0.5, 0.10, 0.08, Math.abs(z1 - z0), woodDeckCol);
    pierBuf.addBox(x0 + 1.52, py + 0.92, (z0 + z1) * 0.5, 0.10, 0.08, Math.abs(z1 - z0), woodDeckCol);
    // Lakeside wooden bench at the pier head
    pierBuf.addBox(x1, py + 0.46, z1 - 1.2, 1.8, 0.09, 0.48, woodDeckCol);
    pierBuf.addBox(x1, py + 0.86, z1 - 1.42, 1.8, 0.36, 0.08, woodDeckCol);
  }
  if (pierBuf.idx.length) {
    const pierMesh = new THREE.Mesh(
      pierBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.benchWood?.map ?? null,
        roughness: 0.82,
        side: THREE.DoubleSide,
      })
    );
    pierMesh.castShadow = true;
    pierMesh.receiveShadow = true;
    group.add(pierMesh);
  }
  buildPedalBoats(group, lakeY);

  // Lakeside reed clusters (trstina) along natural shoreline edges
  if (lakePoly.length >= 20) {
    const reedGeo = new THREE.ConeGeometry(0.14, 1.65, 5);
    reedGeo.translate(0, 0.82, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x5c773e, roughness: 0.92 });
    const reedPts = [];
    for (let i = 0; i < lakePoly.length; i += 2) {
      const [rx, rz] = lakePoly[i];
      // Leave the central resort swimming beach clear of dense reeds
      if (rx > -360 && rx < -40 && rz > 4070 && rz < 4170) continue;
      for (let k = 0; k < 4; k++) {
        reedPts.push([rx + Math.sin(i * 3.1 + k * 2.1) * 2.8, rz + Math.cos(i * 2.7 + k * 1.9) * 2.8, 0.75 + ((i + k) % 4) * 0.18]);
      }
    }
    if (reedPts.length) {
      const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedPts.length);
      const dummy = new THREE.Object3D();
      const rc = new THREE.Color();
      for (let i = 0; i < reedPts.length; i++) {
        const [rx, rz, sc] = reedPts[i];
        dummy.position.set(rx, lakeY - 0.15, rz);
        dummy.rotation.set(((i % 5) - 2) * 0.08, (i * 1.3) % 6.28, (((i + 2) % 5) - 2) * 0.08);
        dummy.scale.set(sc * 1.4, sc, sc * 1.4);
        dummy.updateMatrix();
        reeds.setMatrixAt(i, dummy.matrix);
        rc.setHSL(0.24 + (i % 6) * 0.012, 0.36, 0.30 + (i % 5) * 0.025);
        reeds.setColorAt(i, rc);
      }
      reeds.instanceMatrix.needsUpdate = true;
      if (reeds.instanceColor) reeds.instanceColor.needsUpdate = true;
      group.add(reeds);
    }
  }

  // 4. KÚPALISKO KURINEC — 6 REAL OSM POOLS + TEXTURED PAVER DECKS + LANE LINES + SLIDES + PAVILIONS
  const poolWaterBuf = new SimpleBuf();
  const poolDeckBuf = new SimpleBuf();
  const poolCopingBuf = new SimpleBuf();
  const poolMetalBuf = new SimpleBuf();
  const copingColor = rgb('#f2f4f6');
  const deckColor = rgb('#d4cfc2');
  const laneRopeRed = rgb('#ef4444');
  const laneRopeWhite = rgb('#f8fafc');
  const steelCol = rgb('#d8dee6');

  const umbrellaSpots = [];
  const loungerSpots = [];

  for (let pIdx = 0; pIdx < (kurinec.pools || []).length; pIdx++) {
    const pool = kurinec.pools[pIdx];
    const ring = polyAreaSigned(pool.p) > 0 ? pool.p.slice().reverse() : pool.p;
    const [x0, x1, z0, z1] = polyBBox(ring);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const py = dem.heightAt(cx, cz) + 0.24;

    // Textured stone-paver sunbathing apron around each pool
    const pad = pIdx === 5 ? 6.5 : 5.2;
    const apron = [[x0 - pad, z0 - pad], [x1 + pad, z0 - pad], [x1 + pad, z1 + pad], [x0 - pad, z1 + pad]];
    addFlatPoly(poolDeckBuf, dem, apron, 0, deckColor, py - 0.04, 3.2);

    // Sparkling turquoise/cerulean thermal water
    const wCol = pIdx === 1 ? rgb('#14b8c8') : pIdx === 5 ? rgb('#0ea5d8') : rgb('#22c3e6');
    addFlatPoly(poolWaterBuf, dem, ring, 0, wCol, py + 0.10, 4);

    // Swimming lane ropes in the 25 m lap pool (pool[0])
    if (pIdx === 0) {
      for (let lane = 1; lane <= 4; lane++) {
        const lz = z0 + ((z1 - z0) * lane) / 5;
        for (let sx = x0 + 1.2; sx < x1 - 1.5; sx += 2.4) {
          poolCopingBuf.addBox(sx + 0.6, py + 0.13, lz, 1.15, 0.08, 0.12, ((Math.floor(sx) % 2) === 0) ? laneRopeRed : laneRopeWhite);
        }
      }
    }

    // Crisp white ceramic pool coping rim + stainless steel pool ladders
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 0.1) continue;
      const nx = (-dz / L) * 0.62, nz = (dx / L) * 0.62;
      const yTop = py + 0.22, yBot = py - 0.18;
      poolCopingBuf.addQuad([ax, yTop, az], [bx, yTop, bz], [bx + nx, yTop, bz + nz], [ax + nx, yTop, az + nz],
        [0, 0], [L, 0], [L, 1], [0, 1], UP, copingColor);
      poolCopingBuf.addQuad([ax + nx, yBot, az + nz], [bx + nx, yBot, bz + nz], [bx + nx, yTop, bz + nz], [ax + nx, yTop, az + nz],
        [0, 0], [L, 0], [L, 1], [0, 1], [nx / 0.62, 0, nz / 0.62], copingColor);

      // Add stainless ladder handles on long straight pool sides
      if (L >= 10 && i % 2 === 0) {
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        for (const off of [-0.32, 0.32]) {
          const lx = mx + (dx / L) * off + nx * 0.35;
          const lz = mz + (dz / L) * off + nz * 0.35;
          poolMetalBuf.addBox(lx, yTop + 0.45, lz, 0.06, 0.90, 0.06, steelCol);
        }
      }
    }

    // Populate beach umbrellas & sun loungers neatly along the pool deck perimeter
    const uStep = 7.5;
    for (let ux = x0 - 2.0; ux <= x1 + 2.0; ux += uStep) {
      for (const uz of [z0 - 3.6, z1 + 3.6]) {
        if (umbrellaSpots.length < 75) {
          umbrellaSpots.push([ux, uz, py]);
          loungerSpots.push([ux - 1.15, uz + 0.3, py, 0]);
          loungerSpots.push([ux + 1.15, uz + 0.3, py, 0]);
        }
      }
    }
  }

  if (poolWaterBuf.idx.length) {
    const poolMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      bumpMap: rippleTex,
      bumpScale: 0.05,
      roughness: 0.07,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.3,
      side: THREE.DoubleSide,
    });
    const poolMesh = new THREE.Mesh(poolWaterBuf.toGeometry(true), poolMat);
    poolMesh.receiveShadow = true;
    group.add(poolMesh);
  }
  if (poolDeckBuf.idx.length) {
    const deckMesh = new THREE.Mesh(
      poolDeckBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: mats.sidewalk?.map ?? null,
        normalMap: mats.sidewalk?.normalMap ?? null,
        roughness: 0.78,
        side: THREE.DoubleSide,
      })
    );
    deckMesh.receiveShadow = true;
    group.add(deckMesh);
  }
  if (poolCopingBuf.idx.length) {
    const copMesh = new THREE.Mesh(
      poolCopingBuf.toGeometry(true),
      new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })
    );
    copMesh.receiveShadow = true;
    group.add(copMesh);
  }
  if (poolMetalBuf.idx.length) {
    group.add(new THREE.Mesh(poolMetalBuf.toGeometry(true), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.25, metalness: 0.85 })));
  }

  // Iconic Kurinec Aquapark structures:
  // A) 5-lane rainbow Kamikaze wave slide dropping toward pool[2] & pool[1]
  buildFiveLaneSlideComplex(group, dem, -212, 4050, 0.14);
  // B) Two steel-truss spiral toboggans (golden-yellow & royal-blue)
  buildSpiralToboggan(group, dem, -195, 4046, 9.6, 3.6, 1.35, 0.5, 0xf59e0b);
  buildSpiralToboggan(group, dem, -228, 4064, 8.0, 3.1, 1.20, 2.1, 0x2563eb);
  // C) Welcome Gate, Ticket Pavilion, 2 Lakeside/Poolside Buffet Pergolas, Lifeguard Tower, Changing Cabins
  buildWelcomeGate(group, dem, -214, 3966, 0.08);
  buildResortPavilion(group, dem, mats, -225, 3982, 8.6, 4.8, 0.08, 'POKLADŇA · KÚPALISKO', 'VSTUP • INFORMÁCIE • ŠATNE', '#374151');
  buildResortPavilion(group, dem, mats, -162, 4028, 9.5, 5.2, -0.35, 'BUFET WAKA · KURINEC', 'LANGOŠE • KOFOLA • ZMRZLINA • GRILL', '#7c2d12');
  buildResortPavilion(group, dem, mats, -272, 4028, 8.8, 4.8, 0.22, 'ZELENÁ VODA · BAR', 'PIZZÉRIA • NÁPOJE • TERASA', '#6b3e26');
  buildLifeguardTower(group, dem, -272, 4080, 0.4);
  buildChangingCabins(group, dem, mats, -172, 3992, 6, 0.05);
  buildChangingCabins(group, dem, mats, -264, 4094, 5, -0.18);

  // Instanced beach umbrellas & sun loungers across the aquapark decks & beach
  if (umbrellaSpots.length) {
    const poleGeo = new THREE.CylinderGeometry(0.04, 0.045, 2.35, 6);
    poleGeo.translate(0, 1.18, 0);
    const capGeo = new THREE.ConeGeometry(1.55, 0.48, 8);
    capGeo.translate(0, 2.32, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 }), umbrellaSpots.length);
    const capInst = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }), umbrellaSpots.length);
    const uCols = [0x0ea5e9, 0xf59e0b, 0xef4444, 0x10b981, 0xf8fafc, 0x14b8a6];
    const dummy = new THREE.Object3D();
    const cTmp = new THREE.Color();
    for (let i = 0; i < umbrellaSpots.length; i++) {
      const [ux, uz, uy] = umbrellaSpots[i];
      dummy.position.set(ux, uy, uz);
      dummy.rotation.set(0, (i * 0.7) % 6.28, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      capInst.setMatrixAt(i, dummy.matrix);
      cTmp.setHex(uCols[i % uCols.length]);
      capInst.setColorAt(i, cTmp);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
    capInst.castShadow = true;
    group.add(poleInst, capInst);
  }
  if (loungerSpots.length) {
    const lgGeo = new THREE.BoxGeometry(0.72, 0.24, 1.88);
    lgGeo.translate(0, 0.18, 0);
    const lgInst = new THREE.InstancedMesh(lgGeo, new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 }), loungerSpots.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < loungerSpots.length; i++) {
      const [lx, lz, ly, rot] = loungerSpots[i];
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lgInst.setMatrixAt(i, dummy.matrix);
    }
    lgInst.instanceMatrix.needsUpdate = true;
    group.add(lgInst);
  }

  // 5. 286 REAL OSM COTTAGES (CHATKY) & PENSIONS — ARCHITECTURAL DETAIL (NO FLAT TOY BOXES!)
  const plinthBuf = new SimpleBuf();
  const plasterWallBuf = new SimpleBuf();
  const timberWallBuf = new SimpleBuf();
  const roofTerraBuf = new SimpleBuf();
  const roofSlateBuf = new SimpleBuf();
  const glassBuf = new SimpleBuf();
  const trimBuf = new SimpleBuf();

  const plasterPalette = [
    rgb('#efe9dc'), // warm village cream
    rgb('#e6dcc6'), // sand plaster
    rgb('#f3f1eb'), // crisp alpine white
    rgb('#e2cba2'), // sunlit ochre
    rgb('#cad6c4'), // soft cottage sage
    rgb('#e4c0ae'), // warm peach plaster
  ];
  const timberPalette = [
    rgb('#b58556'), // natural spruce cabin
    rgb('#8e613b'), // oiled chalet timber
    rgb('#c99d6e'), // honey pine log
  ];
  const terraPalette = [rgb('#c4583c'), rgb('#a84632'), rgb('#8f3929')];
  const slatePalette = [rgb('#555d68'), rgb('#3d5e48'), rgb('#5c463c')];

  const plinthTint = rgb('#8a857c');
  const frameWhite = rgb('#f4f4f2');
  const sillDark = rgb('#3a4048');
  const doorWood = rgb('#5b3a24');
  const canopyDark = rgb('#343a42');
  const stepStone = rgb('#aba79e');
  const brickChimney = rgb('#8e4838');

  const cottageBoxes = [];
  for (let cIdx = 0; cIdx < (kurinec.cottages || []).length; cIdx++) {
    const c = kurinec.cottages[cIdx];
    const ring = polyAreaSigned(c.p) > 0 ? c.p.slice().reverse() : c.p;
    if (ring.length < 3) continue;
    const [x0, x1, z0, z1] = polyBBox(ring);
    cottageBoxes.push([x0 - 2.5, x1 + 2.5, z0 - 2.5, z1 + 2.5]);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const yBase = dem.heightAt(cx, cz) - 0.85;
    const yGround = dem.heightAt(cx, cz) + 0.14;
    const h = c.h || 3.4;
    const yTop = yGround + h;

    const isTimber = c.t === 'cabin' && (cIdx % 3 !== 0);
    const wBuf = isTimber ? timberWallBuf : plasterWallBuf;
    const wRgb = isTimber ? timberPalette[cIdx % timberPalette.length] : plasterPalette[cIdx % plasterPalette.length];
    const useTerra = (cIdx % 5) < 3;
    const rBuf = useTerra ? roofTerraBuf : roofSlateBuf;
    const rRgb = useTerra ? terraPalette[cIdx % terraPalette.length] : slatePalette[cIdx % slatePalette.length];

    if (colliderGrid?.addPolygon) colliderGrid.addPolygon(ring);

    // Find primary facade edge (longest wall)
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
      const tx = dx / L, tz = dz / L;
      const nx = -tz, nz = tx;
      const n = [nx, 0, nz];
      const yPlinth = yGround + 0.46;

      // Stone plinth + textured plaster/timber wall + eave fascia trim
      plinthBuf.addQuad([ax, yBase, az], [bx, yBase, bz], [bx, yPlinth, bz], [ax, yPlinth, az],
        [0, 0], [L / 2.6, 0], [L / 2.6, 0.35], [0, 0.35], n, plinthTint);
      wBuf.addQuad([ax, yPlinth, az], [bx, yPlinth, bz], [bx, yTop, bz], [ax, yTop, az],
        [0, 0], [L / 3.2, 0], [L / 3.2, h / 3.2], [0, h / 3.2], n, wRgb);
      trimBuf.addQuad([ax + nx * 0.04, yTop - 0.12, az + nz * 0.04], [bx + nx * 0.04, yTop - 0.12, bz + nz * 0.04],
        [bx + nx * 0.04, yTop + 0.02, bz + nz * 0.04], [ax + nx * 0.04, yTop + 0.02, az + nz * 0.04],
        [0, 0], [L, 0], [L, 1], [0, 1], n, sillDark);

      // Detailed framed windows with sills & mullions + porch door with canopy, steps & walkway
      if (L >= 2.5) {
        const floors = h >= 5.2 ? 2 : 1;
        const count = Math.max(1, Math.min(6, Math.floor(L / 2.55)));
        const step = L / count;
        for (let fl = 0; fl < floors; fl++) {
          const wy0 = yGround + (fl === 0 ? 1.08 : 3.72);
          const wy1 = Math.min(yTop - 0.35, wy0 + 1.24);
          if (wy1 - wy0 < 0.5) continue;
          for (let j = 0; j < count; j++) {
            const u = (j + 0.5) * step;
            const px = ax + tx * u, pz = az + tz * u;
            if (i === bestEdge && fl === 0 && j === Math.floor(count / 2)) {
              // Wooden cottage entrance door with outer frame, canopy, doorstep & garden walkway
              const dw = 0.50;
              const yD0 = yGround + 0.04, yD1 = yGround + 2.12;
              trimBuf.addQuad(
                [px - tx * (dw + 0.07) + nx * 0.03, yD0, pz - tz * (dw + 0.07) + nz * 0.03],
                [px + tx * (dw + 0.07) + nx * 0.03, yD0, pz + tz * (dw + 0.07) + nz * 0.03],
                [px + tx * (dw + 0.07) + nx * 0.03, yD1 + 0.07, pz + tz * (dw + 0.07) + nz * 0.03],
                [px - tx * (dw + 0.07) + nx * 0.03, yD1 + 0.07, pz - tz * (dw + 0.07) + nz * 0.03],
                [0, 0], [1, 0], [1, 1], [0, 1], n, frameWhite
              );
              trimBuf.addQuad(
                [px - tx * dw + nx * 0.055, yD0, pz - tz * dw + nz * 0.055],
                [px + tx * dw + nx * 0.055, yD0, pz + tz * dw + nz * 0.055],
                [px + tx * dw + nx * 0.055, yD1, pz + tz * dw + nz * 0.055],
                [px - tx * dw + nx * 0.055, yD1, pz - tz * dw + nz * 0.055],
                [0, 0], [1, 0], [1, 1], [0, 1], n, doorWood
              );
              // Small glazed door pane
              glassBuf.addQuad(
                [px - tx * 0.28 + nx * 0.07, yD0 + 1.05, pz - tz * 0.28 + nz * 0.07],
                [px + tx * 0.28 + nx * 0.07, yD0 + 1.05, pz + tz * 0.28 + nz * 0.07],
                [px + tx * 0.28 + nx * 0.07, yD1 - 0.22, pz + tz * 0.28 + nz * 0.07],
                [px - tx * 0.28 + nx * 0.07, yD1 - 0.22, pz - tz * 0.28 + nz * 0.07],
                [0, 0], [1, 0], [1, 1], [0, 1], n
              );
              // Entrance overhang canopy & concrete doorstep + garden walkway
              const rotE = Math.atan2(nx, nz);
              trimBuf.addBox(px + nx * 0.45, yD1 + 0.14, pz + nz * 0.45, 1.65, 0.11, 0.90, canopyDark, rotE);
              trimBuf.addBox(px + nx * 0.42, yGround - 0.04, pz + nz * 0.42, 1.48, 0.24, 0.84, stepStone, rotE);
              const wY0 = dem.heightAt(px + nx * 0.9, pz + nz * 0.9) + 0.05;
              const wY1 = dem.heightAt(px + nx * 3.1, pz + nz * 3.1) + 0.05;
              trimBuf.addQuad(
                [px - tx * 0.56 + nx * 0.84, wY0, pz - tz * 0.56 + nz * 0.84],
                [px + tx * 0.56 + nx * 0.84, wY0, pz + tz * 0.56 + nz * 0.84],
                [px + tx * 0.56 + nx * 3.10, wY1, pz + tz * 0.56 + nz * 3.10],
                [px - tx * 0.56 + nx * 3.10, wY1, pz - tz * 0.56 + nz * 3.10],
                [0, 0], [1, 0], [1, 1], [0, 1], UP, stepStone
              );
            } else {
              // Framed reflective residential window + center mullion + projecting dark sill
              const ww = Math.min(0.62, step * 0.28);
              const fw = 0.07;
              trimBuf.addQuad(
                [px - tx * (ww + fw) + nx * 0.03, wy0 - fw, pz - tz * (ww + fw) + nz * 0.03],
                [px + tx * (ww + fw) + nx * 0.03, wy0 - fw, pz + tz * (ww + fw) + nz * 0.03],
                [px + tx * (ww + fw) + nx * 0.03, wy1 + fw, pz + tz * (ww + fw) + nz * 0.03],
                [px - tx * (ww + fw) + nx * 0.03, wy1 + fw, pz - tz * (ww + fw) + nz * 0.03],
                [0, 0], [1, 0], [1, 1], [0, 1], n, frameWhite
              );
              glassBuf.addQuad(
                [px - tx * ww + nx * 0.052, wy0, pz - tz * ww + nz * 0.052],
                [px + tx * ww + nx * 0.052, wy0, pz + tz * ww + nz * 0.052],
                [px + tx * ww + nx * 0.052, wy1, pz + tz * ww + nz * 0.052],
                [px - tx * ww + nx * 0.052, wy1, pz - tz * ww + nz * 0.052],
                [0, 0], [1, 0], [1, 1], [0, 1], n
              );
              // Vertical center mullion & dark sill
              trimBuf.addQuad(
                [px - tx * 0.03 + nx * 0.068, wy0, pz - tz * 0.03 + nz * 0.068],
                [px + tx * 0.03 + nx * 0.068, wy0, pz + tz * 0.03 + nz * 0.068],
                [px + tx * 0.03 + nx * 0.068, wy1, pz + tz * 0.03 + nz * 0.068],
                [px - tx * 0.03 + nx * 0.068, wy1, pz - tz * 0.03 + nz * 0.068],
                [0, 0], [1, 0], [1, 1], [0, 1], n, frameWhite
              );
              trimBuf.addQuad(
                [px - tx * (ww + 0.11) + nx * 0.075, wy0 - 0.11, pz - tz * (ww + 0.11) + nz * 0.075],
                [px + tx * (ww + 0.11) + nx * 0.075, wy0 - 0.11, pz + tz * (ww + 0.11) + nz * 0.075],
                [px + tx * (ww + 0.11) + nx * 0.075, wy0 - 0.04, pz + tz * (ww + 0.11) + nz * 0.075],
                [px - tx * (ww + 0.11) + nx * 0.075, wy0 - 0.04, pz - tz * (ww + 0.11) + nz * 0.075],
                [0, 0], [1, 0], [1, 1], [0, 1], n, sillDark
              );
            }
          }
        }
      }
    }

    // Overhanging pitched roof (ridge along long axis for 4-corner cottages, hip for polygons) + brick chimney
    const span = Math.min(x1 - x0, z1 - z0);
    const rise = Math.max(1.55, Math.min(3.6, span * (c.t === 'cabin' ? 0.44 : 0.34)));
    const apex = [cx, yTop + rise, cz];
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const da = Math.hypot(ax - cx, az - cz) || 1;
      const db = Math.hypot(bx - cx, bz - cz) || 1;
      // Realistic 0.38 m roof eave overhang
      const exA = ax + ((ax - cx) / da) * 0.38, ezA = az + ((az - cz) / da) * 0.38;
      const exB = bx + ((bx - cx) / db) * 0.38, ezB = bz + ((bz - cz) / db) * 0.38;
      const vA = [exA, yTop - 0.08, ezA], vB = [exB, yTop - 0.08, ezB];
      const ux = vB[0] - vA[0], uy = vB[1] - vA[1], uz = vB[2] - vA[2];
      const vx = apex[0] - vA[0], vy = apex[1] - vA[1], vz = apex[2] - vA[2];
      let rnx = uy * vz - uz * vy, rny = uz * vx - ux * vz, rnz = ux * vy - uy * vx;
      const rl = Math.hypot(rnx, rny, rnz) || 1;
      if (rny < 0) { rnx = -rnx; rny = -rny; rnz = -rnz; }
      const rn = [rnx / rl, rny / rl, rnz / rl];
      const edgeL = Math.hypot(exB - exA, ezB - ezA);
      const slopeL = Math.hypot(Math.hypot((exA + exB) * 0.5 - cx, (ezA + ezB) * 0.5 - cz), rise);
      if ((uy * vz - uz * vy) * rnx + (uz * vx - ux * vz) * rny + (ux * vy - uy * vx) * rnz >= 0) {
        rBuf.addTri(vA, vB, apex, [0, 0], [edgeL / 2.6, 0], [edgeL / 5.2, slopeL / 2.6], rn, rRgb);
      } else {
        rBuf.addTri(vB, vA, apex, [0, 0], [edgeL / 2.6, 0], [edgeL / 5.2, slopeL / 2.6], rn, rRgb);
      }
    }
    // Brick cottage chimney rising past the roof ridge
    if (cIdx % 2 === 0) {
      trimBuf.addBox(cx + (x1 - x0) * 0.14, yTop + rise * 0.72 + 0.55, cz, 0.56, 1.35, 0.56, brickChimney);
      trimBuf.addBox(cx + (x1 - x0) * 0.14, yTop + rise * 0.72 + 1.25, cz, 0.68, 0.10, 0.68, sillDark);
    }
  }

  const addMesh = (buf, mat, shadow = true) => {
    if (!buf.idx.length) return;
    const m = new THREE.Mesh(buf.toGeometry(true), mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    group.add(m);
  };
  addMesh(plinthBuf, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: mats.plinthArch?.map ?? null, roughness: 0.92 }), false);
  addMesh(plasterWallBuf, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: mats.plasterClean?.map ?? null, roughness: 0.85 }));
  addMesh(timberWallBuf, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: mats.benchWood?.map ?? null, roughness: 0.84 }));
  addMesh(roofTerraBuf, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: mats.roofTerra?.map ?? null, normalMap: mats.roofTerra?.normalMap ?? null, roughness: 0.74 }));
  addMesh(roofSlateBuf, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: mats.roofSlate?.map ?? null, roughness: 0.72 }));
  addMesh(trimBuf, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.65 }), false);
  if (glassBuf.idx.length) {
    const gMat = mats.winGlassModern ?? new THREE.MeshStandardMaterial({ color: 0x3b607a, roughness: 0.14, metalness: 0.55 });
    group.add(new THREE.Mesh(glassBuf.toGeometry(false), gMat));
  }

  // 6. RESORT STREET LAMPS ALONG ACCESS ROAD & LAKESIDE PROMENADE
  const lampPts = [];
  for (const r of kurinec.roads || []) {
    if ((r.t || '') !== 'unclassified' && (r.t || '') !== 'residential') continue;
    let acc = 0;
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1];
      if (Math.max(az, bz) < 3550) continue;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 2) continue;
      const nx = -dz / L, nz = dx / L;
      for (let d = 0; d < L; d += 34) {
        acc += 34;
        if (lampPts.length >= 65) break;
        const t = d / L;
        lampPts.push([ax + dx * t + nx * 4.2, az + dz * t + nz * 4.2]);
      }
    }
  }
  if (lampPts.length) {
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.10, 5.4, 6);
    poleGeo.translate(0, 2.7, 0);
    const bulbGeo = new THREE.SphereGeometry(0.22, 8, 6);
    bulbGeo.translate(0, 5.45, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, mats.streetPole ?? new THREE.MeshStandardMaterial({ color: 0x2a3038 }), lampPts.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, mats.streetLampBulb ?? new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffdfa0, emissiveIntensity: 0.4 }), lampPts.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lampPts.length; i++) {
      const [lx, lz] = lampPts[i];
      dummy.position.set(lx, dem.heightAt(lx, lz), lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst, bulbInst);
  }

  // 7. PHOTOREALISTIC MULTI-LAYER FOLIAGE TREES (mats.treeLeafCard + mats.treeBark — ZERO CARTOON SPHERES!)
  const roadSegs = [];
  for (const r of kurinec.roads || []) {
    for (let i = 0; i < r.p.length - 1; i++) roadSegs.push([r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1]]);
  }
  for (const cw of kurinec.cycleways || []) {
    for (let i = 0; i < cw.p.length - 1; i++) roadSegs.push([cw.p[i][0], cw.p[i][1], cw.p[i + 1][0], cw.p[i + 1][1]]);
  }
  const poolBoxes = (kurinec.pools || []).map(p => {
    const [x0, x1, z0, z1] = polyBBox(p.p);
    return [x0 - 11, x1 + 11, z0 - 11, z1 + 11];
  });
  const parkBoxes = (kurinec.parkings || []).map(p => {
    const [x0, x1, z0, z1] = polyBBox(p);
    return [x0 - 3, x1 + 3, z0 - 3, z1 + 3];
  });

  function isClearForTree(x, z) {
    if (x >= lakeBox[0] - 8 && x <= lakeBox[1] + 8 && z >= lakeBox[2] - 8 && z <= lakeBox[3] + 8) {
      if (pointInPoly(x, z, lakePoly)) return false;
    }
    // Keep aquapark main entrance & buffet plazas clear
    if (x >= -285 && x <= -150 && z >= 3955 && z <= 4065) return false;
    for (const [x0, x1, z0, z1] of poolBoxes) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
    for (const [x0, x1, z0, z1] of parkBoxes) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
    for (const [x0, x1, z0, z1] of cottageBoxes) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return false;
    for (const [ax, az, bx, bz] of roadSegs) {
      if (distToSegSq(x, z, ax, az, bx, bz) < 42) return false;
    }
    return true;
  }

  let seed = 90241;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const treeList = [];

  // A) Scenic sunlit tree avenue along the red cycleway from Včelinec to Kurinec
  for (const cw of kurinec.cycleways || []) {
    let distAcc = 0;
    for (let i = 0; i < cw.p.length - 1; i++) {
      const [ax, az] = cw.p[i], [bx, bz] = cw.p[i + 1];
      if (Math.max(az, bz) < 2220) continue;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      if (L < 1) continue;
      const nx = -dz / L, nz = dx / L;
      for (let d = 0; d < L; d += 24) {
        distAcc += 24;
        const t = d / L;
        const side = (Math.floor(distAcc / 24) % 2 === 0) ? 1 : -1;
        const tx = ax + dx * t + nx * side * (8.5 + rand() * 3.5);
        const tz = az + dz * t + nz * side * (8.5 + rand() * 3.5);
        if (isClearForTree(tx, tz)) treeList.push([tx, tz, 8.2 + rand() * 4.2, 0.9 + rand() * 0.28]);
      }
    }
  }

  // B) Lakeside groves, cottage-area shade trees & Kurinský les
  for (let k = 0; k < 2400; k++) {
    const x = -1150 + rand() * 1750;
    const z = 3450 + rand() * 1280;
    if (treeList.length >= 1150) break;
    if (isClearForTree(x, z)) {
      const tall = forestPolys.some(fp => pointInPoly(x, z, fp)) ? 10.5 + rand() * 5.0 : 7.5 + rand() * 4.8;
      treeList.push([x, z, tall, 0.85 + rand() * 0.35]);
    }
  }

  if (treeList.length) {
    const CARDS_PER_TREE = 8;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.30, 1.0, 7);
    trunkGeo.translate(0, 0.5, 0);
    const trunkMat = mats.treeBark ?? new THREE.MeshStandardMaterial({ color: 0x6b533e, roughness: 0.94 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeList.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const cardGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const leafMat = mats.treeLeafCard ?? new THREE.MeshStandardMaterial({ color: 0x4b7a3d, side: THREE.DoubleSide, roughness: 0.78 });
    const leafInst = new THREE.InstancedMesh(cardGeo, leafMat, treeList.length * CARDS_PER_TREE);
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const leafColor = new THREE.Color();
    const leafPalette = [0xe7eece, 0xd4e1ce, 0xf2ecc4, 0xc8d8b6, 0xd4e2c2];

    let cardIdx = 0;
    for (let i = 0; i < treeList.length; i++) {
      const [tx, tz, th, width] = treeList[i];
      const ty = dem.heightAt(tx, tz) - 0.15;
      const trunkH = th * 0.46;

      dummy.position.set(tx, ty, tz);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.set(th / 9.5, trunkH, th / 9.5);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      const crownY = ty + trunkH + th * 0.24;
      const crownR = th * 0.38 * width;
      for (let c = 0; c < CARDS_PER_TREE; c++) {
        const layer = c < 4 ? 0 : c < 7 ? 1 : 2;
        const ang = (c / (layer === 0 ? 4 : 3)) * Math.PI * 2 + layer * 0.72 + (rand() - 0.5) * 0.35;
        const rad = layer === 2 ? crownR * 0.14 : crownR * (layer === 0 ? 0.44 : 0.30);
        const dy = layer === 0 ? -crownR * 0.12 : layer === 1 ? crownR * 0.24 : crownR * 0.52;
        const cardScale = crownR * (layer === 2 ? 1.65 : 1.82) * (0.90 + rand() * 0.20);

        dummy.position.set(tx + Math.cos(ang) * rad, crownY + dy, tz + Math.sin(ang) * rad);
        dummy.rotation.set(
          (layer === 2 ? 0.85 : layer === 1 ? 0.46 : 0.32) + (rand() - 0.5) * 0.22,
          ang + Math.PI * 0.5 + (rand() - 0.5) * 0.35,
          (rand() - 0.5) * 0.28
        );
        dummy.scale.set(cardScale, cardScale, 1);
        dummy.updateMatrix();
        leafInst.setMatrixAt(cardIdx, dummy.matrix);
        leafColor.setHex(leafPalette[(i + c) % leafPalette.length]);
        if (layer === 2) leafColor.multiplyScalar(1.14);
        else if (layer === 0) leafColor.multiplyScalar(0.86);
        leafInst.setColorAt(cardIdx, leafColor);
        cardIdx++;
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, leafInst);
  }

  cityRoot.add(group);
  return group;
}
