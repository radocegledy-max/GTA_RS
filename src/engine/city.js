import {addSedliackaLines105,hasSedliacka105,nearSedliackaPost105} from './sedliacka105.js';
import {openSite102} from './openSites102.js';
import {kupelnaTrees,isKupelnaCourt} from './kupelnaCourt99.js';
import {addOkruznaLine126,nearOkruznaPost126,hasOkruznaLine126} from './okruznaLine126.js';
import {addSkolskaLines99,nearSkolskaLamp99,skolskaLines99} from './skolskaLine99.js';
import {addKupelnaLine96,nearKupelnaPost96,hasKupelnaLine96} from './kupelnaLine96.js';
import {garageTrees,garageTreeCollisions} from './garageTrees112.js';
import {courtCrowns67,courtSpires67,fitCourtCrown67,emitSpire67,spireCards67} from './courtTrees67.js';
import {bartokCourtyardTrees} from './bartok64.js';
import {isShopForecourt,addShopForecourt} from './rybarskaShop.js';
import {loadingSign} from './loadingWall.js';
import {streetProfile,streetWidthAt} from './roadFits.js';
import {lots53} from './roadAreas53.js';
import {terrainFit54} from './terrainFit54.js';
import {sidewalkCuts54} from './sidewalkCuts54.js';
import {walkFits54} from './walkFits54.js';
import {roadSurface54} from './roadSurface54.js';
import {openStream54,addCulverts54} from './streams54.js';
import {addParking54} from './parking54.js';
import {addParkingLots55,inLot55} from './parkingLots55.js';
import {hideOpenGround58} from './openGround58.js';
import {pavePovstania} from './povstaniaPaving.js';
import {addPavilionLine,nearPavilionPost} from './pavilionLine.js';
import {addMappedWalks,addTurningSurface} from './sobotkaWays.js';
import cityTrees from '../data/rs-city-trees.json' with {type:'json'};
import extraTrees from '../data/rs-extra-trees.json' with {type:'json'};
import {buildRimava,createRimavaChannel} from './rimavaRiver.js';
import sobotkaTrees from '../data/sobotka-trees.json' with {type:'json'};
import sidewalkMask90 from '../data/rs-sidewalk-mask90.json' with {type:'json'};
import sidewalkGrass90 from '../data/rs-sidewalk-grass90.json' with {type:'json'};
import {pavementJoins,uniqueLamps} from './sidewalks.js';
import {amphitheatreTrees} from './amphitheatre.js';
import {inWorld,orthoSouth,westWidth,world} from './worldBounds.js';
import {pitchTree124} from './schoolPitches124.js';
import {addPlaygrounds53} from './playgrounds53.js';
import {renderCemetery68} from './cemeteries68.js';
import {streetLamps54} from './streetLamps54.js';
import furniture54 from '../data/furnitureSites54.json' with {type:'json'};
import {addSchoolTracks122} from './schoolTracks122.js';
import {renderSportsPitch90} from './sportsCourts90.js';
import {buildKurinec90} from './kurinec90.js';
import {buildKosickaHalls90} from './kosickaHalls90.js';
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
import { courtyardFlues } from './hurbanova2629.js';
import { buildLoD3Buildings } from './buildings3d.js';
import {deckLevel} from './aerialGround.js';
import {addCycleBridges,addCycleLine,cycleStyle} from './cyclePath.js';
import {addRailways} from './railway.js';
import {addAerialTrees,scannedHeight} from './aerialTrees.js';
import {treeFix53} from './greenery53.js';
import { addSidewalk, frontageWidths } from './sidewalks.js';

// Soffits and surveyed sheet roofs share one untextured material.
// Unpainted faces retain the original soffit colour. A white multiplier
// on the material lets measured roof colours reach the shader unchanged.
const lining=new THREE.Color(0xd9d3c7).toArray();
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
    if (!rgb && key==='roofSoffit') rgb=lining;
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
    if (!rgb && key==='roofSoffit') rgb=lining;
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
        if (d2 < minR * minR) {
          // A map jump can put a pedestrian exactly on a pole or stem.
          const d = Math.sqrt(d2);
          const nx = d ? dx / d : 1;
          const nz = d ? dz / d : 0;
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

export function buildRimavskaSobotaCity(scene, osm, dem, mats, extraColliders = [], buildings3d = null, scanFacades = null, createParkedCar = null, photoWalls = null) {
  const cityRoot = new THREE.Group();
  cityRoot.name = 'RS_City_Root';
  const colliderGrid = new SpatialCollisionGrid(24);
  for (const c of extraColliders) colliderGrid.addBox(c);

  // Pre-index all drivable car road segments & Hlavné námestie plaza BEFORE terrain & buildings
  // so both adaptive hillside terrain subdivision and fences/aprons respect exact road edges!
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
    const cfg = streetProfile(rd);
    if (!cfg[4]) continue;
    const pts = rd.p || [];
    const hw = cfg[1] * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      if (!inWorld(ax,az,36)) continue;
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

  // =========================================================================
  // 1. REAL DEM TERRAIN (129x129 world-tiled lush green meadow grass + 4x4
  //    crack-free adaptive subdivision along River Rimava & ALL sloped roads!)
  // =========================================================================
  const rimavaWay = (osm.waterways || []).find(w => w.t === 'river' && w.n === 'Rimava');
  const roadGround = (x, z) => deckLevel(dem, x, z)?.y ?? dem.heightAt(x, z);
  const rimavaChannel = createRimavaChannel(rimavaWay?.p || null);
  // v53: lets trees, fences and furniture stand on the carved bank instead of the level above it.
  dem.channelDepth = rimavaChannel.depthAt;

  let terGeo = null, terPos = null, terVertCount = 0, terSubStart = 0, terTotalVerts = 0, terLock = null, terSeamSnaps = null, terFit = null;
  {
    const res = (dem.res - 1) * 2 + 1;
    const span = dem.span;
    const half = dem.half;
    const step = span / (res - 1);
    const extra=dem.west?Math.round(westWidth/step):0, cols=res+extra;
    const rows = res + (dem.south ? Math.round((orthoSouth-half)/step) : 0);
    const insets=[dem.narcisovaGround,dem.westWorksGround,dem.kosickaPumpGround].filter(Boolean);

    const hasCarRoadNear = (cx, cz, rad) => {
      const gc = Math.floor(cx / SEG_CELL), gr = Math.floor(cz / SEG_CELL);
      const rSq = rad * rad;
      for (let dc = -2; dc <= 2; dc++) {
        for (let dr = -2; dr <= 2; dr++) {
          const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
          if (!arr) continue;
          for (let m = 0; m < arr.length; m++) {
            const s = arr[m];
            const rd = allRoads[s.roadIdx];
            if (!rd || rd.bridge) continue;
            if (distPtSegSq(cx, cz, s.ax, s.az, s.bx, s.bz) <= rSq) return true;
          }
        }
      }
      return false;
    };

    const SUB = 4;
    const qCols = cols - 1, qRows = rows - 1;
    const isSubQuad = new Uint8Array(qRows * qCols);
    const isInsetQuad = new Uint8Array(qRows * qCols);
    for (let r = 0; r < qRows; r++) {
      const z0 = -half + r * step;
      for (let c = 0; c < qCols; c++) {
        const x0 = -half + (c - extra) * step;
        if (insets.some(q => q.replaces(x0, z0))) {
          isInsetQuad[r * qCols + c] = 1;
          continue;
        }
        const cx = x0 + step * 0.5, cz = z0 + step * 0.5;
        if (rimavaWay?.p?.length && rimavaChannel.nearChannel(cx, cz, 32)) {
          isSubQuad[r * qCols + c] = 1;
          continue;
        }
        if (dem.aerialGround?.fine(cx, cz)) {
          isSubQuad[r * qCols + c] = 1;
          continue;
        }
        const y00 = dem.heightAt(x0, z0), y10 = dem.heightAt(x0 + step, z0);
        const y01 = dem.heightAt(x0, z0 + step), y11 = dem.heightAt(x0 + step, z0 + step);
        const relief = Math.max(y00, y10, y01, y11) - Math.min(y00, y10, y01, y11);
        if (relief >= 0.06 && hasCarRoadNear(cx, cz, 28.0)) {
          isSubQuad[r * qCols + c] = 1;
        }
      }
    }
    const subQuads = [];
    for (let r = 0; r < qRows; r++) {
      for (let c = 0; c < qCols; c++) {
        if (isSubQuad[r * qCols + c]) subQuads.push([r, c]);
      }
    }

    const baseCount = cols * rows + insets.reduce((n, q) => n + q.vertices, 0);
    const patchVerts = (SUB + 1) * (SUB + 1);
    const count = baseCount + subQuads.length * patchVerts;
    const pos = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const lock = new Uint8Array(count);
    const seamSnaps = [];
    const idx = [];

    for (let r = 0; r < rows; r++) {
      const z = -half + r * step;
      for (let c = 0; c < cols; c++) {
        const x = -half + (c-extra) * step;
        const y = dem.heightAt(x,z) + rimavaChannel.depthAt(x, z);
        const k = r * cols + c;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        uv[k * 2] = (c-extra) / (res - 1);
        uv[k * 2 + 1] = 1.0 - r / (res - 1);
      }
    }
    for (let r = 0; r < qRows; r++) {
      for (let c = 0; c < qCols; c++) {
        if (isInsetQuad[r * qCols + c] || isSubQuad[r * qCols + c]) continue;
        const i00 = r * cols + c;
        const i10 = i00 + 1;
        const i01 = i00 + cols;
        const i11 = i01 + 1;
        idx.push(i00, i01, i11, i00, i11, i10);
      }
    }
    let first=cols*rows;
    const quadPatch=Int32Array.from(isInsetQuad,v=>-1-v),insetRange=[idx.length,0];
    for(const inset of insets){
      inset.append(dem,pos,uv,idx,cols,rows,extra,first);
      first+=inset.vertices;
    }
    terSubStart = first;
    insetRange[1]=idx.length;
    // Emit 4x4 (3.94 m spacing) subdivided terrain patches along River Rimava & ALL sloped roads.
    // Inset quads (kosickaPumpGround, narcisovaGround, westWorksGround) share the same 4x4 spacing,
    // so only lock boundary vertices touching UN-SUBDIVIDED coarse quads, and record seam snaps so
    // post-carve coarse edge interpolation keeps every seam 100% watertight with zero T-junction cracks!
    const isFine = (r, c) => r >= 0 && r < qRows && c >= 0 && c < qCols && (isSubQuad[r * qCols + c] === 1 || isInsetQuad[r * qCols + c] === 1);
    for (const [r, c] of subQuads) {
      const x0 = -half + (c - extra) * step;
      const z0 = -half + r * step;
      const lockTop = !isFine(r - 1, c);
      const lockBot = !isFine(r + 1, c);
      const lockLeft = !isFine(r, c - 1);
      const lockRight = !isFine(r, c + 1);
      const i00 = r * cols + c, i10 = i00 + 1, i01 = i00 + cols, i11 = i01 + 1;
      const p0 = first;
      quadPatch[r * qCols + c] = p0;
      for (let sr = 0; sr <= SUB; sr++) {
        const fv = sr / SUB;
        const z = z0 + fv * step;
        for (let sc = 0; sc <= SUB; sc++) {
          const fu = sc / SUB;
          const x = x0 + fu * step;
          const k = p0 + sr * (SUB + 1) + sc;
          let snapA = -1, snapB = -1, snapT = 0;
          if (sr === 0 && lockTop) { snapA = i00; snapB = i10; snapT = fu; }
          else if (sr === SUB && lockBot) { snapA = i01; snapB = i11; snapT = fu; }
          else if (sc === 0 && lockLeft) { snapA = i00; snapB = i01; snapT = fv; }
          else if (sc === SUB && lockRight) { snapA = i10; snapB = i11; snapT = fv; }
          const onLockedEdge = snapA >= 0;
          const y = onLockedEdge
            ? pos[snapA * 3 + 1] * (1 - snapT) + pos[snapB * 3 + 1] * snapT
            : dem.heightAt(x, z) + rimavaChannel.depthAt(x, z);
          pos[k * 3] = x;
          pos[k * 3 + 1] = y;
          pos[k * 3 + 2] = z;
          uv[k * 2] = ((c - extra) + fu) / (res - 1);
          uv[k * 2 + 1] = 1.0 - (r + fv) / (res - 1);
          if (onLockedEdge) {
            lock[k] = 1;
            seamSnaps.push(k, snapA, snapB, snapT);
          }
        }
      }
      for (let sr = 0; sr < SUB; sr++) {
        for (let sc = 0; sc < SUB; sc++) {
          const a = p0 + sr * (SUB + 1) + sc;
          const b = a + 1;
          const d = a + (SUB + 1);
          const e = d + 1;
          idx.push(a, d, e, a, e, b);
        }
      }
      first += patchVerts;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const terMesh = new THREE.Mesh(geo, mats.terrainOrtho);
    terMesh.receiveShadow = true;
    cityRoot.add(terMesh);
    terGeo = geo;
    terPos = pos;
    terVertCount = cols * rows;
    terTotalVerts = first;
    terLock = lock;
    terSeamSnaps = seamSnaps;
    terFit = terrainFit54({pos,idx,cols,qCols,qRows,extra,half,step,SUB,quadPatch,insetRange,lock,seamSnaps,count:first});
  }

  const pointHitsCarRoad = (px, pz, skipRoadIdx, extraPad = 0.45) => {
    const k = `${Math.floor(px / SEG_CELL)},${Math.floor(pz / SEG_CELL)}`;
    const arr = carSegGrid.get(k);
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (s.roadIdx === skipRoadIdx) continue;
      const lim = streetWidthAt(allRoads[s.roadIdx],px,pz,s.hw*2)*.5 + extraPad;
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
  const sedliackaLines=hasSedliacka105(buildings3d);
  const okruznaLine=buildings3d?.some(hasOkruznaLine126);
  const skolskaLines=skolskaLines99(buildings3d);
  const kupelnaLine=buildings3d?.some(hasKupelnaLine96);
  const pavilionLine=buildings3d?.some(b=>b.i===3039)&&buildings3d.some(b=>b.i===3032);
  // Use registered openings and the measured loading bay shield. The full
  // survey archive is accessible on demand from the editor.
  const pages=new Set(Object.keys(scanFacades?.surveyViews||{}).map(k=>scanFacades.facades[k]?.[0]).filter(Number.isInteger));
  const loading=loadingSign(scanFacades);
  if(loading && buildings3d?.some(b=>b.i===4104))pages.add(loading.page);
  const loader = new THREE.TextureLoader();
  for(const page of pages) {
    const map=loader.load('/textures/scan-atlases/'+scanFacades.atlases[page]+'?v=32');
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=8;
    mats['scanAtlas_'+page]=new THREE.MeshStandardMaterial({map,roughness:.8});
  }
  if (buildings3d && buildings3d.length) {
    const lod3Group = buildLoD3Buildings(buildings3d, dem, mats, bldBuilder, colliderGrid, scanFacades, photoWalls);
    cityRoot.add(lod3Group);
    if(photoWalls)cityRoot.add(photoWalls.stream());
    const flues=courtyardFlues(buildings3d.find(b=>b.i===2105),BucketBuilder,mats,dem,colliderGrid);
    if(flues)cityRoot.add(flues);
    if(pavilionLine)addPavilionLine(bldBuilder,colliderGrid,dem);
    if(okruznaLine)addOkruznaLine126(bldBuilder,colliderGrid,dem);
    if(kupelnaLine)addKupelnaLine96(bldBuilder,colliderGrid,dem);
    if(sedliackaLines)addSedliackaLines105(bldBuilder,colliderGrid,dem);
    if(skolskaLines)addSkolskaLines99(bldBuilder,colliderGrid,dem,skolskaLines);
  }
  buildKosickaHalls90(bldBuilder, dem, colliderGrid);
  hideOpenGround58(bldBuilder, buildings3d);
  cityRoot.add(bldBuilder.buildMeshes(mats, true, true));

  // Cut uphill hillside terrain vertices cleanly below leveled 0°-tilt paved road corridors
  // across COARSE vertices, ALL 3 terrain insets (kosickaPumpGround, narcisovaGround, westWorksGround),
  // AND 4x4 (3.94 m) subdivided hillside patches — then fuse outer coarse/sub seams for zero cracks!
  if (terGeo && terPos && terTotalVerts > 0) {
    let carved = false;
    const nearBuilding = (x, z) => (
      colliderGrid.contains(x, z) ||
      colliderGrid.contains(x + 2.5, z) || colliderGrid.contains(x - 2.5, z) ||
      colliderGrid.contains(x, z + 2.5) || colliderGrid.contains(x, z - 2.5)
    );
    const carveRange = (kStart, kEnd) => {
      for (let k = kStart; k < kEnd; k++) {
        if (terLock && terLock[k]) continue;
        const vx = terPos[k * 3], vy = terPos[k * 3 + 1], vz = terPos[k * 3 + 2];
        if (rimavaChannel.depthAt(vx, vz) < -0.02) continue;
        const inBld = colliderGrid.contains(vx, vz);
        const canRaise = !inBld && !nearBuilding(vx, vz);
        const gc = Math.floor(vx / SEG_CELL), gr = Math.floor(vz / SEG_CELL);
        let cap = vy;
        let lift = vy;
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
            if (!arr) continue;
            for (let m = 0; m < arr.length; m++) {
              const s = arr[m];
              const rd = allRoads[s.roadIdx];
              if (!rd || rd.bridge) continue;
              const isMajor = rd.t === 'primary' || rd.t === 'secondary';
              const inner = s.hw + (isMajor ? 3.8 : 2.8);
              const outer = s.hw + (isMajor ? 10.5 : 8.5);
              const dSq = distPtSegSq(vx, vz, s.ax, s.az, s.bx, s.bz);
              if (dSq >= outer * outer) continue;
              const dist = Math.sqrt(dSq);
              // Outside the immediate road+curb corridor, never carve beneath a building footprint
              if (inBld && dist > s.hw + 2.2) continue;
              const sdx = s.bx - s.ax, sdz = s.bz - s.az;
              const slSq = Math.max(1e-6, sdx * sdx + sdz * sdz);
              const tP = Math.max(0, Math.min(1, ((vx - s.ax) * sdx + (vz - s.az) * sdz) / slSq));
              const roadYOff = streetProfile(rd)[3];
              const centerY = roadGround(s.ax + tP * sdx, s.az + tP * sdz);
              const ry = centerY + roadYOff - (isMajor ? 0.09 : 0.08);
              if (vy > ry) {
                const w = dist <= inner ? 1 : Math.max(0, 1 - (dist - inner) / (outer - inner));
                const smooth = w * w * (3 - 2 * w);
                const cand = vy * (1 - smooth) + ry * smooth;
                if (cand < cap) cap = cand;
              } else if (canRaise && rd.t !== 'service' && dist > s.hw + 0.5 && dist < s.hw + 5.2) {
                const rIn = s.hw + 1.4, rOut = s.hw + 5.2;
                const target = Math.min(vy + 0.90, centerY + 0.025);
                if (target > vy + 0.005) {
                  const w = dist <= rIn ? 1 : Math.max(0, 1 - (dist - rIn) / (rOut - rIn));
                  const smooth = w * w * (3 - 2 * w);
                  const cand = vy * (1 - smooth) + target * smooth;
                  if (cand > lift) lift = cand;
                }
              }
            }
          }
        }
        if (cap < vy - 0.005) {
          terPos[k * 3 + 1] = cap;
          carved = true;
        } else if (lift > vy + 0.005) {
          terPos[k * 3 + 1] = lift;
          carved = true;
        }
      }
    };
    // Carve coarse grid + ALL 3 terrain insets + ALL 4x4 sub-patches
    carveRange(0, terTotalVerts);
    // Fuse outer 4x4 boundary vertices strictly onto their post-carve coarse edges (zero T-junction cracks!)
    if (terSeamSnaps && terSeamSnaps.length) {
      for (let i = 0; i < terSeamSnaps.length; i += 4) {
        const k = terSeamSnaps[i];
        const a = terSeamSnaps[i + 1];
        const b = terSeamSnaps[i + 2];
        const t = terSeamSnaps[i + 3];
        terPos[k * 3 + 1] = terPos[a * 3 + 1] * (1 - t) + terPos[b * 3 + 1] * t;
      }
    }
    if (carved) {
      terGeo.attributes.position.needsUpdate = true;
      terGeo.computeVertexNormals();
    }
  }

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

  const shop = buildings3d?.some(b=>b.shopParts);
  const joins=pavementJoins(roadBuilder,dem,(x,z,pad)=>pointHitsCarRoad(x,z,-1,pad)||isInsideHlavnePlaza(x,z));
  const lampCandidates=[];
  const pavementWidth = frontageWidths(osm.buildings || buildings3d || []);

  const addStreet = (rawPts, roadW, roadKey, withSidewalks = false, uvLen = 10.0, yOff = 0.17, roadIdx = -1, clipAgainstCarRoads = false, isBridgeCapable = false, isBridge = false, cycle = null) => {
    const pts = subdividePolyline(rawPts, withSidewalks ? 2.1 : 5.0);
    if (pts.length < 2) return;
    const road=allRoads[roadIdx];
    const forecourt=road?.t==='service'&&!isBridge&&dem.kosickaPumpGround&&
      rawPts.some(p=>dem.kosickaPumpGround.delta(...p)!==0);
    // The DEM already carries the approach grade. Blend the additional
    // bridge crown from zero at each joint, including the transverse grade.
    let bridgeLength=0;
    if(isBridge)for(let i=1;i<pts.length;i++)
      bridgeLength+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    const swW = roadW >= 7.2 ? 1.85 : 1.45;
    let vAcc = 0, polyLen = 0;
    for (let k = 1; k < pts.length; k++) polyLen += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    // Check if an explicit bridge crosses TRANSVERSELY over another drivable road in its middle span (e.g. Viaduct #810 over #638).
    // Requires bridgeLength >= 18m and crossing angle < 44 deg (|dot| < 0.72) so short stream bridges (#24, #61, #122) never false-trigger on their own approaches!
    const kLo = Math.max(1, Math.floor(pts.length * 0.22));
    const kHi = Math.min(pts.length - 2, Math.ceil(pts.length * 0.78));
    const bridgeCrossesRoad = isBridge && bridgeLength >= 18.0 && pts.some((p, k) => {
      if (k < kLo || k > kHi) return false;
      const dxB = pts[Math.min(pts.length - 1, k + 1)][0] - pts[Math.max(0, k - 1)][0];
      const dzB = pts[Math.min(pts.length - 1, k + 1)][1] - pts[Math.max(0, k - 1)][1];
      const lnB = Math.max(1e-4, Math.hypot(dxB, dzB));
      const txB = dxB / lnB, tzB = dzB / lnB;
      const gc = Math.floor(p[0] / SEG_CELL), gr = Math.floor(p[1] / SEG_CELL);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
          if (!arr) continue;
          for (let m = 0; m < arr.length; m++) {
            const s = arr[m];
            if (s.roadIdx === roadIdx) continue;
            const oRd = allRoads[s.roadIdx];
            if (!oRd || oRd.bridge) continue;
            const lim = s.hw + 0.2;
            if (distPtSegSq(p[0], p[1], s.ax, s.az, s.bx, s.bz) >= lim * lim) continue;
            const sdx = s.bx - s.ax, sdz = s.bz - s.az;
            const sl = Math.max(1e-4, Math.hypot(sdx, sdz));
            if (Math.abs(txB * (sdx / sl) + tzB * (sdz / sl)) < 0.72) return true;
          }
        }
      }
      return false;
    });

    // Precompute per-vertex geometry, cross-slope datum, and signed multi-class junction ramps so:
    //  1) Every paved road has 0.0° lateral cross-slope (perfectly level left-to-right),
    //  2) Road junctions across ALL classes (primary/secondary/tertiary/residential/service) lock flush
    //     to the authoritative crossing road's horizontal deck across its full carriageway + kerb,
    //  3) Both uphill (-) and downhill (+) joining approaches ramp smoothly back to DEM at <= 0.045 m/m.
    const ROAD_RANK = { trunk: 6, primary: 5, primary_link: 5, secondary: 4, secondary_link: 4, tertiary: 3, tertiary_link: 3, unclassified: 2, residential: 1, living_street: 1, service: 0 };
    const myRank = ROAD_RANK[road?.t] ?? -1;
    const isDrivableRoad = myRank >= 0;
    const segStep = new Float32Array(pts.length);
    const vAccArr = new Float32Array(pts.length);
    const cyArr = new Float32Array(pts.length);
    const hwArr = new Float32Array(pts.length);
    const pxArr = new Float32Array(pts.length);
    const pzArr = new Float32Array(pts.length);
    const liftArr = new Float32Array(pts.length);
    const locked = new Uint8Array(pts.length);
    const gradeArr = new Float32Array(pts.length);
    const deckArr = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const hw = streetWidthAt(road, x, z, roadW) * 0.5;
      let dx, dz;
      if (i === 0) { dx = pts[1][0] - x; dz = pts[1][1] - z; }
      else if (i === pts.length - 1) { dx = x - pts[i - 1][0]; dz = z - pts[i - 1][1]; }
      else { dx = pts[i + 1][0] - pts[i - 1][0]; dz = pts[i + 1][1] - pts[i - 1][1]; }
      const ln = Math.max(1e-4, Math.hypot(dx, dz));
      const tx = dx / ln, tz = dz / ln;
      const px = -tz, pz = tx;
      if (i > 0) {
        segStep[i] = Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
        vAcc += segStep[i];
      }
      vAccArr[i] = vAcc;
      hwArr[i] = hw;
      pxArr[i] = px;
      pzArr[i] = pz;
      const deck = cycle || (roadIdx >= 0 && isDrivableRoad) ? deckLevel(dem, x, z) : null;
      const cy = deck ? deck.y : dem.heightAt(x, z);
      deckArr[i] = deck ? deck.w : 0;
      cyArr[i] = cy;
      const dL = dem.heightAt(x + px * hw, z + pz * hw);
      const dR = dem.heightAt(x - px * hw, z - pz * hw);
      const myGrade = Math.abs(dL - dR) / Math.max(0.1, 2 * hw);
      gradeArr[i] = myGrade;

      if (isDrivableRoad && myRank < 5 && roadIdx >= 0 && !isBridge && !(dem.kosickaPumpGround && dem.kosickaPumpGround.delta(x, z) !== 0)) {
        const gc = Math.floor(x / SEG_CELL), gr = Math.floor(z / SEG_CELL);
        let bestDist = Infinity;
        let bestDelta = 0;
        let hitLock = false;
        const nearEnd = i <= 2 || i >= pts.length - 3;
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
            if (!arr) continue;
            for (let m = 0; m < arr.length; m++) {
              const s = arr[m];
              if (s.roadIdx === roadIdx) continue;
              const otherRd = allRoads[s.roadIdx];
              if (!otherRd || otherRd.bridge) continue;
              const otherRank = ROAD_RANK[otherRd.t] ?? -1;
              if (otherRank < 0) continue;
              const lim = s.hw + 2.2;
              const dSq = distPtSegSq(x, z, s.ax, s.az, s.bx, s.bz);
              if (dSq > lim * lim) continue;
              const dist = Math.sqrt(dSq);
              const sdx = s.bx - s.ax, sdz = s.bz - s.az;
              const sl = Math.max(1e-4, Math.hypot(sdx, sdz));
              const stx = sdx / sl, stz = sdz / sl;
              const absDot = Math.abs(tx * stx + tz * stz);
              if (absDot > 0.78) continue;
              const tProj = Math.max(0, Math.min(1, ((x - s.ax) * sdx + (z - s.az) * sdz) / (sl * sl)));
              const cxOther = s.ax + tProj * sdx, czOther = s.az + tProj * sdz;
              const opx = -stz, opz = stx;
              const odL = dem.heightAt(cxOther + opx * s.hw, czOther + opz * s.hw);
              const odR = dem.heightAt(cxOther - opx * s.hw, czOther - opz * s.hw);
              const otherGrade = Math.abs(odL - odR) / Math.max(0.1, 2 * s.hw);
              if (otherGrade < 0.014) continue;
              const otherLeads =
                otherRank > myRank ||
                (otherRank === myRank && s.hw > hw + 0.25) ||
                (otherRank === myRank && Math.abs(s.hw - hw) <= 0.25 && otherGrade > myGrade + 0.008);
              if (!otherLeads) continue;
              const otherCy = roadGround(cxOther, czOther);
              hitLock = true;
              if (otherCy > cy + 0.03 && dist < bestDist) {
                bestDist = dist;
                bestDelta = Math.min(0.62, otherCy - cy);
              }
            }
          }
        }
        if (hitLock) locked[i] = 1;
        liftArr[i] = bestDelta;
      }
    }
    if (roadIdx >= 0 && isDrivableRoad && myRank < 5 && !isBridge) {
      const maxRate = 0.045;
      for (let i = 1; i < pts.length; i++) {
        if (!locked[i]) liftArr[i] = Math.max(liftArr[i], liftArr[i - 1] - maxRate * segStep[i]);
      }
      for (let i = pts.length - 2; i >= 0; i--) {
        if (!locked[i]) liftArr[i] = Math.max(liftArr[i], liftArr[i + 1] - maxRate * segStep[i + 1]);
      }
    }

    const lockSmooth = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      let v = locked[i];
      if (i > 0) v = Math.max(v, locked[i - 1] * 0.65);
      if (i + 1 < pts.length) v = Math.max(v, locked[i + 1] * 0.65);
      if (i > 1) v = Math.max(v, locked[i - 2] * 0.30);
      if (i + 2 < pts.length) v = Math.max(v, locked[i + 2] * 0.30);
      lockSmooth[i] = v;
    }

    const Lr = [], Rr = [], Lc = [], Rc = [], Ls = [], Rs = [], vs = [], onBridge = [], outNormals = [];
    const surf54 = roadKey === 'roadPlain' && roadIdx >= 0 ? roadSurface54(mats, roadIdx, road) : null;
    const cuts54 = withSidewalks && roadIdx >= 0 ? sidewalkCuts54(roadIdx, road, pts, vAccArr) : null;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const hw = hwArr[i], px = pxArr[i], pz = pzArr[i], cy = cyArr[i];
      const vHere = vAccArr[i];
      const rDist = isBridgeCapable ? distToRiver(x, z) : 999;
      const riverRaw = Math.max(0, 1 - (rDist / 24) ** 2);
      const river = riverRaw * riverRaw * (3 - 2 * riverRaw);
      const run = Math.min(16, bridgeLength * 0.48);
      const ramp = run > 0 ? Math.max(0, Math.min(1, vHere / run, (bridgeLength - vHere) / run)) : 0;
      const weight = ramp * ramp * (3 - 2 * ramp);
      // SRF1-calibrated Rimava bridge deck (+0.28/+0.34 m above bank DEM -> +2.5 m headroom over excavated river);
      // L. Svobodu #632 DEM already includes the concrete slab (+0.05 m matches 2026 SRF1 +0.87 m).
      const riverH = bridgeCrossesRoad ? 0.30 : (roadIdx === 632 ? 0.05 : 0.28);
      const deckH = bridgeCrossesRoad ? 0.30 : (roadIdx === 632 ? 0.05 : 0.34);
      const bridgeLift = deckArr[i] > .5 ? 0 : riverH * river * (1 - weight) + deckH * Math.min(1, run / 10) * weight;
      const bridge = isBridge || (isBridgeCapable && rDist < 15.0);
      const blend = Math.min(1, Math.max(0, (gradeArr[i] - 0.002) / 0.008));
      const roadDatum = cy + liftArr[i];
      const liftBlend = Math.min(1, Math.abs(liftArr[i]) / 0.06);
      const flatten = roadKey === 'waterRimava' ? 1 : Math.max(blend, liftBlend, lockSmooth[i], weight, river, Math.min(1, deckArr[i] * 4));
      onBridge.push(bridge);
      outNormals.push([px, pz]);
      const at = (offset, raise = 0) => {
        const u = x + px * offset, v = z + pz * offset;
        const dUV = dem.heightAt(u, v);
        const y = roadKey === 'waterRimava' ? cy : roadDatum * flatten + dUV * (1 - flatten);
        return [u, y + yOff + bridgeLift + raise, v];
      };
      Lr.push(at(hw));
      Rr.push(at(-hw));
      if (withSidewalks) {
        const width = sign => {
          const w = bridge ? swW : pavementWidth(x+sign*px*hw,z+sign*pz*hw,sign*px,sign*pz,swW);
          return cuts54 ? cuts54.width(sign > 0 ? 'L' : 'R', vHere, w) : w;
        };
        const swOuter = (sign, wSide) => {
          const p = at(sign * (hw + wSide), 0.06);
          if (!bridge && blend > 0.1) {
            const dUV = deckArr[i] ? cy : dem.heightAt(p[0], p[2]);
            p[1] += Math.max(-0.05, Math.min(0.04, (dUV - cy) * 0.15)) * blend;
          }
          return p;
        };
        Lc.push(at(hw + .12, .09));
        Rc.push(at(-hw - .12, .09));
        Ls.push(swOuter(1, width(1)));
        Rs.push(swOuter(-1, width(-1)));
      }
      vs.push(vHere / uvLen);
    }
    if (withSidewalks) {
      const baseBlocked = (x,z,pad = .15) => pointHitsCarRoad(x,z,roadIdx,pad) || isInsideHlavnePlaza(x,z)
        || (shop && road?.n==='Rybárska' && isShopForecourt(x,z));
      const sideBlocked = (side) => cuts54 ? cuts54.blocked(side ? 'L' : 'R', sideBlocked90(side)) : sideBlocked90(side);
      const sideBlocked90 = (side) => {
        const gPts = roadIdx >= 0 ? sidewalkGrass90[`${roadIdx}_${side}`] : null;
        if (!gPts) return baseBlocked;
        return (x, z, pad = .06) => {
          if (baseBlocked(x, z, pad)) return true;
          for (let k = 0; k < gPts.length; k += 2) {
            const dx = x - gPts[k], dz = z - gPts[k + 1];
            if (dx * dx + dz * dz < 8.5) return true;
          }
          return false;
        };
      };
      const swMask = roadIdx >= 0 ? sidewalkMask90[String(roadIdx)] : null;
      const allowL = (!swMask || swMask[1]) && !cuts54?.none('L');
      const allowR = (!swMask || swMask[0]) && !cuts54?.none('R');
      if (allowL) {
        addSidewalk(roadBuilder,dem,Lr,Lc,Ls,vs,onBridge,sideBlocked(1),joins.collect,
          allRoads[roadIdx]?.n?.match(/hlavné námestie/i)?null:lampCandidates,roadW*.5);
      }
      if (allowR) {
        addSidewalk(roadBuilder,dem,Rr,Rc,Rs,vs,onBridge,sideBlocked(0),joins.collect,null,roadW*.5);
      }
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
    const addBridgePier = (cx, cz, yTop) => {
      const yBot = dem.heightAt(cx, cz) - 3.8;
      const r = 0.42;
      roadBuilder.addQuad('stonePlinth', [cx - r, yBot, cz + r], [cx + r, yBot, cz + r], [cx + r, yTop, cz + r], [cx - r, yTop, cz + r], [0, 0], [1, 0], [1, 2], [0, 2], [0, 0, 1]);
      roadBuilder.addQuad('stonePlinth', [cx + r, yBot, cz - r], [cx - r, yBot, cz - r], [cx - r, yTop, cz - r], [cx + r, yTop, cz - r], [0, 0], [1, 0], [1, 2], [0, 2], [0, 0, -1]);
      roadBuilder.addQuad('stonePlinth', [cx + r, yBot, cz + r], [cx + r, yBot, cz - r], [cx + r, yTop, cz - r], [cx + r, yTop, cz + r], [0, 0], [1, 0], [1, 2], [0, 2], [1, 0, 0]);
      roadBuilder.addQuad('stonePlinth', [cx - r, yBot, cz - r], [cx - r, yBot, cz + r], [cx - r, yTop, cz + r], [cx - r, yTop, cz - r], [0, 0], [1, 0], [1, 2], [0, 2], [-1, 0, 0]);
    };

    let pierAcc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      if (!inWorld(...pts[i],56)) continue;
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5;
      const mz = (pts[i][1] + pts[i + 1][1]) * 0.5;
      if (clipAgainstCarRoads && pointHitsCarRoad(mx, mz, -1, 0.25)) continue;
      const v0 = vs[i], v1 = vs[i + 1];
      if(forecourt){
        // The narrow ramp and curved edges of the service lanes cross
        // several 1.97 m terrain triangles. Keep their original plan and
        // UVs, draping each face independently over the corrected grade.
        const along=Math.ceil(Math.max(1,
          Math.hypot(Lr[i][0]-Lr[i+1][0],Lr[i][2]-Lr[i+1][2]),
          Math.hypot(Rr[i][0]-Rr[i+1][0],Rr[i][2]-Rr[i+1][2]))/.8);
        const across=Math.ceil(roadW/.8);
        const point=(u,v)=>{
          const at=j=>(1-v)*((1-u)*Lr[i][j]+u*Rr[i][j])+v*((1-u)*Lr[i+1][j]+u*Rr[i+1][j]);
          const x=at(0),z=at(2);
          return [x,dem.heightAt(x,z)+yOff+(1-v)*liftArr[i]+v*liftArr[i+1],z];
        };
        for(let l=0;l<along;l++)for(let k=0;k<across;k++){
          const a=k/across,b=(k+1)/across,c=l/along,d=(l+1)/along;
          const s=v0+(v1-v0)*c,t=v0+(v1-v0)*d;
          roadBuilder.addQuad(surf54?surf54(vAccArr[i]):roadKey,point(a,c),point(a,d),point(b,d),point(b,c),
            [a,s],[a,t],[b,t],[b,s],[0,1,0]);
        }
      }else {
        roadBuilder.addQuad(surf54?surf54(vAccArr[i]):roadKey,Lr[i],Lr[i+1],Rr[i+1],Rr[i],[0,v0],[0,v1],[1,v1],[1,v0],[0,1,0],cycle?.rgb);
        if(cycle)addCycleLine(roadBuilder,[Lr[i],Lr[i+1]],[Rr[i],Rr[i+1]],cycle,vAccArr[i]);
      }

      // Embankment concrete curb skirt ONLY on hillside roads WITHOUT sidewalks (sidewalks already close their own curbConcrete lip)
      // and NEVER where another car road joins, so no dark wall wedge ever pokes across a T-junction!
      const isJunctionRampEnd = (i === 0 || i === pts.length - 2) && (Math.abs(liftArr[i]) > 0.04 || Math.abs(liftArr[i + 1]) > 0.04);
      if (roadKey !== 'waterRimava' && !(cycle && deckArr[i] + deckArr[i + 1] > .1) && !withSidewalks && !forecourt && !isJunctionRampEnd && !(onBridge[i] || onBridge[i + 1])) {
        const Lp0 = Lr[i], Lp1 = Lr[i + 1];
        const Rp0 = Rr[i], Rp1 = Rr[i + 1];
        const nA = outNormals[i], nB = outNormals[i + 1];
        for (const [pA, pB, sgn] of [[Lp0, Lp1, 1], [Rp0, Rp1, -1]]) {
          if (pointHitsCarRoad(pA[0], pA[2], roadIdx, 2.4) || pointHitsCarRoad(pB[0], pB[2], roadIdx, 2.4)) continue;
          const gA = dem.heightAt(pA[0], pA[2]), gB = dem.heightAt(pB[0], pB[2]);
          if (pA[1] - gA > 0.28 && pB[1] - gB > 0.28) {
            const tA = [pA[0], pA[1] - 0.04, pA[2]];
            const tB = [pB[0], pB[1] - 0.04, pB[2]];
            const bA = [pA[0], Math.min(gA - 0.35, tA[1] - 0.25), pA[2]];
            const bB = [pB[0], Math.min(gB - 0.35, tB[1] - 0.25), pB[2]];
            const outN = [(nA[0] + nB[0]) * 0.5 * sgn, 0, (nA[1] + nB[1]) * 0.5 * sgn];
            roadBuilder.addQuad('curbConcrete', bA, bB, tB, tA, [0, 0], [1, 0], [1, 0.5], [0, 0.5], outN);
          }
        }
      }

      // True 3D spanning bridges: thick reinforced-concrete girders, underside deck, abutments, river piers & guardrails!
      if ((isBridgeCapable || isBridge) && (onBridge[i] || onBridge[i + 1])) {
        const Lp0 = withSidewalks ? Ls[i] : Lr[i];
        const Lp1 = withSidewalks ? Ls[i + 1] : Lr[i + 1];
        const Rp0 = withSidewalks ? Rs[i] : Rr[i];
        const Rp1 = withSidewalks ? Rs[i + 1] : Rr[i + 1];
        const nA = outNormals[i], nB = outNormals[i + 1];
        const girderD = bridgeCrossesRoad ? 0.24 : 0.88;
        const soffitD = bridgeCrossesRoad ? 0.14 : 0.86;
        const prevOn = i > 0 && onBridge[i - 1];
        const nextOn = i + 2 < pts.length && onBridge[i + 2];
        // Concrete deck fascia & structural side girders + twin steel railings
        for (const [pA, pB, sgn] of [[Lp0, Lp1, 1], [Rp0, Rp1, -1]]) {
          add3DStripBox('stonePlinth', pA, pB, nA, nB, sgn, -0.35, 0.28, -girderD, 0.38);
          add3DStripBox('anthraciteMetal', pA, pB, nA, nB, sgn, 0.10, 0.18, 0.58, 0.64);
          add3DStripBox('anthraciteMetal', pA, pB, nA, nB, sgn, 0.09, 0.19, 0.92, 1.00);
          addStanchion(pA, nA, sgn);
          if (!nextOn) addStanchion(pB, nB, sgn);
        }
        // Solid underside soffit slab anchored strictly BELOW asphalt edges Lr/Rr (never raised sidewalk Ls/Rs!)
        const uL0 = [Lp0[0], Lr[i][1] - soffitD, Lp0[2]], uL1 = [Lp1[0], Lr[i + 1][1] - soffitD, Lp1[2]];
        const uR0 = [Rp0[0], Rr[i][1] - soffitD, Rp0[2]], uR1 = [Rp1[0], Rr[i + 1][1] - soffitD, Rp1[2]];
        roadBuilder.addQuad('stonePlinth', uR0, uR1, uL1, uL0, [0, 0], [1, 0], [1, 1], [0, 1], [0, -1, 0]);
        // Concrete bridge piers standing in the river channel every ~10 m + end abutments (skip piers inside underpass road!)
        const segL = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        pierAcc += segL;
        if ((!prevOn || !nextOn || pierAcc >= 10.5) && (!bridgeCrossesRoad || !prevOn || !nextOn)) {
          pierAcc = 0;
          const pY = Math.min(Lr[i][1], Rr[i][1]) - (soffitD - 0.02);
          addBridgePier(Lr[i][0] * 0.72 + Rr[i][0] * 0.28, Lr[i][2] * 0.72 + Rr[i][2] * 0.28, pY);
          addBridgePier(Lr[i][0] * 0.28 + Rr[i][0] * 0.72, Lr[i][2] * 0.28 + Rr[i][2] * 0.72, pY);
        }
      }
    }
  };

  const roundaboutZones = [];
  for (let i = 0; i < allRoads.length; i++) {
    const r = allRoads[i];
    const p = r.p || [];
    if (p.length < 2) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of p) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const cx = (minX + maxX) * 0.5, cz = (minZ + maxZ) * 0.5;
    const rad = Math.max(maxX - minX, maxZ - minZ) * 0.5;
    const dClose = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]);
    const isTurningLoop = p.length >= 6 && dClose < 2.0 && rad > 3 && rad < 35 && streetProfile(r)[4];
    if (r.roundabout || isTurningLoop) {
      roundaboutZones.push({ cx, cz, exclR: rad + 22.0 });
    }
  }
  const isNearRoundabout = (x, z) => {
    for (let i = 0; i < roundaboutZones.length; i++) {
      const z0 = roundaboutZones[i];
      if (Math.hypot(x - z0.cx, z - z0.cz) < z0.exclR) return true;
    }
    return false;
  };

  for (let rIdx = 0; rIdx < allRoads.length; rIdx++) {
    const rd = allRoads[rIdx];
    const rt = rd.t || '';
    const pts = rd.p || [];
    const [baseKey, w, rawSw, yOff, isCarRoad] = streetProfile(rd);
    // Avoid duplicate colliding bridge sidewalks on Jánošíkova #110, P. Hostinského #192 (parallel OSM footbridges) & highway bridge #1046
    const sw = (rIdx === 110 || rIdx === 192 || rIdx === 1046) ? false : rawSw;
    const isHlavneStreet = rd.n && /hlavné námestie/i.test(rd.n);
    const daxnera = rt === 'pedestrian' && rd.n === 'Námestie Š. M. Daxnera';
    const key = isHlavneStreet ? 'hlavneRoadGranite' : daxnera ? 'sidewalk' : rd.plain ? 'roadPlain' : baseKey;
    const uvLen = isHlavneStreet ? 10.0 : daxnera ? 4.2 : 11.0;
    if (!pavePovstania(roadBuilder,dem,rd,cityRoot,colliderGrid,mats)) {
      // Daxnera crosses several streets. Its paving sits below asphalt,
      // so let it run under the junction instead of cutting 5 m at a time.
      if(!rd.area53)addStreet(pts, w, key, sw, uvLen, yOff, rIdx, !isCarRoad && !daxnera, isCarRoad && rt !== 'service', Boolean(rd.bridge));
      if(rd.apron||rd.turningArea)addTurningSurface(roadBuilder,dem,rd,triangulatePolyXZ);
    }

    // A long street's midpoint can be several blocks from the car.
    // Index the same polyline that drives the visible road, including bends.
    if (rd.n) for(let j=1;j<pts.length;j++) {
      const [ax,az]=pts[j-1], [bx,bz]=pts[j];
      streetIndex.push({name:rd.n,ax,az,bx,bz});
    }
    if (['primary', 'secondary', 'tertiary'].includes(rt) && !rd.roundabout && !rd.oneway && !rd.bridge && pts.length >= 2) {
      const dClose = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
      const m = pts[Math.floor(pts.length / 2)];
      if (dClose >= 15.0 && Math.hypot(m[0] + 300, m[1] + 50) < 1100) {
        const sub = subdividePolyline(pts, 10.0);
        const cum = [0];
        for (let k = 1; k < sub.length; k++) {
          cum.push(cum[k - 1] + Math.hypot(sub[k][0] - sub[k - 1][0], sub[k][1] - sub[k - 1][1]));
        }
        const totalLen = cum[cum.length - 1];
        if (totalLen >= 105.0) {
          let bestRun = [], curRun = [];
          for (let k = 0; k < sub.length; k++) {
            const ok = cum[k] >= 14.0 && cum[k] <= totalLen - 14.0 && !isNearRoundabout(sub[k][0], sub[k][1]);
            if (ok) curRun.push(sub[k]);
            else {
              if (curRun.length > bestRun.length) bestRun = curRun;
              curRun = [];
            }
          }
          if (curRun.length > bestRun.length) bestRun = curRun;
          if (bestRun.length >= 8) trafficPaths.push(bestRun);
        }
      }
    }
  }

  // Shared car-road surface elevation query (expanded +1.05 m kerb shoulder so uphill walks & parkLawns NEVER poke above flattened car lanes!)
  const carRoadHeightAt = (px, pz) => {
    const gc = Math.floor(px / SEG_CELL), gr = Math.floor(pz / SEG_CELL);
    let bestY = null;
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const s = arr[i];
          const rd = allRoads[s.roadIdx];
          if (!rd || rd.bridge) continue;
          const hw = streetWidthAt(rd, px, pz, s.hw * 2) * 0.5;
          const lim = hw + 1.05;
          const dSq = distPtSegSq(px, pz, s.ax, s.az, s.bx, s.bz);
          if (dSq >= lim * lim) continue;
          const sdx = s.bx - s.ax, sdz = s.bz - s.az;
          const slSq = Math.max(1e-6, sdx * sdx + sdz * sdz);
          const tP = Math.max(0, Math.min(1, ((px - s.ax) * sdx + (pz - s.az) * sdz) / slSq));
          const ry = roadGround(s.ax + tP * sdx, s.az + tP * sdz) + streetProfile(rd)[3];
          const d = Math.sqrt(dSq);
          // Full clamp inside hw + 0.35 m; smooth rise up to +0.16 m across outer shoulder (hw+0.35..hw+1.05)
          const allow = d <= hw + 0.35 ? ry : ry + ((d - (hw + 0.35)) / 0.70) * 0.16;
          if (bestY === null || allow < bestY) bestY = allow;
        }
      }
    }
    return bestY;
  };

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
    const nearCarBridge = (px, pz) => {
      const gc = Math.floor(px / SEG_CELL), gr = Math.floor(pz / SEG_CELL);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const arr = carSegGrid.get(`${gc + dc},${gr + dr}`);
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const s = arr[i];
            const rd = allRoads[s.roadIdx];
            if (!rd || !rd.bridge) continue;
            if (distPtSegSq(px, pz, s.ax, s.az, s.bx, s.bz) < 81.0) return true;
          }
        }
      }
      return false;
    };
    addMappedWalks(roadBuilder,dem,mats,walkFits54(osm.walks),addZebraCrosswalk,carRoadHeightAt,nearCarBridge,terFit?.topAt);

    for (let rIdx = 0; rIdx < allRoads.length; rIdx++) {
      const rd = allRoads[rIdx];
      const rt = rd.t || '';
      const cfg = streetProfile(rd);
      if (!cfg[4] || rd.bridge) continue;
      const pts = rd.p || [];
      if (pts.length < 2) continue;
      // Round the exposed road ends without extending the junction over the kerbs.
      const ends = [
        [pts[0], pts[1]],
        [pts[pts.length - 1], pts[pts.length - 2]],
      ];
      for (const [ep, adj] of ends) {
        const [ex, ez] = ep;
        const rad=streetWidthAt(rd,ex,ez,cfg[1])*.5;
        if (!inWorld(ex,ez,66) || isInsideHlavnePlaza(ex, ez) || distToRiver(ex, ez) < 22) continue;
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
          if (['primary', 'secondary', 'tertiary'].includes(rt) && !seenZebra.has(zk) && !(osm.walks && rd.sourceWay)) {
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

  // Render REAL OSM park lawn polygons (subdivided on hills and strictly clamped below hillside car roads!)
  for (const pk of (osm.parks || [])) {
    let pts = pk.p || [];
    if (pts.length < 3) continue;
    if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts = pts.slice(0, -1);
    if (pts.length < 3) continue;
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (!inWorld(cx,cz)) continue;
    if (Math.hypot(cx + 322, cz + 104.5) < 16) continue;
    if (renderSportsPitch90(pk, pts, roadBuilder, dem, triangulatePolyXZ, colliderGrid)) continue;
    if (renderCemetery68(pk, pts, roadBuilder, dem, colliderGrid)) continue;
    // Skip huge outer rural meadow polygons (orthophoto terrain already paints them green; avoids 5 m floating hillside sheets)
    if (pk.t === 'meadow') {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const p of pts) {
        if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
        if (p[1] < minZ) minZ = p[1]; if (p[1] > maxZ) maxZ = p[1];
      }
      if ((maxX - minX) * (maxZ - minZ) > 35000) continue;
    }
    const alley = pk.n === 'Alej dejateľov';
    const isCemOrPlay = pk.t === 'cemetery' || pk.n === 'Detské dopravné ihrisko';
    const level = isCemOrPlay ? 0.045 : 0.055;
    const maxEdgeSq = alley ? 16 : (pk.t === 'cemetery' ? 36 : 64);
    const parkPt = (p) => {
      let y = dem.heightAt(p[0], p[1]) + level;
      const ry = carRoadHeightAt(p[0], p[1]);
      if (ry !== null && y > ry - 0.055) y = ry - 0.055;
      return [p[0], y, p[1]];
    };
    function lawn(a, b, c, depth = 0) {
      if (depth < 7) {
        const dist = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
        const ab = dist(a, b), bc = dist(b, c), ca = dist(c, a);
        if (Math.max(ab, bc, ca) > maxEdgeSq) {
          if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a];
          else if (ca >= ab) [a, b, c] = [c, a, b];
          const m = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
          lawn(a, m, c, depth + 1);
          lawn(m, b, c, depth + 1);
          return;
        }
      }
      const tcx = (a[0] + b[0] + c[0]) / 3, tcz = (a[1] + b[1] + c[1]) / 3;
      if (pointHitsCarRoad(tcx, tcz, -1, -0.15)) return;
      roadBuilder.addTri(
        'parkLawn',
        parkPt(a), parkPt(b), parkPt(c),
        [a[0] / 8, a[1] / 8], [b[0] / 8, b[1] / 8], [c[0] / 8, c[1] / 8],
        [0, 1, 0]
      );
    }
    for (const [a,b,c] of triangulatePolyXZ(pts)) lawn(pts[a],pts[b],pts[c],0);
  }

  addPlaygrounds53(roadBuilder, dem, colliderGrid);
  addPlaygrounds53(roadBuilder, dem, colliderGrid, furniture54);
  (osm.cycleways || []).forEach((cw, i) => addStreet(cw.p || [], 2.8, 'cycleway', false, 6.0, 0.140, -1, true, false, false, cycleStyle(i)));
  addCycleBridges(roadBuilder, dem);
  addRailways(osm.railways || [], roadBuilder, dem, inWorld, {crossing: (x, z) => {
    if (!pointHitsCarRoad(x, z, -1, 0.6)) return null;
    const deck = deckLevel(dem, x, z, 7);
    return deck && deck.y - dem.heightAt(x, z) > 1.5 ? null : dem.heightAt(x, z) + 0.165;
  }});
  for (const [wi, ww] of (osm.waterways || []).entries()) {
    const isRiver = ww.t === 'river';
    if(isRiver && ww.n==='Rimava'){
      buildRimava(ww.p,dem,mats,roadBuilder);
      continue;
    }
    for (const part of isRiver ? [ww.p || []] : openStream54(wi, ww)) addStreet(part, isRiver ? 16.0 : 3.4, 'waterRimava', false, 12.0, isRiver ? 0.085 : 0.072);
  }
  addCulverts54(roadBuilder, dem, carRoadHeightAt);
  addParking54(roadBuilder, dem, terFit?.topAt, (x, z) => colliderGrid.contains(x, z));
  addParkingLots55(roadBuilder, dem, terFit?.topAt, (x, z) => colliderGrid.contains(x, z), carRoadHeightAt, triangulatePolyXZ);
  for (const wa of (osm.waterAreas || [])) {
    let pts = wa.p || [];
    if (pts.length < 3) continue;
    if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts = pts.slice(0, -1);
    if (pts.length < 3) continue;
    const wy = pts.reduce((s, p) => s + dem.heightAt(p[0], p[1]), 0) / pts.length + 0.09;
    for (const [ia, ib, ic] of triangulatePolyXZ(pts)) {
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (!inWorld(a[0],a[1],56)) continue;
      roadBuilder.addTri('waterRimava', [a[0], wy, a[1]], [b[0], wy, b[1]], [c[0], wy, c[1]], [a[0] / 12, a[1] / 12], [b[0] / 12, b[1] / 12], [c[0] / 12, c[1] / 12], [0, 1, 0]);
    }
  }
  // Paved municipal parking lots & plazas (2026 SRF1 & May 2026 panorama calibrated — zero paving over lawns/buildings!)
  {
    const lots = [
      // [cx, cz, width, depth, rotY, matKey, tileM, allowUnderCanopy]
      [-450.3, -47.6, 32.0, 16.0, 0.6909, 'parkingLot', 10.5, false], // Pošta Rimavská Sobota 1 & Čierny orol SW (trimmed off v>+2 lawn)
      [-115.0, -45.0, 68.0, 40.0, 0.6900, 'parkingLot', 11.0, false], // Kaufland parking lot (building-clipped)
      [-82.0, -68.0, 44.0, 26.0, 0.6900, 'parkingLot', 11.0, false],  // Kaufland NE entrance apron meeting Francisciho (road/building-clipped)
      [-757.2, -245.8, 20.0, 14.0, 0.2500, 'parkingLot', 11.0, false],// Lidl Sídlisko Západ parking lot (trimmed off NW lawn)
      [108.5, 244.0, 28.0, 18.0, 0.4500, 'parkingLot', 11.0, false],  // Billa parking lot (trimmed off W corner lawn)
      [-188.0, 74.0, 54.0, 24.0, 0.6930, 'sidewalk', 6.5, false],     // Dom Kultúry forecourt plaza
      [-62.0, -142.0, 56.0, 30.0, 0.6900, 'sidewalk', 6.5, false],    // Námestie M. Tompu plaza
      [-92.5, 427.5, 16.5, 11.5, 0.9630, 'sidewalk', 5.5, false],     // Teátrium (P. Hostinského 2593) front paver plaza
      [-94.2, 413.0, 17.0, 22.0, 0.9630, 'parkingLot', 10.5, false],  // Teátrium NNE customer parking lot!
      [851.1, 931.0, 42.0, 11.5, -0.7690, 'sidewalk', 6.5, false],    // STK u Myšiaka (Školská 38/A) paved apron only — preserves E grass bank!
      [803.5, 673.5, 25.5, 16.0, -2.2250, 'sidewalk', 6.5, false],    // MIMESIS Nábytok & Studio (Školská 2418) concrete forecourt!
      [500.0, -112.0, 78.0, 48.0, -0.6100, 'parkingLot', 11.0, true], // Autobusová stanica Rimavská Sobota (#3114/#3115 canopies!) tarmac & bus bays!
      ...lots53,
    ];
    for (const [lcx, lcz, lw, ld, rot, matKey, tileM, allowUnderCanopy] of lots) {
      if (inLot55(lcx, lcz)) continue; // v55: the measured lot replaces the older rectangle
      const c = Math.cos(rot), s = Math.sin(rot);
      const segU = 16, segV = 16;
      const toW = (fu, fv) => {
        const lx = (fu - 0.5) * lw;
        const lz = (fv - 0.5) * ld;
        const wx = lcx + lx * c + lz * s;
        const wz = lcz - lx * s + lz * c;
        return [wx, dem.heightAt(wx, wz) + 0.125, wz];
      };
      for (let iu = 0; iu < segU; iu++) {
        for (let iv = 0; iv < segV; iv++) {
          const u0 = iu / segU, u1 = (iu + 1) / segU;
          const v0 = iv / segV, v1 = (iv + 1) / segV;
          const q00 = toW(u0, v0), q01 = toW(u0, v1), q11 = toW(u1, v1), q10 = toW(u1, v0);
          const mx = 0.25 * (q00[0] + q01[0] + q11[0] + q10[0]);
          const mz = 0.25 * (q00[2] + q01[2] + q11[2] + q10[2]);
          // Never let a flat lot quad poke through any leveled paved car road or sit inside a solid building footprint!
          if (
            (!allowUnderCanopy && colliderGrid.contains(mx, mz)) ||
            pointHitsCarRoad(mx, mz, -1, 0.55) ||
            pointHitsCarRoad(q00[0], q00[2], -1, 0.35) ||
            pointHitsCarRoad(q01[0], q01[2], -1, 0.35) ||
            pointHitsCarRoad(q11[0], q11[2], -1, 0.35) ||
            pointHitsCarRoad(q10[0], q10[2], -1, 0.35)
          ) continue;
          roadBuilder.addQuad(
            matKey,
            q00, q01, q11, q10,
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
  joins.finish();
  const schoolTrees=addSchoolTracks122(roadBuilder,dem,colliderGrid,buildings3d);
  const shopCars = [];
  if (shop) addShopForecourt(roadBuilder,dem,colliderGrid,shopCars);
  cityRoot.add(roadBuilder.buildMeshes(mats, false, true));

  // =========================================================================
  // 4. Tree crowns from the orthophoto and registered SRF1 returns.
  // =========================================================================
  {
    function sequence(seed){
      return ()=>{
        seed=(seed*16807)%2147483647;
        return (seed-1)/2147483646;
      };
    }
    const originalRandom=sequence(4201),garageRandom=sequence(7711);
    garageTreeCollisions(colliderGrid);

    const plazaTrees = [
      // NW side lawns (lush round green clusters framing the corner + 2 SRF1-verified dominant NW trees!)
      [-378, -104, 5.6], [-372, -109, 5.4], [-366, -114, 5.8], [-359, -119, 5.5], [-352, -125, 5.8],
      [-344, -131, 5.6], [-335, -138, 6.0], [-324, -138, 5.6], [-339, -111, 14.5],
      // SW side lawns (compact globular clusters + SRF1 tree at -349,-115 replacing ghost at -370,-85)
      [-377, -92, 5.4], [-349, -115, 12.8], [-354, -67, 5.6], [-348, -60, 5.4],
      [-342, -54, 5.6], [-345, -67, 5.2], [-352, -74, 5.2],
      // SE side lawns
      [-302, -46, 5.8], [-294, -54, 5.5], [-286, -62, 5.6], [-276, -70, 5.8], [-276, -83, 5.8],
      // NE side behind church (moved off sidewalk onto church lawn)
      [-289, -98, 6.0], [-295.5, -109.5, 5.8],
    ];
    // Kuzmányho 627/9. The crown overlaps the low roof at its back.
    // Trunk below its estimated centre in the court, based on the
    // orthophoto and the high returns from passes 20 and 30.
    const kuzmanyhoCourt=[[8,-133.19,15.4,.604]];
    const courtyard=buildings3d?.some(isKupelnaCourt)?kupelnaTrees:[];
    const island=buildings3d?.find(b=>b.i===2797);
    const chestnuts=island?openSite102(island)?.trees??[]:[];
    const lowCrowns=chestnuts.concat(schoolTrees);
    const treePts = plazaTrees.concat(amphitheatreTrees,cityTrees,sobotkaTrees,extraTrees,
      bartokCourtyardTrees,kuzmanyhoCourt,garageTrees,courtCrowns67,lowCrowns,courtSpires67,courtyard);
    const maxTrees = treePts.length;
    const CARDS_PER_TREE = 8;

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.30, 1.0, 7);
    trunkGeo.translate(0, 0.5, 0);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeBark, maxTrees);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const cardGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const firstSpire=maxTrees-courtSpires67.length-courtyard.length;
    const afterGarages=firstSpire-courtCrowns67.length-lowCrowns.length;
    const firstGarage=afterGarages-garageTrees.length;
    const cards=firstSpire*CARDS_PER_TREE+(courtSpires67.length+courtyard.length)*spireCards67;
    const leafInst = new THREE.InstancedMesh(cardGeo, mats.treeLeafCard, cards);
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
    const shUpVec = new THREE.Vector3(0, 1, 0);
    const shNormVec = new THREE.Vector3();
    const leafColor = new THREE.Color();
    const leafPalette = [0xe7eece, 0xd4e1ce, 0xf8f2cd, 0xd4d8c0, 0xd4e2c2];

    let cardIdx = 0;
    for (let i = 0; i < maxTrees; i++) {
      // Keep the earlier tree silhouettes and colours stable.
      const rand=i>=firstGarage&&i<afterGarages?garageRandom:originalRandom;
      const paletteIndex=i>=afterGarages?i-garageTrees.length:i;
      // Tržná courtyard. Reuse the two existing trees and their RNG
      // positions. The axes below the measured crowns are approximate.
      const [ox,oz]=treePts[i];
      const yard2775=ox===211.5&&oz===461.5 ? [209.599,460.314,5.596,1.12,.65] :
        ox===204.5&&oz===461.5 ? [202.751,460.901,7.344,.48,.8] : null;
      // Dobšinského. The old 13.1 m point is between two measured
      // 20 m trees, both now in courtSpires67. Reuse its instance
      // for a missing crown by the adjacent school link, preserving
      // the random sequence and card positions of all other blocks.
      const link1282=ox===-705.5&&oz===347.5 ? [-725.50,375.83,15.76,.55] : null;
      const moved=yard2775??pitchTree124(ox,oz);
      // v53: lidar and orthophoto check of the older lists, one entry per tree.
      const fix53=moved||link1282||i>=firstGarage ? null : treeFix53(ox,oz);
      const [tx, tz, th0, width = 1] = fix53??moved??link1282??treePts[i];
      const th = fix53||moved||link1282||i>=firstGarage ? th0 : scannedHeight(tx,tz,th0);
      const ty = dem.heightAt(tx, tz) - 0.15;
      const trunkH = th * 0.48;

      dummy.position.set(tx, ty, tz);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.set(th / 9.5, trunkH, th / 9.5);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      // Align ground shadow disc to local DEM slope normal (prevents 1 m hovering discs on steep hills!)
      const gx = (dem.heightAt(tx + 1.5, tz) - dem.heightAt(tx - 1.5, tz)) / 3.0;
      const gz = (dem.heightAt(tx, tz + 1.5) - dem.heightAt(tx, tz - 1.5)) / 3.0;
      const slopeGrad = Math.hypot(gx, gz);
      if (slopeGrad > 0.14) {
        dummy.position.set(tx, ty - 5, tz);
        dummy.scale.set(0, 0, 0);
      } else {
        shNormVec.set(-gx, 1, -gz).normalize();
        dummy.position.set(tx, ty + 0.24, tz);
        dummy.quaternion.setFromUnitVectors(shUpVec, shNormVec);
        dummy.scale.set(th * 0.78 * width, 1, th * 0.78 * width);
      }
      dummy.updateMatrix();
      shInst.setMatrixAt(i, dummy.matrix);

      // 8 crisscrossing sunlit real linden leaf-branch cards tilted organically (zero flat edge-on paper slivers!)
      if(i>=firstSpire){
        cardIdx=emitSpire67(leafInst,dummy,leafColor,cardIdx,tx,ty,tz,th,width);
        continue;
      }
      const crownY = ty + trunkH + th * 0.24;
      const crownR = th * 0.38 * width;
      for (let c = 0; c < CARDS_PER_TREE; c++) {
        const layer = c < 4 ? 0 : c < 7 ? 1 : 2;
        const ang = (c / (layer === 0 ? 4 : 3)) * Math.PI * 2 + layer * 0.72 + (rand() - 0.5) * 0.35;
        const rad = layer === 2 ? crownR * 0.14 : crownR * (layer === 0 ? 0.44 : 0.30);
        const dy = layer === 0 ? -crownR * 0.12 : layer === 1 ? crownR * 0.24 : crownR * 0.52;
        const cardScale = crownR * (layer === 2 ? 1.65 : 1.82) * (0.90 + rand() * 0.20);

        dummy.position.set(tx + Math.cos(ang) * rad, crownY + dy, tz + Math.sin(ang) * rad);
        // At the surveyed garage trees, tilt in the local branch frame.
        // In XYZ order the tilt disappears for east/west cards seen from
        // above. Keep the existing random sequence and other stands intact.
        const measured=i>=firstGarage && i<afterGarages;
        const tilt=layer===2 ? (measured ? 1.12 : 0.85) : layer===1 ? 0.46 : 0.32;
        dummy.rotation.set(
          tilt + (rand() - 0.5) * 0.22,
          ang + Math.PI * 0.5 + (rand() - 0.5) * 0.35,
          (rand() - 0.5) * 0.28,
          measured ? 'YXZ' : 'XYZ'
        );
        dummy.scale.set(cardScale, cardScale, 1);
        dummy.updateMatrix();
        leafInst.setMatrixAt(cardIdx, dummy.matrix);
        leafColor.setHex(leafPalette[(paletteIndex + c) % leafPalette.length]);
        if (layer === 2) leafColor.multiplyScalar(1.14);
        else if (layer === 0) leafColor.multiplyScalar(0.88);
        leafInst.setColorAt(cardIdx, leafColor);
        cardIdx++;
      }
      if(i>=firstGarage && i<afterGarages)dummy.rotation.set(0,0,0,'XYZ');
      if(moved)fitCourtCrown67(leafInst,cardIdx-CARDS_PER_TREE,cardIdx,ty,th,moved[4]);
      else if(link1282||i>=firstGarage)
        fitCourtCrown67(leafInst,cardIdx-CARDS_PER_TREE,cardIdx,ty,th,
          i>=firstSpire-lowCrowns.length ? .837 : undefined);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    shInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    cityRoot.add(trunkInst);
    cityRoot.add(shInst);
    cityRoot.add(leafInst);
    addAerialTrees(cityRoot,dem,mats);
  }

  // =========================================================================
  // 5. SLOVAK AVENUE STREETLIGHTS (Center-prioritized 520 InstancedMesh lamps!)
  // =========================================================================
  {
    lampCandidates.sort((a, b) => ((a[0] + 430) ** 2 + (a[1] + 75) ** 2) - ((b[0] + 430) ** 2 + (b[1] + 75) ** 2));
    const lampOpen=([x,z])=>
      !(pavilionLine&&nearPavilionPost(x,z))&&!(kupelnaLine&&nearKupelnaPost96(x,z))&&
      !(sedliackaLines&&nearSedliackaPost105(x,z))&&
      !(okruznaLine&&nearOkruznaPost126(x,z))&&
      !(skolskaLines?.lamps&&nearSkolskaLamp99(x,z));
    const clear=lampCandidates.filter(lampOpen);
    const lamps = streetLamps54(uniqueLamps(clear,840,osm.buildings)).filter(lampOpen);
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.11, 7.6, 6);
    poleGeo.translate(0, 3.8, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, mats.streetPole, lamps.length);
    const headGeo = new THREE.BoxGeometry(0.9, 0.14, 0.28);
    const headInst = new THREE.InstancedMesh(headGeo, mats.streetLampBulb, lamps.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lamps.length; i++) {
      const [lx, lz, rot, lh] = lamps[i];
      const ly = dem.heightAt(lx, lz);
      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, lh / 7.6, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(lx - Math.cos(rot) * 0.43, ly + lh - 0.05, lz + Math.sin(rot) * 0.43);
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
    addParkedRow(-450.3, -47.6, 0.6909, 1, 5, 3.8, 8.0, 1);    // Pošta #2198 parking lot (synced to trimmed lot)
    addParkedRow(-115.0, -45.0, 0.6900, 2, 7, 3.8, 12.2, 2);   // Kaufland parking lot
    addParkedRow(-757.2, -245.8, 0.2500, 1, 4, 3.8, 8.0, 3);   // Lidl Sídlisko Západ (synced to trimmed lot)
    addParkedRow(32.0, 294.0, 0.5100, 2, 5, 3.8, 10.5, 4);     // Lidl East real front paved lot
    addParkedRow(108.5, 244.0, 0.4500, 2, 4, 3.8, 8.8, 0);     // Billa real NW paved lot (off green front lawn!)
    addParkedRow(-95.5, 412.5, 0.9630, 1, 4, 3.7, 10.0, 1);    // Teátrium (P. Hostinského 2593)
    addParkedRow(851.1, 931.0, -0.769, 1, 4, 3.9, 7.0, 2);     // STK u Myšiaka (Školská 38/A) trimmed apron
    addParkedRow(804.0, 675.0, -2.225, 1, 3, 3.8, 10.0, 3);    // Mimesis Nábytok & Štúdio

    // Mount 100% REAL high-poly 3D GLB cars from our 50-car European catalog (ZERO extruded soap-bar placeholders!)
    const allParkedSpots = [...shopCars, ...parked];
    if (createParkedCar) {
      const parkedGroup = new THREE.Group();
      parkedGroup.name = 'ParkedCarsCatalog50';
      for (let i = 0; i < allParkedSpots.length; i++) {
        const [x, z, rot] = allParkedSpots[i];
        const model = createParkedCar(i);
        if (!model) continue;
        model.rotation.y = rot;
        model.position.set(x, dem.heightAt(x, z) + (i < shopCars.length ? 0.16 : 0.10), z);
        model.updateMatrixWorld(true);
        model.traverse((o) => { o.matrixAutoUpdate = false; });
        parkedGroup.add(model);
      }
      cityRoot.add(parkedGroup);
    }
  }

  // Rekreačná oblasť Kurinec – Zelená voda (lake, 6 thermal pools, 286 cottages, cycleway & roads)
  buildKurinec90(cityRoot, dem, mats, colliderGrid);
  // v54: the ground goes below every paved surface that it would cover.
  if (terFit?.fitUnder(cityRoot, mats, globalThis.__terrainFit54Log)) {
    terGeo.attributes.position.needsUpdate = true;
    terGeo.computeVertexNormals();
  }

  scene.add(cityRoot);

  function setScanMode(_on) {
    // Buildings remain solid watertight 3D meshes with real 2026 LiDAR-baked photo facades!
  }

  function getStreetAndDistrict(x, z) {
    if (z > 2350) {
      return {
        street: z > 3820 ? 'Kurinec – Zelená voda' : 'Kurinecká cesta • Cyklotrasa',
        district: z > 3820 ? 'Rekreačná oblasť Kurinec • Zelená voda' : 'Včelinec → Kurinec',
      };
    }
    let bestName = 'Hlavné námestie';
    let bestD = Infinity;
    for (let i = 0; i < streetIndex.length; i++) {
      const s = streetIndex[i];
      const d = distPtSegSq(x,z,s.ax,s.az,s.bx,s.bz);
      if (d < bestD) { bestD = d; bestName = s.name; }
    }
    let district = 'Rimavská Sobota • Centrum';
    if (Math.hypot(x + 335, z + 80) < 130) district = 'Rimavská Sobota • Historické jadro';
    else if (x < -2020 && z > -1590 && z < 28) district = 'Sobôtka';
    else if (x < -550 && z < 100) district = 'Sídlisko Západ';
    else if (x > 250 && z < -200) district = 'Rimavská Sobota • Severovýchod';
    else if (z > 400) district = 'Sídlisko Rimava • Juh';
    else if (x > 200 && z > 100) district = 'Obchodná zóna • Kaufland / Tesco';
    return { street: bestName, district };
  }

  return { cityRoot, colliderGrid, trafficPaths, getStreetAndDistrict, setScanMode };
}
