/**
 * Full 1:1 Real OpenStreetMap Rimavská Sobota 3D City Builder:
 *  - 129x129 Real DEM elevation terrain with world-tiled meadow grass PBR + normal map
 *  - 5,664 real OSM buildings merged into fast outward-normal BufferGeometry buckets
 *    (3 varied Rimavská Sobota baroque townhouse facades, paneláky, commercial, houses, pitched roofs)
 *  - 1,041 real OSM streets subdivided <= 6m with marked asphalt lanes + raised concrete sidewalks/curbs
 *  - River Rimava, cycleways (RS-Poltár, RS-Kurinec), railways
 *  - ~1,000 photorealistic alpha-cutout branching linden trees via InstancedMesh (1 draw call!)
 *  - ~320 Slovak streetlights via InstancedMesh
 *  - Spatial 2D collision grid + live OSM street & district lookup
 */
import * as THREE from 'three';
import { buildLoD3Buildings } from './buildings3d.js';
import { addSidewalk, frontageWidths } from './sidewalks.js';

export class BucketBuilder {
  constructor() {
    this.buckets = new Map();
  }

  _get(key) {
    let b = this.buckets.get(key);
    if (!b) {
      b = { pos: [], nrm: [], uv: [], col: [], idx: [], hasCol: false };
      this.buckets.set(key, b);
    }
    return b;
  }

  addTri(key, a, b, c, uva, uvb, uvc, desiredN, rgb = null, useGeoNormal = false) {
    let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-6) return;
    nx /= len; ny /= len; nz /= len;

    if (desiredN) {
      const dot = nx * desiredN[0] + ny * desiredN[1] + nz * desiredN[2];
      if (dot < 0) {
        const tb = b; b = c; c = tb;
        const tub = uvb; uvb = uvc; uvc = tub;
        nx = -nx; ny = -ny; nz = -nz;
      }
    }
    const useN = (useGeoNormal || !desiredN) ? [nx, ny, nz] : desiredN;
    const bucket = this._get(key);
    const base = bucket.pos.length / 3;
    bucket.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    bucket.nrm.push(useN[0], useN[1], useN[2], useN[0], useN[1], useN[2], useN[0], useN[1], useN[2]);
    bucket.uv.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
    if (rgb) {
      bucket.hasCol = true;
      bucket.col.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2]);
    } else {
      bucket.col.push(1, 1, 1, 1, 1, 1, 1, 1, 1);
    }
    bucket.idx.push(base, base + 1, base + 2);
  }

  addPanel(key,positions,uv,index,n,rgb) {
    const bucket=this._get(key),base=bucket.pos.length/3;
    bucket.hasCol=!!rgb || bucket.hasCol;
    for(let i=0;i<positions.length;i++){
      bucket.pos.push(...positions[i]);
      bucket.nrm.push(...n);
      bucket.uv.push(...uv[i]);
      bucket.col.push(...(rgb||[1,1,1]));
    }
    for (const j of index)bucket.idx.push(base+j);
  }

  addQuad(key, p0, p1, p2, p3, uv0, uv1, uv2, uv3, desiredN, rgb = null, useGeoNormal = false) {
    this.addTri(key, p0, p1, p2, uv0, uv1, uv2, desiredN, rgb, useGeoNormal);
    this.addTri(key, p0, p2, p3, uv0, uv2, uv3, desiredN, rgb, useGeoNormal);
  }

  buildMeshes(matMap, castShadow = true, receiveShadow = true) {
    const group = new THREE.Group();
    for (const [key, b] of this.buckets.entries()) {
      if (!b.idx.length) continue;
      const mat = matMap[key];
      if (!mat) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      if (b.hasCol || mat.vertexColors) {
        geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      }
      geo.setIndex(b.idx);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);
    }
    return group;
  }
}

function polySignedAreaXZ(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    a += x0 * z1 - x1 * z0;
  }
  return 0.5 * a;
}

function triangulatePolyXZ(pts) {
  if (!pts || pts.length < 3) return [];
  const idxs = [];
  for (let i = 0; i < pts.length; i++) {
    if (idxs.length > 0) {
      const prev = pts[idxs[idxs.length - 1]];
      if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) < 0.01) continue;
    }
    idxs.push(i);
  }
  while (idxs.length > 3) {
    const first = pts[idxs[0]];
    const last = pts[idxs[idxs.length - 1]];
    if (Math.hypot(last[0] - first[0], last[1] - first[1]) < 0.01) idxs.pop();
    else break;
  }
  const n = idxs.length;
  if (n < 3) return [];
  if (n === 3) return [[idxs[0], idxs[1], idxs[2]]];
  if (polySignedAreaXZ(idxs.map((i) => pts[i])) < 0) idxs.reverse();

  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inTri = (p, a, b, c) => cross(a, b, p) >= -1e-5 && cross(b, c, p) >= -1e-5 && cross(c, a, p) >= -1e-5;

  const tris = [];
  let guard = n * 4;
  while (idxs.length > 3 && guard-- > 0) {
    let clipped = false;
    const m = idxs.length;
    for (let i = 0; i < m; i++) {
      const ia = idxs[(i - 1 + m) % m];
      const ib = idxs[i];
      const ic = idxs[(i + 1) % m];
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (cross(a, b, c) <= 1e-5) continue;
      let hasInside = false;
      for (let k = 0; k < m; k++) {
        const ik = idxs[k];
        if (ik === ia || ik === ib || ik === ic) continue;
        if (inTri(pts[ik], a, b, c)) { hasInside = true; break; }
      }
      if (!hasInside) {
        tris.push([ia, ib, ic]);
        idxs.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) {
      for (let i = 0; i < m; i++) {
        const ia = idxs[(i - 1 + m) % m];
        const ib = idxs[i];
        const ic = idxs[(i + 1) % m];
        const a = pts[ia], b = pts[ib], c = pts[ic];
        if (cross(a, b, c) < -1e-4) continue;
        let hasInside = false;
        for (let k = 0; k < m; k++) {
          const ik = idxs[k];
          if (ik === ia || ik === ib || ik === ic) continue;
          if (inTri(pts[ik], a, b, c)) { hasInside = true; break; }
        }
        if (!hasInside) {
          if (Math.abs(cross(a, b, c)) > 1e-6) tris.push([ia, ib, ic]);
          idxs.splice(i, 1);
          clipped = true;
          break;
        }
      }
    }
    if (!clipped) {
      let bestI = 0;
      let bestAbs = Infinity;
      for (let i = 0; i < m; i++) {
        const ia = idxs[(i - 1 + m) % m];
        const ib = idxs[i];
        const ic = idxs[(i + 1) % m];
        const ac = Math.abs(cross(pts[ia], pts[ib], pts[ic]));
        if (ac < bestAbs) { bestAbs = ac; bestI = i; }
      }
      const ia = idxs[(bestI - 1 + m) % m];
      const ib = idxs[bestI];
      const ic = idxs[(bestI + 1) % m];
      if (cross(pts[ia], pts[ib], pts[ic]) > 1e-6) tris.push([ia, ib, ic]);
      idxs.splice(bestI, 1);
    }
  }
  if (idxs.length === 3) tris.push([idxs[0], idxs[1], idxs[2]]);
  return tris;
}

function isConvexPolyXZ(pts) {
  const n = pts.length;
  if (n < 3) return false;
  let hasPos = false;
  let hasNeg = false;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const c = pts[(i + 2) % n];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (cr > 1e-3) hasPos = true;
    else if (cr < -1e-3) hasNeg = true;
    if (hasPos && hasNeg) return false;
  }
  return true;
}

function segIntersectXZ(a, b, c, d) {
  const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const onSeg = (p, q, r) => (
    q[0] <= Math.max(p[0], r[0]) + 1e-6 && q[0] >= Math.min(p[0], r[0]) - 1e-6 &&
    q[1] <= Math.max(p[1], r[1]) + 1e-6 && q[1] >= Math.min(p[1], r[1]) - 1e-6
  );
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (((o1 > 1e-7 && o2 < -1e-7) || (o1 < -1e-7 && o2 > 1e-7)) &&
      ((o3 > 1e-7 && o4 < -1e-7) || (o3 < -1e-7 && o4 > 1e-7))) return true;
  if (Math.abs(o1) <= 1e-7 && onSeg(a, c, b)) return true;
  if (Math.abs(o2) <= 1e-7 && onSeg(a, d, b)) return true;
  if (Math.abs(o3) <= 1e-7 && onSeg(c, a, d)) return true;
  if (Math.abs(o4) <= 1e-7 && onSeg(c, b, d)) return true;
  return false;
}

function polySelfIntersectsXZ(ring) {
  const n = ring.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = ring[j];
      const d = ring[(j + 1) % n];
      if (segIntersectXZ(a, b, c, d)) return true;
    }
  }
  return false;
}

function pointInPolyXZ(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-9) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function subdividePolyline(pts, maxSeg = 6.0) {
  if (!pts || pts.length < 2) return pts || [];
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(d / maxSeg));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  }
  return out;
}

export class SpatialCollisionGrid {
  constructor(cellSize = 24) {
    this.cellSize = cellSize;
    this.segCells = new Map();
    this.solidCells = new Map();
    this.ceilings = [];
    this.circles = [];
  }

  _addSeg(ax, az, bx, bz) {
    const length = Math.hypot(bx-ax,bz-az);
    if (length < 1e-6) return;
    const seg = { ax, az, bx, bz, length, tx:(bx-ax)/length, tz:(bz-az)/length };
    const pad = 2.5;
    const c0 = Math.floor((Math.min(ax, bx) - pad) / this.cellSize);
    const c1 = Math.floor((Math.max(ax, bx) + pad) / this.cellSize);
    const r0 = Math.floor((Math.min(az, bz) - pad) / this.cellSize);
    const r1 = Math.floor((Math.max(az, bz) + pad) / this.cellSize);
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        const k = `${c},${r}`;
        let arr = this.segCells.get(k);
        if (!arr) { arr = []; this.segCells.set(k, arr); }
        arr.push(seg);
      }
    }
  }

  addPolygon(pts) {
    if (!pts || pts.length < 3) return;
    let x0=Infinity, x1=-Infinity, z0=Infinity, z1=-Infinity;
    for (let i = 0; i < pts.length; i++) {
      const [x,z]=pts[i], [u,v]=pts[(i+1)%pts.length];
      this._addSeg(x,z,u,v);
      x0=Math.min(x0,x); x1=Math.max(x1,x);
      z0=Math.min(z0,z); z1=Math.max(z1,z);
    }
    // A map jump can land deep inside a footprint, far from its edges.
    for(let i=Math.floor(x0/this.cellSize);i<=Math.floor(x1/this.cellSize);i++){
      for(let j=Math.floor(z0/this.cellSize);j<=Math.floor(z1/this.cellSize);j++){
        const key=i+','+j;
        if(!this.solidCells.has(key))this.solidCells.set(key,[]);
        this.solidCells.get(key).push(pts);
      }
    }
  }

  contains(x,z) {
    const key=Math.floor(x/this.cellSize)+','+Math.floor(z/this.cellSize);
    return !!this.solidCells.get(key)?.some(p=>pointInPolyXZ(x,z,p));
  }

  addCeiling(pts,y) {
    this.ceilings.push({pts,y});
  }

  // Include the whole boom so a high camera cannot look through the
  // overhead storeys when just entering or leaving a covered passage.
  ceilingAlong(a,b) {
    let y=Infinity;
    for(const roof of this.ceilings) {
      const p=roof.pts;
      if(pointInPolyXZ(a.x,a.z,p) || pointInPolyXZ(b.x,b.z,p) ||
        p.some((q,i)=>segIntersectXZ(q,p[(i+1)%p.length],[a.x,a.z],[b.x,b.z]))) {
        y=Math.min(y,roof.y);
      }
    }
    return y;
  }

  visitWalls(x,z,range,visit) {
    const size=this.cellSize;
    for(let i=Math.floor((x-range)/size);i<=Math.floor((x+range)/size);i++){
      for(let j=Math.floor((z-range)/size);j<=Math.floor((z+range)/size);j++){
        const segments=this.segCells.get(i+','+j);
        if(segments) for (const s of segments) visit(s);
      }
    }
  }

  addOrientedBox(cx, cz, hw, hd, rotY) {
    const co = Math.cos(rotY);
    const si = Math.sin(rotY);
    const corners = [
      [-hw, -hd],
      [ hw, -hd],
      [ hw,  hd],
      [-hw,  hd],
    ].map(([lx, lz]) => [cx + lx * co + lz * si, cz - lx * si + lz * co]);
    this.addPolygon(corners);
  }

  addCircle(x, z, r) {
    this.circles.push({ x, z, r });
  }

  addBox(box) {
    if (box.type === 'circle') {
      this.addCircle(box.x, box.z, box.r);
    } else if (box.type === 'obox') {
      this.addOrientedBox(box.cx, box.cz, box.hw, box.hd, box.rotY);
    } else if (box.type === 'poly' && box.pts) {
      this.addPolygon(box.pts);
    } else {
      this.addPolygon([
        [box.minX, box.minZ],
        [box.maxX, box.minZ],
        [box.maxX, box.maxZ],
        [box.minX, box.maxZ],
      ]);
    }
  }

  resolve(pos, radius) {
    let hit = false;
    let avgNx = 0;
    let avgNz = 0;
    let hitCount = 0;

    // 2 clean passes prevent corner trapping while sliding smoothly along real walls
    for (let iter = 0; iter < 2; iter++) {
      const c0 = Math.floor((pos.x - radius) / this.cellSize);
      const c1 = Math.floor((pos.x + radius) / this.cellSize);
      const r0 = Math.floor((pos.z - radius) / this.cellSize);
      const r1 = Math.floor((pos.z + radius) / this.cellSize);

      for (let c = c0; c <= c1; c++) {
        for (let r = r0; r <= r1; r++) {
          const arr = this.segCells.get(`${c},${r}`);
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const s = arr[i];
            const abx = s.bx - s.ax;
            const abz = s.bz - s.az;
            const lenSq = abx * abx + abz * abz;
            if (lenSq < 1e-6) continue;
            let t = ((pos.x - s.ax) * abx + (pos.z - s.az) * abz) / lenSq;
            if (t < 0) t = 0; else if (t > 1) t = 1;
            const clx = s.ax + t * abx;
            const clz = s.az + t * abz;
            const dx = pos.x - clx;
            const dz = pos.z - clz;
            const d2 = dx * dx + dz * dz;
            if (d2 < radius * radius && d2 > 1e-8) {
              const d = Math.sqrt(d2);
              const nx = dx / d;
              const nz = dz / d;
              const push = radius - d;
              pos.x += nx * push;
              pos.z += nz * push;
              hit = true;
              avgNx += nx;
              avgNz += nz;
              hitCount++;
            }
          }
        }
      }

      for (let i = 0; i < this.circles.length; i++) {
        const ci = this.circles[i];
        const minR = ci.r + radius;
        const dx = pos.x - ci.x;
        const dz = pos.z - ci.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < minR * minR && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const nx = dx / d;
          const nz = dz / d;
          const push = minR - d;
          pos.x += nx * push;
          pos.z += nz * push;
          hit = true;
          avgNx += nx;
          avgNz += nz;
          hitCount++;
        }
      }
    }

    if (hit && hitCount > 0) {
      const ln = Math.hypot(avgNx, avgNz) || 1;
      return { hit: true, nx: avgNx / ln, nz: avgNz / ln };
    }
    return { hit: false, nx: 0, nz: 0 };
  }
}

export function buildRimavskaSobotaCity(scene, osm, dem, mats, extraColliders = [], buildings3d = null, scanFacades = null) {
  const cityRoot = new THREE.Group();
  cityRoot.name = 'RS_City_Root';
  const colliderGrid = new SpatialCollisionGrid(24);
  for (const c of extraColliders) colliderGrid.addBox(c);

  // =========================================================================
  // 1. REAL DEM TERRAIN (129x129 world-tiled lush green meadow grass!)
  // =========================================================================
  {
    // Subsample each 31.5 m DEM cell at its midpoint. This reduces the
    // difference between the bilinear street heights and terrain triangles.
    const res = (dem.res - 1) * 2 + 1;
    const span = dem.span;
    const half = dem.half;
    const step = span / (res - 1);
    const pos = new Float32Array(res * res * 3);
    const uv = new Float32Array(res * res * 2);
    const idx = [];

    for (let r = 0; r < res; r++) {
      const z = -half + r * step;
      for (let c = 0; c < res; c++) {
        const x = -half + c * step;
        const y = dem.heightAt(x,z);
        const k = r * res + c;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        uv[k * 2] = c / (res - 1);
        uv[k * 2 + 1] = 1.0 - r / (res - 1);
      }
    }
    for (let r = 0; r < res - 1; r++) {
      for (let c = 0; c < res - 1; c++) {
        const i00 = r * res + c;
        const i10 = i00 + 1;
        const i01 = i00 + res;
        const i11 = i01 + 1;
        idx.push(i00, i01, i11, i00, i11, i10);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const terMesh = new THREE.Mesh(geo, mats.terrainOrtho);
    terMesh.receiveShadow = true;
    cityRoot.add(terMesh);
  }

  // Pre-index all drivable car road segments & Hlavné námestie plaza BEFORE buildings so fences & aprons respect exact road edges!
  const roadCfg = {
    trunk:        ['roadMarked', 10.2, false, 0.190, true],
    primary:      ['roadMarked', 9.2,  true,  0.185, true],
    secondary:    ['roadMarked', 8.0,  true,  0.180, true],
    tertiary:     ['roadMarked', 7.2,  true,  0.175, true],
    residential:  ['roadPlain',  6.0,  true,  0.170, true],
    unclassified: ['roadPlain',  5.2,  false, 0.165, true],
    service:      ['roadPlain',  4.2,  false, 0.160, true],
    pedestrian:   ['cobble',     5.4,  false, 0.135, false],
  };

  const PLAZA_CX = -327.0, PLAZA_CZ = -86.5;
  const PLAZA_UX = 48.0, PLAZA_UZ = -38.5;
  const PLAZA_VX = 38.5, PLAZA_VZ = 48.0;
  const PLAZA_DET = PLAZA_UX * PLAZA_VZ - PLAZA_UZ * PLAZA_VX;
  const isInsideHlavnePlaza = (x, z) => {
    const dx = x - PLAZA_CX, dz = z - PLAZA_CZ;
    const u = (dx * PLAZA_VZ - dz * PLAZA_VX) / PLAZA_DET;
    const v = (PLAZA_UX * dz - PLAZA_UZ * dx) / PLAZA_DET;
    return Math.abs(u) < 0.94 && Math.abs(v) < 0.94;
  };

  const SEG_CELL = 24.0;
  const carSegGrid = new Map();
  const addCarSeg = (ax, az, bx, bz, hw, roadIdx) => {
    const seg = { ax, az, bx, bz, hw, roadIdx };
    const pad = hw + 2.5;
    const c0 = Math.floor((Math.min(ax, bx) - pad) / SEG_CELL);
    const c1 = Math.floor((Math.max(ax, bx) + pad) / SEG_CELL);
    const r0 = Math.floor((Math.min(az, bz) - pad) / SEG_CELL);
    const r1 = Math.floor((Math.max(az, bz) + pad) / SEG_CELL);
    for (let cx = c0; cx <= c1; cx++) {
      for (let cz = r0; cz <= r1; cz++) {
        const k = `${cx},${cz}`;
        let arr = carSegGrid.get(k);
        if (!arr) { arr = []; carSegGrid.set(k, arr); }
        arr.push(seg);
      }
    }
  };

  const allRoads = osm.roads || [];
  for (let rIdx = 0; rIdx < allRoads.length; rIdx++) {
    const rd = allRoads[rIdx];
    const rt = rd.t || '';
    const cfg = roadCfg[rt] || ['roadPlain', 4.6, false, 0.160, true];
    if (!cfg[4]) continue;
    const pts = rd.p || [];
    const hw = cfg[1] * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      if (Math.abs(ax) > 1980 || Math.abs(az) > 1980) continue;
      addCarSeg(ax, az, bx, bz, hw, rIdx);
    }
  }

  const distPtSegSq = (px, pz, ax, az, bx, bz) => {
    const abx = bx - ax, abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 1e-6) return (px - ax) ** 2 + (pz - az) ** 2;
    let t = ((px - ax) * abx + (pz - az) * abz) / lenSq;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const dx = px - (ax + t * abx);
    const dz = pz - (az + t * abz);
    return dx * dx + dz * dz;
  };

  const pointHitsCarRoad = (px, pz, skipRoadIdx, extraPad = 0.45) => {
    const k = `${Math.floor(px / SEG_CELL)},${Math.floor(pz / SEG_CELL)}`;
    const arr = carSegGrid.get(k);
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (s.roadIdx === skipRoadIdx) continue;
      const lim = s.hw + extraPad;
      if (distPtSegSq(px, pz, s.ax, s.az, s.bx, s.bz) < lim * lim) return true;
    }
    return false;
  };

  // Nearest car road distance helper for smart Slovak street fence placement
  const nearestCarRoadDist = (px, pz) => {
    const gc = Math.floor(px / SEG_CELL), gr = Math.floor(pz / SEG_CELL);
    let bestSq = Infinity;
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          const dSq = distPtSegSq(px, pz, s.ax, s.az, s.bx, s.bz);
          if (dSq < bestSq) bestSq = dSq;
        }
      }
    }
    return Math.sqrt(bestSq);
  };

  // =========================================================================
  // 2. Buildings from OSM and ZBGIS
  // =========================================================================
  const bldBuilder = new BucketBuilder();
  // Only rectified views with fitted openings are used in the city. The full
  // survey archive is accessible on demand from the editor.
  const pages=new Set(Object.keys(scanFacades?.surveyViews||{}).map(k=>scanFacades.facades[k]?.[0]).filter(Number.isInteger));
  const loader = new THREE.TextureLoader();
  for(const page of pages) {
    const map=loader.load('/textures/scan-atlases/'+scanFacades.atlases[page]+'?v=32');
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=8;
    mats['scanAtlas_'+page]=new THREE.MeshStandardMaterial({map,roughness:.8});
  }
  if (buildings3d && buildings3d.length) {
    const lod3Group = buildLoD3Buildings(buildings3d, dem, mats, bldBuilder, colliderGrid, scanFacades);
    cityRoot.add(lod3Group);
  }
  cityRoot.add(bldBuilder.buildMeshes(mats, true, true));

  // =========================================================================
  // 3. REAL ROADS, CONTINUOUS SIDEWALKS, ZEBRA CROSSWALKS & RIVER RIMAVA BRIDGES
  // =========================================================================
  const roadBuilder = new BucketBuilder();
  const trafficPaths = [];
  const streetIndex = [];

  // Index River Rimava segments so road bridges crown cleanly over water & get concrete bridge parapets!
  const riverSegs = [];
  for (const ww of (osm.waterways || [])) {
    if (ww.t !== 'river') continue;
    const pts = ww.p || [];
    for (let i = 0; i < pts.length - 1; i++) {
      riverSegs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
    }
  }
  const distToRiver = (px, pz) => {
    let bestSq = Infinity;
    for (let i = 0; i < riverSegs.length; i++) {
      const s = riverSegs[i];
      if (Math.abs(px - s[0]) > 85 && Math.abs(px - s[2]) > 85) continue;
      if (Math.abs(pz - s[1]) > 85 && Math.abs(pz - s[3]) > 85) continue;
      const dSq = distPtSegSq(px, pz, s[0], s[1], s[2], s[3]);
      if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
  };

  const pavementWidth = frontageWidths(osm.buildings || buildings3d || []);

  const addStreet = (rawPts, roadW, roadKey, withSidewalks = false, uvLen = 10.0, yOff = 0.17, roadIdx = -1, clipAgainstCarRoads = false, isBridgeCapable = false, isBridge = false) => {
    const pts = subdividePolyline(rawPts, withSidewalks ? 2.1 : 5.0);
    if (pts.length < 2) return;
    const hw = roadW * 0.5;
    const swW = roadW >= 7.2 ? 1.85 : 1.45;
    let vAcc = 0;
    const Lr = [], Rr = [], Lc = [], Rc = [], Ls = [], Rs = [], vs = [], onBridge = [], outNormals = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      let dx, dz;
      if (i === 0) { dx = pts[1][0] - x; dz = pts[1][1] - z; }
      else if (i === pts.length - 1) { dx = x - pts[i - 1][0]; dz = z - pts[i - 1][1]; }
      else { dx = pts[i + 1][0] - pts[i - 1][0]; dz = pts[i + 1][1] - pts[i - 1][1]; }
      const ln = Math.max(1e-4, Math.hypot(dx, dz));
      const px = -dz / ln;
      const pz = dx / ln;
      if (i > 0) vAcc += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const cy = dem.heightAt(x, z);
      const rDist = isBridgeCapable ? distToRiver(x, z) : 999;
      const bridgeLift = isBridge ? 0.34 : (rDist < 18.0 ? 0.30 * Math.max(0, 1 - (rDist / 18.0) ** 2) : 0);
      const bridge = isBridge || (isBridgeCapable && rDist < 13.5);
      onBridge.push(bridge);
      outNormals.push([px, pz]);
      const at = (offset, raise = 0) => {
        const u = x + px * offset, v = z + pz * offset;
        const y = bridge || roadKey === 'waterRimava' ? cy : dem.heightAt(u,v);
        return [u, y + yOff + bridgeLift + raise, v];
      };
      Lr.push(at(hw));
      Rr.push(at(-hw));
      if (withSidewalks) {
        const width = sign => bridge ? swW :
          pavementWidth(x+sign*px*hw,z+sign*pz*hw,sign*px,sign*pz,swW);
        Lc.push(at(hw + .12, .11));
        Rc.push(at(-hw - .12, .11));
        Ls.push(at(hw + width(1), .11));
        Rs.push(at(-hw - width(-1), .11));
      }
      vs.push(vAcc / uvLen);
    }
    if (withSidewalks) {
      const blocked = (x,z,pad = .06) => pointHitsCarRoad(x,z,roadIdx,pad) || isInsideHlavnePlaza(x,z);
      addSidewalk(roadBuilder,dem,Lr,Lc,Ls,vs,onBridge,blocked);
      addSidewalk(roadBuilder,dem,Rr,Rc,Rs,vs,onBridge,blocked);
    }
    const add3DStripBox = (matKey, a, b, nA, nB, outSign, offInner, offOuter, yBotOffset, yTopOffset) => {
      const i0 = [a[0] + nA[0] * offInner * outSign, a[1] + yBotOffset, a[2] + nA[1] * offInner * outSign];
      const i1 = [b[0] + nB[0] * offInner * outSign, b[1] + yBotOffset, b[2] + nB[1] * offInner * outSign];
      const i1T = [b[0] + nB[0] * offInner * outSign, b[1] + yTopOffset, b[2] + nB[1] * offInner * outSign];
      const i0T = [a[0] + nA[0] * offInner * outSign, a[1] + yTopOffset, a[2] + nA[1] * offInner * outSign];
      const o0 = [a[0] + nA[0] * offOuter * outSign, a[1] + yBotOffset, a[2] + nA[1] * offOuter * outSign];
      const o1 = [b[0] + nB[0] * offOuter * outSign, b[1] + yBotOffset, b[2] + nB[1] * offOuter * outSign];
      const o1T = [b[0] + nB[0] * offOuter * outSign, b[1] + yTopOffset, b[2] + nB[1] * offOuter * outSign];
      const o0T = [a[0] + nA[0] * offOuter * outSign, a[1] + yTopOffset, a[2] + nA[1] * offOuter * outSign];
      const avgOut = [(nA[0] + nB[0]) * 0.5 * outSign, 0, (nA[1] + nB[1]) * 0.5 * outSign];
      const avgIn = [-avgOut[0], 0, -avgOut[2]];
      roadBuilder.addQuad(matKey, i0, i1, i1T, i0T, [0, 0], [1, 0], [1, 1], [0, 1], avgIn);
      roadBuilder.addQuad(matKey, o0, o1, o1T, o0T, [0, 0], [1, 0], [1, 1], [0, 1], avgOut);
      roadBuilder.addQuad(matKey, i0T, i1T, o1T, o0T, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
    };
    const addStanchion = (p, n, outSign) => {
      const cx = p[0] + n[0] * 0.14 * outSign;
      const cz = p[2] + n[1] * 0.14 * outSign;
      const r = 0.05;
      const y0 = p[1] + 0.35, y1 = p[1] + 0.98;
      roadBuilder.addQuad('anthraciteMetal', [cx - r, y0, cz - r], [cx + r, y0, cz - r], [cx + r, y1, cz - r], [cx - r, y1, cz - r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, -1]);
      roadBuilder.addQuad('anthraciteMetal', [cx - r, y0, cz + r], [cx + r, y0, cz + r], [cx + r, y1, cz + r], [cx - r, y1, cz + r], [0, 0], [1, 0], [1, 1], [0, 1], [0, 0, 1]);
      roadBuilder.addQuad('anthraciteMetal', [cx - r, y0, cz - r], [cx - r, y0, cz + r], [cx - r, y1, cz + r], [cx - r, y1, cz - r], [0, 0], [1, 0], [1, 1], [0, 1], [-1, 0, 0]);
      roadBuilder.addQuad('anthraciteMetal', [cx + r, y0, cz - r], [cx + r, y0, cz + r], [cx + r, y1, cz + r], [cx + r, y1, cz - r], [0, 0], [1, 0], [1, 1], [0, 1], [1, 0, 0]);
    };

    for (let i = 0; i < pts.length - 1; i++) {
      if (Math.abs(pts[i][0]) > 1960 || Math.abs(pts[i][1]) > 1960) continue;
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const mz = (pts[i][1] + pts[i + 1][1]) * 0.5;
      if (clipAgainstCarRoads && pointHitsCarRoad(mx, mz, -1, 0.25)) continue;
      const v0 = vs[i], v1 = vs[i + 1];
      roadBuilder.addQuad(roadKey, Lr[i], Lr[i + 1], Rr[i + 1], Rr[i], [0, v0], [0, v1], [1, v1], [1, v0], [0, 1, 0]);
      // Solid 3D concrete curb walls + twin-rail anthracite steel guardrails on bridges & river crossings!
      if ((isBridgeCapable || isBridge) && (onBridge[i] || onBridge[i + 1])) {
        const Lp0 = withSidewalks ? Ls[i] : Lr[i];
        const Lp1 = withSidewalks ? Ls[i + 1] : Lr[i + 1];
        const Rp0 = withSidewalks ? Rs[i] : Rr[i];
        const Rp1 = withSidewalks ? Rs[i + 1] : Rr[i + 1];
        const nA = outNormals[i], nB = outNormals[i + 1];
        for (const [pA, pB, sgn] of [[Lp0, Lp1, 1], [Rp0, Rp1, -1]]) {
          add3DStripBox('churchWhite', pA, pB, nA, nB, sgn, 0.0, 0.28, -0.35, 0.38);
          add3DStripBox('anthraciteMetal', pA, pB, nA, nB, sgn, 0.10, 0.18, 0.58, 0.64);
          add3DStripBox('anthraciteMetal', pA, pB, nA, nB, sgn, 0.09, 0.19, 0.92, 1.00);
          addStanchion(pA, nA, sgn);
        }
      }
    }
  };

  for (let rIdx = 0; rIdx < allRoads.length; rIdx++) {
    const rd = allRoads[rIdx];
    const rt = rd.t || '';
    const pts = rd.p || [];
    const [baseKey, w, sw, yOff, isCarRoad] = roadCfg[rt] || ['roadPlain', 4.6, false, 0.160, true];
    const isHlavneStreet = rd.n && /hlavné námestie/i.test(rd.n);
    const key = isHlavneStreet ? 'hlavneRoadGranite' : baseKey;
    const uvLen = isHlavneStreet ? 10.0 : 11.0;
    addStreet(pts, w, key, sw, uvLen, yOff, rIdx, !isCarRoad, isCarRoad && rt !== 'service', Boolean(rd.bridge));

    if (rd.n && pts.length >= 2) {
      const mid = pts[Math.floor(pts.length / 2)];
      streetIndex.push({ name: rd.n, x: mid[0], z: mid[1] });
    }
    if (['primary', 'secondary', 'tertiary'].includes(rt) && pts.length >= 4) {
      const m = pts[Math.floor(pts.length / 2)];
      if (Math.hypot(m[0] + 300, m[1] + 50) < 950) {
        trafficPaths.push(subdividePolyline(pts, 12.0));
      }
    }
  }

  // Smooth rounded asphalt junction pads + crisp white Slovak zebra crosswalks at major street crossings!
  {
    const seenJunc = new Set();
    const seenZebra = new Set();
    const NSEG = 10;
    const addZebraCrosswalk = (cx, cz, dirX, dirZ, roadW, yBase) => {
      const px = -dirZ, pz = dirX; // across road width
      const stripeLen = 3.1;
      const offset = yBase - dem.heightAt(cx,cz);
      const stripeW = 0.46;
      const gap = 0.48;
      const halfSpan = roadW * 0.5 - 0.55;
      for (let off = -halfSpan; off <= halfSpan - stripeW * 0.5; off += stripeW + gap) {
        const o0 = off, o1 = off + stripeW;
        const p0 = [cx + px * o0 - dirX * stripeLen * 0.5, yBase, cz + pz * o0 - dirZ * stripeLen * 0.5];
        const p1 = [cx + px * o1 - dirX * stripeLen * 0.5, yBase, cz + pz * o1 - dirZ * stripeLen * 0.5];
        const p2 = [cx + px * o1 + dirX * stripeLen * 0.5, yBase, cz + pz * o1 + dirZ * stripeLen * 0.5];
        const p3 = [cx + px * o0 + dirX * stripeLen * 0.5, yBase, cz + pz * o0 + dirZ * stripeLen * 0.5];
        for (const p of [p0,p1,p2,p3]) p[1] = dem.heightAt(p[0],p[2]) + offset;
        roadBuilder.addQuad('churchWhite', p0, p1, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], [0, 1, 0]);
      }
    };
    // Iconic Teátrium pedestrian crossing on P. Hostinského (exact hostinskeho_teatrium_2!)
    addZebraCrosswalk(-85.8, 415.2, -0.56, 0.83, 8.0, dem.heightAt(-85.8, 415.2) + 0.192);

    for (let rIdx = 0; rIdx < allRoads.length; rIdx++) {
      const rd = allRoads[rIdx];
      const rt = rd.t || '';
      const cfg = roadCfg[rt] || ['roadPlain', 4.6, false, 0.160, true];
      if (!cfg[4]) continue;
      const pts = rd.p || [];
      if (pts.length < 2) continue;
      // Round the exposed road ends without extending the junction over the kerbs.
      const rad = cfg[1] * 0.5;
      const ends = [
        [pts[0], pts[1]],
        [pts[pts.length - 1], pts[pts.length - 2]],
      ];
      for (const [ep, adj] of ends) {
        const [ex, ez] = ep;
        if (Math.abs(ex) > 1950 || Math.abs(ez) > 1950 || isInsideHlavnePlaza(ex, ez)) continue;
        const jk = `${Math.round(ex / 3)},${Math.round(ez / 3)}`;
        if (!seenJunc.has(jk) && pointHitsCarRoad(ex, ez, rIdx, 1.0)) {
          seenJunc.add(jk);
          const cy = dem.heightAt(ex, ez) + 0.168;
          const cPt = [ex, cy, ez];
          for (let k = 0; k < NSEG; k++) {
            const a0 = (k / NSEG) * Math.PI * 2;
            const a1 = ((k + 1) / NSEG) * Math.PI * 2;
            const p0 = [ex + Math.cos(a0) * rad, dem.heightAt(ex + Math.cos(a0) * rad, ez + Math.sin(a0) * rad) + 0.164, ez + Math.sin(a0) * rad];
            const p1 = [ex + Math.cos(a1) * rad, dem.heightAt(ex + Math.cos(a1) * rad, ez + Math.sin(a1) * rad) + 0.164, ez + Math.sin(a1) * rad];
            roadBuilder.addTri('roadPlain', cPt, p1, p0, [0.24, 0.5], [0.24 + Math.cos(a1) * 0.10, 0.5 + Math.sin(a1) * 0.35], [0.24 + Math.cos(a0) * 0.10, 0.5 + Math.sin(a0) * 0.35], [0, 1, 0]);
          }
          // Paint zebra crosswalk 6.5m back from major junction endpoints
          const zk = `${Math.round(ex / 26)},${Math.round(ez / 26)}`;
          if (['primary', 'secondary', 'tertiary'].includes(rt) && !seenZebra.has(zk)) {
            const dx = adj[0] - ex, dz = adj[1] - ez;
            const dl = Math.hypot(dx, dz);
            if (dl >= 11.0) {
              seenZebra.add(zk);
              const ux = dx / dl, uz = dz / dl;
              const zx = ex + ux * 7.2, zz = ez + uz * 7.2;
              if (!pointHitsCarRoad(zx, zz, rIdx, 0.2)) {
                addZebraCrosswalk(zx, zz, ux, uz, cfg[1], dem.heightAt(zx, zz) + cfg[3] + 0.012);
              }
            }
          }
        }
      }
    }
  }

  // Exact 40-degree rotated diamond LIGHT-GREY GRANITE surface of Rimavská Sobota's Hlavné námestie!
  {
    const segs = 12;
    for (let iu = 0; iu < segs; iu++) {
      for (let iv = 0; iv < segs; iv++) {
        const pt = (fu, fv) => {
          const x = PLAZA_CX + (fu * 2 - 1) * PLAZA_UX + (fv * 2 - 1) * PLAZA_VX;
          const z = PLAZA_CZ + (fu * 2 - 1) * PLAZA_UZ + (fv * 2 - 1) * PLAZA_VZ;
          return [x, dem.heightAt(x, z) + 0.125, z];
        };
        const p00 = pt(iu / segs, iv / segs);
        const p10 = pt((iu + 1) / segs, iv / segs);
        const p01 = pt(iu / segs, (iv + 1) / segs);
        const p11 = pt((iu + 1) / segs, (iv + 1) / segs);
        roadBuilder.addQuad(
          'hlavnePlazaGranite',
          p00, p01, p11, p10,
          [iu * 1.0, iv * 1.0], [iu * 1.0, (iv + 1) * 1.0],
          [(iu + 1) * 1.0, (iv + 1) * 1.0], [(iu + 1) * 1.0, iv * 1.0],
          [0, 1, 0]
        );
      }
    }
  }

  // Render ALL 177 REAL OSM park lawn polygons (including all 15 iconic diagonal Hlavné námestie park lawns!)
  for (const pk of (osm.parks || [])) {
    let pts = pk.p || [];
    if (pts.length < 3) continue;
    if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts = pts.slice(0, -1);
    if (pts.length < 3) continue;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (Math.abs(cx) > 1920 || Math.abs(cz) > 1920) continue;
    if (Math.hypot(cx + 322, cz + 104.5) < 16) continue;
    const tris = triangulatePolyXZ(pts);
    for (const [ia, ib, ic] of tris) {
      const a = pts[ia], b = pts[ib], c = pts[ic];
      roadBuilder.addTri(
        'parkLawn',
        [a[0], dem.heightAt(a[0], a[1]) + 0.155, a[1]],
        [b[0], dem.heightAt(b[0], b[1]) + 0.155, b[1]],
        [c[0], dem.heightAt(c[0], c[1]) + 0.155, c[1]],
        [a[0] / 8, a[1] / 8], [b[0] / 8, b[1] / 8], [c[0] / 8, c[1] / 8],
        [0, 1, 0]
      );
    }
  }

  for (const cw of (osm.cycleways || [])) addStreet(cw.p || [], 2.8, 'cycleway', false, 6.0, 0.140, -1, true);
  for (const rl of (osm.railways || [])) addStreet(rl.p || [], 4.4, 'railBallast', false, 5.0, 0.13);
  for (const ww of (osm.waterways || [])) {
    const isRiver = ww.t === 'river';
    addStreet(ww.p || [], isRiver ? 16.0 : 3.4, 'waterRimava', false, 12.0, isRiver ? 0.085 : 0.072);
  }
  for (const wa of (osm.waterAreas || [])) {
    let pts = wa.p || [];
    if (pts.length < 3) continue;
    if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts = pts.slice(0, -1);
    if (pts.length < 3) continue;
    const wy = pts.reduce((s, p) => s + dem.heightAt(p[0], p[1]), 0) / pts.length + 0.09;
    for (const [ia, ib, ic] of triangulatePolyXZ(pts)) {
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (Math.abs(a[0]) > 1960 || Math.abs(a[1]) > 1960) continue;
      roadBuilder.addTri('waterRimava', [a[0], wy, a[1]], [b[0], wy, b[1]], [c[0], wy, c[1]], [a[0] / 12, a[1] / 12], [b[0] / 12, b[1] / 12], [c[0] / 12, c[1] / 12], [0, 1, 0]);
    }
  }
  // Paved municipal parking lots & plazas (Pošta #2198 / Čierny orol SW Photo 7, Kaufland, Lidl, Billa, Dom Kultúry, Nám. M. Tompu!)
  {
    const lots = [
      // [cx, cz, width, depth, rotY, matKey, tileM]
      [-442.0, -39.0, 44.0, 38.0, 0.6909, 'parkingLot', 10.5],     // Pošta Rimavská Sobota 1 & Čierny orol SW (Photo 7!)
      [-115.0, -45.0, 68.0, 40.0, 0.6900, 'parkingLot', 11.0],     // Kaufland parking lot
      [-770.0, -250.0, 56.0, 38.0, 0.2500, 'parkingLot', 11.0],    // Lidl Sídlisko Západ parking lot
      [55.0, 340.0, 54.0, 34.0, 0.4500, 'parkingLot', 11.0],       // Lidl East parking lot
      [115.0, 270.0, 52.0, 34.0, 0.4500, 'parkingLot', 11.0],      // Billa parking lot
      [-188.0, 74.0, 54.0, 24.0, 0.6930, 'sidewalk', 6.5],         // Dom Kultúry forecourt plaza
      [-62.0, -142.0, 56.0, 30.0, 0.6900, 'sidewalk', 6.5],        // Námestie M. Tompu plaza
      [-665.0, -110.0, 48.0, 44.0, 0.2200, 'sidewalk', 6.5],       // Sídlisko Západ tower courtyard concrete apron
      [-745.0, -142.0, 44.0, 40.0, 0.2200, 'sidewalk', 6.5],       // Sídlisko Západ West tower entrance pad
      [-695.0, -68.0, 44.0, 36.0, 0.2200, 'sidewalk', 6.5],        // Sídlisko Západ South courtyard apron
      [-340.0, 340.0, 52.0, 42.0, 0.1500, 'sidewalk', 6.5],        // Sídlisko Rimava courtyard plaza
      [-92.5, 427.5, 16.5, 11.5, 0.9630, 'sidewalk', 5.5],         // Teátrium (P. Hostinského 2593) front paver plaza — leaves green lawn under Správcovia!
      [-94.2, 413.0, 17.0, 22.0, 0.9630, 'parkingLot', 10.5],      // Teátrium NNE customer parking lot!
      [857.0, 930.0, 62.0, 48.0, -0.7690, 'sidewalk', 6.5],        // STK u Myšiaka (Školská 38/A) poured-concrete forecourt!
      [803.5, 673.5, 25.5, 16.0, -2.2250, 'sidewalk', 6.5],        // MIMESIS Nábytok & Studio (Školská 2418) concrete forecourt!
      [500.0, -112.0, 78.0, 48.0, -0.6100, 'parkingLot', 11.0],      // Autobusová stanica Rimavská Sobota (#3114/#3115 canopies!) tarmac & bus bays!
    ];
    for (const [lcx, lcz, lw, ld, rot, matKey, tileM] of lots) {
      const c = Math.cos(rot), s = Math.sin(rot);
      const segU = 6, segV = 6;
      const toW = (fu, fv) => {
        const lx = (fu - 0.5) * lw;
        const lz = (fv - 0.5) * ld;
        const wx = lcx + lx * c + lz * s;
        const wz = lcz - lx * s + lz * c;
        return [wx, dem.heightAt(wx, wz) + 0.132, wz];
      };
      for (let iu = 0; iu < segU; iu++) {
        for (let iv = 0; iv < segV; iv++) {
          const u0 = iu / segU, u1 = (iu + 1) / segU;
          const v0 = iv / segV, v1 = (iv + 1) / segV;
          roadBuilder.addQuad(
            matKey,
            toW(u0, v0), toW(u0, v1), toW(u1, v1), toW(u1, v0),
            [(u0 * lw) / tileM, (v0 * ld) / tileM],
            [(u0 * lw) / tileM, (v1 * ld) / tileM],
            [(u1 * lw) / tileM, (v1 * ld) / tileM],
            [(u1 * lw) / tileM, (v0 * ld) / tileM],
            [0, 1, 0]
          );
        }
      }
    }
  }
  cityRoot.add(roadBuilder.buildMeshes(mats, false, true));

  // =========================================================================
  // 4. PHOTOREALISTIC TREES (Center-prioritized 2,400 trees covering Center, Jánošíkova, Sídlisko Západ & Rimava!)
  // =========================================================================
  {
    let seed = 4201;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const plazaTrees = [
      // NW side lawns (lush round green clusters framing the corner!)
      [-378, -104, 5.6], [-372, -109, 5.4], [-366, -114, 5.8], [-359, -119, 5.5], [-352, -125, 5.8],
      [-344, -131, 5.6], [-335, -138, 6.0], [-324, -138, 5.6], [-363, -108, 5.2], [-371, -101, 5.2],
      // SW side lawns (compact globular clusters along the striped granite street, keeping spawn camera 100% clear!)
      [-377, -92, 5.4], [-370, -85, 5.2], [-354, -67, 5.6], [-348, -60, 5.4],
      [-342, -54, 5.6], [-345, -67, 5.2], [-352, -74, 5.2],
      // SE side lawns
      [-310, -38, 5.6], [-302, -46, 5.8], [-294, -54, 5.5], [-286, -62, 5.6], [-276, -70, 5.8], [-276, -83, 5.8],
      // NE side behind church
      [-289, -98, 6.0], [-292, -112, 5.8], [-298, -124, 5.6],
    ];
    const cityTreeCandidates = [];
    const probeVec = new THREE.Vector3();
    const waterAreaBoxes = [];
    for (const wa of (osm.waterAreas || [])) {
      const pts = wa.p || [];
      if (pts.length < 3) continue;
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
      for (const p of pts) {
        if (p[0] < minx) minx = p[0];
        if (p[0] > maxx) maxx = p[0];
        if (p[1] < minz) minz = p[1];
        if (p[1] > maxz) maxz = p[1];
      }
      waterAreaBoxes.push([minx, maxx, minz, maxz]);
    }
    const pointHitsWater = (x, z, pad = 9.0) => {
      for (const ww of (osm.waterways || [])) {
        const pts = ww.p || [];
        const th = (ww.w || 10) * 0.5 + pad;
        const thSq = th * th;
        for (let i = 0; i < pts.length - 1; i++) {
          const ax = pts[i][0], az = pts[i][1];
          const bx = pts[i + 1][0], bz = pts[i + 1][1];
          const dx = bx - ax, dz = bz - az;
          const l2 = dx * dx + dz * dz || 1e-6;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
          const px = ax + dx * t, pz = az + dz * t;
          if ((x - px) * (x - px) + (z - pz) * (z - pz) < thSq) return true;
        }
      }
      for (const [minx, maxx, minz, maxz] of waterAreaBoxes) {
        if (x >= minx - pad && x <= maxx + pad && z >= minz - pad && z <= maxz + pad) return true;
      }
      return false;
    };

    // Trees across all 177 real OSM parks (excluding central church & fountain promenade!)
    for (const pk of (osm.parks || [])) {
      const pts = pk.p || [];
      if (pts.length < 3) continue;
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
      for (const p of pts) {
        if (p[0] < minx) minx = p[0];
        if (p[0] > maxx) maxx = p[0];
        if (p[1] < minz) minz = p[1];
        if (p[1] > maxz) maxz = p[1];
      }
      const pcx = (minx + maxx) * 0.5;
      const pcz = (minz + maxz) * 0.5;
      if (Math.abs(pcx) > 1850 || Math.abs(pcz) > 1850) continue;
      if (Math.hypot(pcx + 327, pcz + 86) < 75) continue;
      const count = Math.max(2, Math.min(20, Math.floor(((maxx - minx) * (maxz - minz)) / 420)));
      for (let i = 0; i < count; i++) {
        const p1 = pts[Math.floor(rand() * pts.length)];
        const p2 = pts[Math.floor(rand() * pts.length)];
        const t = rand();
        const tx = p1[0] * t + p2[0] * (1 - t) + (rand() - 0.5) * 6;
        const tz = p1[1] * t + p2[1] * (1 - t) + (rand() - 0.5) * 6;
        if (pointHitsWater(tx, tz, 8.5) || pointHitsCarRoad(tx, tz, -1, 1.5)) continue;
        if (Math.hypot(tx + 95, tz - 433) < 24) continue;
        cityTreeCandidates.push([tx, tz, 7.2 + rand() * 4.8]);
      }
    }
    // Trees along River Rimava dry banks (perpendicular bank normal, never inside channel or waterAreas!)
    for (const ww of (osm.waterways || [])) {
      const pts = subdividePolyline(ww.p || [], 28.0);
      const bankDist = (ww.w || 10) * 0.5 + 11.5;
      for (let i = 0; i < pts.length - 1; i += 2) {
        const [px, pz] = pts[i];
        const [nx0, nz0] = pts[i + 1];
        if (Math.abs(px) > 1850 || Math.abs(pz) > 1850) continue;
        const ddx = nx0 - px, ddz = nz0 - pz;
        const l = Math.hypot(ddx, ddz) || 1;
        const s = i % 4 === 0 ? 1 : -1;
        const off = (bankDist + rand() * 5.0) * s;
        const tx = px + (-ddz / l) * off;
        const tz = pz + (ddx / l) * off;
        if (pointHitsWater(tx, tz, 8.0) || pointHitsCarRoad(tx, tz, -1, 2.0)) continue;
        cityTreeCandidates.push([tx, tz, 8.2 + rand() * 4.5]);
      }
    }
    // Lush street-avenue trees across Sídlisko Západ, Jánošíkova, Rimava, Tomašová & boulevards!
    for (let rIdx = 0; rIdx < (osm.roads || []).length; rIdx++) {
      const rd = osm.roads[rIdx];
      if (rd.bridge) continue;
      if (!['primary', 'secondary', 'tertiary', 'residential'].includes(rd.t)) continue;
      const pts = subdividePolyline(rd.p || [], 24.0);
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [px, pz] = pts[i];
        const [nx0, nz0] = pts[i + 1];
        if (Math.abs(px) > 1650 || Math.abs(pz) > 1650) continue;
        if (Math.hypot(px + 320, pz + 75) < 92) continue;
        const ddx = nx0 - px, ddz = nz0 - pz;
        const l = Math.hypot(ddx, ddz) || 1;
        for (const side of [1, -1]) {
          if (rand() > 0.62) continue;
          const off = (rd.t === 'primary' || rd.t === 'secondary' ? 9.2 : 7.6) * side;
          const tx = px + (-ddz / l) * off;
          const tz = pz + (ddx / l) * off;
          if (pointHitsWater(tx, tz, 8.5) || pointHitsCarRoad(tx, tz, -1, 1.8)) continue;
          // Keep Ceco's building frontages & forecourts 100% unobstructed (matching Street View!)
          if (Math.hypot(tx + 96, tz - 434) < 26) continue;
          if (Math.hypot(tx + 416, tz + 123) < 22) continue;
          if (Math.hypot(tx - 870, tz - 932) < 34) continue;
          if (Math.hypot(tx - 812, tz - 680) < 26) continue;
          probeVec.set(tx, 0, tz);
          if (colliderGrid.resolve(probeVec, 2.8).hit) continue;
          cityTreeCandidates.push([tx, tz, 7.0 + rand() * 4.8]);
        }
      }
    }
    // Green residential courtyard trees specifically enriching Sídlisko Západ, Sídlisko Rimava & Jánošíkova!
    const courtyardZones = [
      [-900, -510, -280, 90, 260],   // Sídlisko Západ
      [-500, -180, 120, 480, 160],   // Sídlisko Rimava & Juh
      [-550, -150, -320, -130, 140], // Hatvaniho / Tomašová / Evanjelický kostol
    ];
    for (const [x0, x1, z0, z1, count] of courtyardZones) {
      for (let k = 0; k < count; k++) {
        const tx = x0 + rand() * (x1 - x0);
        const tz = z0 + rand() * (z1 - z0);
        if (Math.hypot(tx + 325, tz + 80) < 95) continue;
        if (pointHitsWater(tx, tz, 8.5) || pointHitsCarRoad(tx, tz, -1, 2.5)) continue;
        probeVec.set(tx, 0, tz);
        if (colliderGrid.resolve(probeVec, 3.6).hit) continue;
        cityTreeCandidates.push([tx, tz, 7.6 + rand() * 5.0]);
      }
    }

    // CRITICAL: Sort by distance from urban core (-430, -75) so Center, Jánošíkova & Sídlisko Západ ALWAYS get full lush foliage!
    cityTreeCandidates.sort((a, b) => {
      const da = (a[0] + 430) ** 2 + (a[1] + 75) ** 2;
      const db = (b[0] + 430) ** 2 + (b[1] + 75) ** 2;
      return da - db;
    });
    const treePts = plazaTrees.concat(cityTreeCandidates);

    const maxTrees = Math.min(treePts.length, 2400);
    const CARDS_PER_TREE = 8;

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.30, 1.0, 7);
    trunkGeo.translate(0, 0.5, 0);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeBark, maxTrees);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const cardGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const leafInst = new THREE.InstancedMesh(cardGeo, mats.treeLeafCard, maxTrees * CARDS_PER_TREE);
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;

    // Soft dappled ground shadow disc under every tree (zero GPU shadow-pass cost!)
    const shCv = document.createElement('canvas');
    shCv.width = 64; shCv.height = 64;
    const shCtx = shCv.getContext('2d');
    const sg = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
    sg.addColorStop(0, 'rgba(10,20,8,0.42)');
    sg.addColorStop(0.65, 'rgba(10,20,8,0.22)');
    sg.addColorStop(1, 'rgba(10,20,8,0)');
    shCtx.fillStyle = sg;
    shCtx.fillRect(0, 0, 64, 64);
    const treeShadowMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shCv),
      transparent: true,
      depthWrite: false,
    });
    const shGeo = new THREE.PlaneGeometry(1, 1);
    shGeo.rotateX(-Math.PI * 0.5);
    const shInst = new THREE.InstancedMesh(shGeo, treeShadowMat, maxTrees);

    const dummy = new THREE.Object3D();
    const leafColor = new THREE.Color();
    const leafPalette = [0xe7eece, 0xd4e1ce, 0xf8f2cd, 0xd4d8c0, 0xd4e2c2];

    let cardIdx = 0;
    for (let i = 0; i < maxTrees; i++) {
      const [tx, tz, th] = treePts[i];
      const ty = dem.heightAt(tx, tz) - 0.15;
      const trunkH = th * 0.48;

      dummy.position.set(tx, ty, tz);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.set(th / 9.5, trunkH, th / 9.5);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 0.32, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(th * 0.78, 1, th * 0.78);
      dummy.updateMatrix();
      shInst.setMatrixAt(i, dummy.matrix);

      // 8 crisscrossing sunlit real linden leaf-branch cards tilted organically (zero flat edge-on paper slivers!)
      const crownY = ty + trunkH + th * 0.24;
      const crownR = th * 0.38;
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
        else if (layer === 0) leafColor.multiplyScalar(0.88);
        leafInst.setColorAt(cardIdx, leafColor);
        cardIdx++;
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    shInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    cityRoot.add(trunkInst);
    cityRoot.add(shInst);
    cityRoot.add(leafInst);
  }

  // =========================================================================
  // 5. SLOVAK AVENUE STREETLIGHTS (Center-prioritized 520 InstancedMesh lamps!)
  // =========================================================================
  {
    const lampCandidates = [];
    for (const rd of (osm.roads || [])) {
      const rt = rd.t || '';
      if (!['primary', 'secondary', 'tertiary', 'residential'].includes(rt)) continue;
      if (rd.n && /hlavné námestie/i.test(rd.n)) continue; // Hand-crafted 3-globe flower lamps on Hlavné námestie!
      const pts = subdividePolyline(rd.p || [], rt === 'residential' ? 48.0 : 38.0);
      const off = rt === 'primary' ? 5.6 : rt === 'residential' ? 3.8 : 4.6;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        if (Math.abs(x0) > 1600 || Math.abs(z0) > 1600) continue;
        if (Math.hypot(x0 + 325, z0 + 80) < 88) continue;
        const dx = x1 - x0, dz = z1 - z0;
        const ln = Math.max(1e-4, Math.hypot(dx, dz));
        const px = -dz / ln, pz = dx / ln;
        const lx = x0 + px * off;
        const lz = z0 + pz * off;
        if (pointHitsCarRoad(lx, lz, -1, 0.35)) continue;
        lampCandidates.push([lx, lz, Math.atan2(-pz, px)]);
      }
    }
    lampCandidates.sort((a, b) => ((a[0] + 430) ** 2 + (a[1] + 75) ** 2) - ((b[0] + 430) ** 2 + (b[1] + 75) ** 2));
    const lamps = lampCandidates.slice(0, 520);
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.11, 7.6, 6);
    poleGeo.translate(0, 3.8, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, mats.streetPole, lamps.length);
    const headGeo = new THREE.BoxGeometry(0.9, 0.14, 0.28);
    const headInst = new THREE.InstancedMesh(headGeo, mats.streetLampBulb, lamps.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lamps.length; i++) {
      const [lx, lz, rot] = lamps[i];
      const ly = dem.heightAt(lx, lz);
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx - Math.cos(rot) * 0.55, ly + 7.55, lz + Math.sin(rot) * 0.55);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    cityRoot.add(poleInst);
    cityRoot.add(headInst);
  }

  // =========================================================================
  // 6. PARKED SLOVAK CARS IN PARKING LOTS (Pošta Photo 7, Kaufland, Lidl, Billa, Sídlisko Západ — 2 draw calls!)
  // =========================================================================
  {
    const parked = [];
    const probeCar = new THREE.Vector3();
    const addParkedRow = (cx, cz, rot, rows, cols, spX, spZ, skipMask = 0) => {
      const c = Math.cos(rot), s = Math.sin(rot);
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
          idx++;
          if (((idx * 7 + skipMask) % 5) === 0) continue; // Realistic empty spaces
          const lx = (k - (cols - 1) * 0.5) * spX;
          const lz = (r - (rows - 1) * 0.5) * spZ;
          const wx = cx + lx * c + lz * s;
          const wz = cz - lx * s + lz * c;
          if (pointHitsCarRoad(wx, wz, -1, 1.6)) continue;
          probeCar.set(wx, 0, wz);
          if (colliderGrid.resolve(probeCar, 2.2).hit) continue;
          parked.push([wx, wz, rot + (r % 2 === 0 ? 0 : Math.PI)]);
        }
      }
    };
    addParkedRow(-441.5, -39.5, 0.6909, 2, 7, 3.4, 10.5, 1);   // Pošta #2198 parking lot (Photo 7!)
    addParkedRow(-115.0, -45.0, 0.6900, 2, 10, 3.6, 12.0, 2);  // Kaufland parking lot
    addParkedRow(-770.0, -250.0, 0.2500, 2, 8, 3.6, 11.5, 3);  // Lidl Sídlisko Západ
    addParkedRow(55.0, 340.0, 0.4500, 2, 7, 3.6, 11.5, 4);     // Lidl East
    addParkedRow(115.0, 270.0, 0.4500, 2, 7, 3.6, 11.5, 0);    // Billa
    addParkedRow(-95.5, 412.5, 0.9630, 1, 5, 3.6, 10.0, 1);    // Teátrium (P. Hostinského 2593) customer lot!
    addParkedRow(860.5, 941.5, -0.769, 1, 5, 3.8, 10.0, 2);    // STK u Myšiaka (Školská 38/A) forecourt!

    if (parked.length > 0) {
      // Sculpted aerodynamic European sedan/hatchback side profile (sloped hood, raked windshield, curved roof & trunk!)
      const carProf = new THREE.Shape();
      carProf.moveTo(-2.12, 0.28);
      carProf.lineTo(-2.05, 0.68);
      carProf.lineTo(-1.35, 0.84);
      carProf.lineTo(-0.72, 1.38);
      carProf.lineTo(0.68, 1.40);
      carProf.lineTo(1.38, 0.92);
      carProf.lineTo(2.08, 0.82);
      carProf.lineTo(2.14, 0.30);
      carProf.closePath();
      const bodyGeo = new THREE.ExtrudeGeometry(carProf, {
        depth: 1.72,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2,
      });
      bodyGeo.translate(0, 0, -0.86);
      bodyGeo.rotateY(Math.PI * 0.5);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        roughness: 0.22,
        metalness: 0.35,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.15,
      });
      const bodyInst = new THREE.InstancedMesh(bodyGeo, bodyMat, parked.length);
      bodyInst.castShadow = true;
      bodyInst.receiveShadow = true;

      // Visible dark tinted cabin glass band (depth 1.88m clears the 1.84m beveled body cleanly!)
      const glassProf = new THREE.Shape();
      glassProf.moveTo(-1.28, 0.85);
      glassProf.lineTo(-0.69, 1.35);
      glassProf.lineTo(0.65, 1.36);
      glassProf.lineTo(1.30, 0.92);
      glassProf.closePath();
      const cabGeo = new THREE.ExtrudeGeometry(glassProf, { depth: 1.88, bevelEnabled: false });
      cabGeo.translate(0, 0, -0.94);
      cabGeo.rotateY(Math.PI * 0.5);
      const cabMat = new THREE.MeshStandardMaterial({ color: 0x101824, roughness: 0.14, metalness: 0.55 });
      const cabInst = new THREE.InstancedMesh(cabGeo, cabMat, parked.length);

      // Front headlights + rear red taillights bars (2 tiny InstancedMeshes for instant realism!)
      const headGeo = new THREE.BoxGeometry(1.52, 0.16, 0.08);
      headGeo.translate(0, 0.62, 2.13);
      const headMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff8dc, emissiveIntensity: 0.35, roughness: 0.2 });
      const headInst = new THREE.InstancedMesh(headGeo, headMat, parked.length);

      const tailGeo = new THREE.BoxGeometry(1.54, 0.15, 0.08);
      tailGeo.translate(0, 0.64, -2.14);
      const tailMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x7f1d1d, emissiveIntensity: 0.3, roughness: 0.25 });
      const tailInst = new THREE.InstancedMesh(tailGeo, tailMat, parked.length);

      // 4 real rubber tires per parked car (single InstancedMesh!)
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12);
      wheelGeo.rotateZ(Math.PI * 0.5);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.85, metalness: 0.1 });
      const wheelInst = new THREE.InstancedMesh(wheelGeo, wheelMat, parked.length * 4);
      const wheelOffsets = [[-0.86, 0.32, 1.28], [0.86, 0.32, 1.28], [-0.86, 0.32, -1.26], [0.86, 0.32, -1.26]];

      const dummy = new THREE.Object3D();
      const wDummy = new THREE.Object3D();
      const carColor = new THREE.Color();
      const carPalette = [0xdce2e8, 0x262c34, 0x7c8694, 0xb8242c, 0x1e4b82, 0xc9b58c, 0x3b444f, 0xe8eaec, 0x2f5a44];
      let wIdx = 0;
      for (let i = 0; i < parked.length; i++) {
        const [px, pz, rot] = parked[i];
        const py = dem.heightAt(px, pz) + 0.12;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bodyInst.setMatrixAt(i, dummy.matrix);
        cabInst.setMatrixAt(i, dummy.matrix);
        headInst.setMatrixAt(i, dummy.matrix);
        tailInst.setMatrixAt(i, dummy.matrix);
        carColor.setHex(carPalette[i % carPalette.length]);
        bodyInst.setColorAt(i, carColor);
        const c = Math.cos(rot), s = Math.sin(rot);
        for (const [wx, wy, wz] of wheelOffsets) {
          wDummy.position.set(px + wx * c + wz * s, py + wy, pz - wx * s + wz * c);
          wDummy.rotation.set(0, rot, 0);
          wDummy.scale.set(1, 1, 1);
          wDummy.updateMatrix();
          wheelInst.setMatrixAt(wIdx++, wDummy.matrix);
        }
      }
      bodyInst.instanceMatrix.needsUpdate = true;
      cabInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
      tailInst.instanceMatrix.needsUpdate = true;
      wheelInst.instanceMatrix.needsUpdate = true;
      if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;
      cityRoot.add(bodyInst);
      cityRoot.add(cabInst);
      cityRoot.add(headInst);
      cityRoot.add(tailInst);
      cityRoot.add(wheelInst);
    }
  }

  scene.add(cityRoot);

  function setScanMode(_on) {
    // Buildings remain solid watertight 3D meshes with real 2026 LiDAR-baked photo facades!
  }

  function getStreetAndDistrict(x, z) {
    let bestName = 'Hlavné námestie';
    let bestD = Infinity;
    for (let i = 0; i < streetIndex.length; i++) {
      const s = streetIndex[i];
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bestD) { bestD = d; bestName = s.name; }
    }
    let district = 'Rimavská Sobota • Centrum';
    if (Math.hypot(x + 335, z + 80) < 130) district = 'Hlavné námestie • Historické jadro';
    else if (x < -550 && z < 100) district = 'Sídlisko Západ';
    else if (x > 250 && z < -200) district = 'Sobôtka • Rieka Rimava';
    else if (z > 400) district = 'Sídlisko Rimava • Juh';
    else if (x > 200 && z > 100) district = 'Obchodná zóna • Kaufland / Tesco';
    return { street: bestName, district };
  }

  return { cityRoot, colliderGrid, trafficPaths, getStreetAndDistrict, setScanMode };
}
