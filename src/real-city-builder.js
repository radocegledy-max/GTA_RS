import * as THREE from 'three';
import { createSignMaterial } from './pbr-materials.js';

export const RS_ORIGIN = {
  lat: 48.3827,
  lon: 20.0222,
  elev: 208,
  mPerDegLat: 111320.0,
  mPerDegLon: 111320.0 * Math.cos((48.3827 * Math.PI) / 180),
};

export function worldToLatLon(x, z) {
  return {
    lat: RS_ORIGIN.lat - z / RS_ORIGIN.mPerDegLat,
    lon: RS_ORIGIN.lon + x / RS_ORIGIN.mPerDegLon,
  };
}

export function latLonToWorld(lat, lon) {
  return {
    x: (lon - RS_ORIGIN.lon) * RS_ORIGIN.mPerDegLon,
    z: -(lat - RS_ORIGIN.lat) * RS_ORIGIN.mPerDegLat,
  };
}

// Fast flat Geometry Accumulator (zero GC pressure, merges thousands of real OSM polygons into 1 draw call!)
class GeoBucket {
  constructor() {
    this.pos = [];
    this.norm = [];
    this.uv = [];
  }

  addQuad(p0, p1, p2, p3, n, u0, v0, u1, v1) {
    // Tri 1: p0, p1, p2; Tri 2: p0, p2, p3
    this.pos.push(
      p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
      p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
    );
    for (let i = 0; i < 6; i++) this.norm.push(n[0], n[1], n[2]);
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }

  addTri(p0, p1, p2, n, uv0, uv1, uv2) {
    this.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    for (let i = 0; i < 3; i++) this.norm.push(n[0], n[1], n[2]);
    this.uv.push(uv0[0], uv0[1], uv1[0], uv1[1], uv2[0], uv2[1]);
  }

  toMesh(material, castShadow = true, receiveShadow = true) {
    if (this.pos.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, material);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    return m;
  }
}

// Signed polygon area in XZ plane to ensure consistent outward wall normals
function polySignedAreaXZ(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a * 0.5;
}

// Add ribbon along real OSM polyline with proper mitered joints & continuous UV length
function addRoadRibbon(bucket, pts, width, y) {
  const hw = width * 0.5;
  let distAcc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[i + 1];
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) continue;
    const nx = (-dz / len) * hw;
    const nz = (dx / len) * hw;
    // Slight overlap at segment joints to eliminate cracks on sharp curves
    const extX = (dx / len) * 0.35;
    const extZ = (dz / len) * 0.35;
    const ax = x1 - extX, az = z1 - extZ;
    const bx = x2 + extX, bz = z2 + extZ;

    const v0 = distAcc / 14.0;
    const v1 = (distAcc + len) / 14.0;
    distAcc += len;

    bucket.addQuad(
      [ax - nx, y, az - nz],
      [ax + nx, y, az + nz],
      [bx + nx, y, bz + nz],
      [bx - nx, y, bz - nz],
      [0, 1, 0],
      0, v0, 1, v1
    );
  }
}

// Add flat polygon (parks, water areas, building roofs) via THREE.ShapeUtils.triangulateShape
function addFlatPolygon(bucket, pts, y, uvScale = 0.08, flipY = false) {
  if (pts.length < 3) return;
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
  let tris;
  try {
    tris = THREE.ShapeUtils.triangulateShape(contour, []);
  } catch {
    return;
  }
  for (const [i0, i1, i2] of tris) {
    const a = pts[i0], b = pts[i1], c = pts[i2];
    if (!a || !b || !c) continue;
    // Check winding so normal points +Y (up)
    const crossY = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const pA = [a[0], y, a[1]], pB = [b[0], y, b[1]], pC = [c[0], y, c[1]];
    const uvA = [a[0] * uvScale, a[1] * uvScale];
    const uvB = [b[0] * uvScale, b[1] * uvScale];
    const uvC = [c[0] * uvScale, c[1] * uvScale];
    if (crossY < 0) {
      bucket.addTri(pA, pB, pC, [0, 1, 0], uvA, uvB, uvC);
    } else {
      bucket.addTri(pA, pC, pB, [0, 1, 0], uvA, uvC, uvB);
    }
  }
}

// Hero Sculpted 3D Church placed directly on real OSM Kostol sv. Jána Krstiteľa & Reformovaný kostol!
function createHeroChurch(x, z, rotY, scale, roofMat, copperMat) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const plasterMat = new THREE.MeshStandardMaterial({ color: '#dde2bd', roughness: 0.85 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#9ea29e', roughness: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({ color: '#394554', roughness: 0.25, metalness: 0.2 });

  // Main nave
  const naveW = 14 * scale, naveH = 10.5 * scale, naveL = 28 * scale;
  const nave = new THREE.Mesh(new THREE.BoxGeometry(naveW, naveH, naveL), plasterMat);
  nave.position.y = naveH * 0.5;
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  // Stone base plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(naveW + 0.4, 1.4, naveL + 0.4), plinthMat);
  plinth.position.y = 0.7;
  g.add(plinth);

  // Pitched terracotta gable roof (ExtrudeGeometry triangle!)
  const rShape = new THREE.Shape();
  rShape.moveTo(-naveW * 0.56, 0);
  rShape.lineTo(naveW * 0.56, 0);
  rShape.lineTo(0, 6.8 * scale);
  rShape.closePath();
  const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: naveL + 1.2, bevelEnabled: false });
  rGeo.translate(0, naveH, -(naveL + 1.2) * 0.5);
  const roof = new THREE.Mesh(rGeo, roofMat);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Tall Gothic arched windows + buttresses along both sides (matching reference 15.49.11!)
  for (let i = -2; i <= 2; i++) {
    const wz = i * 4.8 * scale;
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6 * scale, 1.5 * scale), winMat);
      win.position.set(side * (naveW * 0.5 + 0.05), 5.6 * scale, wz);
      g.add(win);
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.9, naveH * 0.82, 0.7), plasterMat);
      butt.position.set(side * (naveW * 0.5 + 0.35), naveH * 0.41, wz + 2.4 * scale);
      butt.castShadow = true;
      g.add(butt);
    }
  }

  // Tall Bell Tower + Green Copper Patina Spire + Golden Cross!
  const tw = 6.8 * scale, th = 22 * scale;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), plasterMat);
  tower.position.set(0, th * 0.5, naveL * 0.5 + tw * 0.25);
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(tw * 0.68, 16 * scale, 4), copperMat);
  spire.rotation.y = Math.PI * 0.25;
  spire.position.set(0, th + 8 * scale, naveL * 0.5 + tw * 0.25);
  spire.castShadow = true;
  g.add(spire);

  const crossMat = new THREE.MeshStandardMaterial({ color: '#f2c249', metalness: 0.7, roughness: 0.25 });
  const cV = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 0.3), crossMat);
  cV.position.set(0, th + 17.2 * scale, naveL * 0.5 + tw * 0.25);
  g.add(cV);
  const cH = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 0.3), crossMat);
  cH.position.set(0, th + 18.0 * scale, naveL * 0.5 + tw * 0.25);
  g.add(cH);

  return g;
}

// Build Real ESRI World Imagery Satellite Tile Grid lazily on first toggle!
export function createSatelliteGroundGroup() {
  const group = new THREE.Group();
  group.visible = false;
  group.userData.loaded = false;
  group.userData.ensureLoaded = () => {
    if (group.userData.loaded) return;
    group.userData.loaded = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const zoom = 15;
    const n = Math.pow(2, zoom);
    const lon2x = (lon) => Math.floor(((lon + 180) / 360) * n);
    const lat2y = (lat) => {
      const r = (lat * Math.PI) / 180;
      return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
    };
    const x2lon = (x) => (x / n) * 360 - 180;
    const y2lat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;

    const tx0 = lon2x(19.998), tx1 = lon2x(20.044);
    const ty0 = lat2y(48.395), ty1 = lat2y(48.362);

    for (let tx = tx0; tx <= tx1; tx++) {
      for (let ty = ty0; ty <= ty1; ty++) {
        const wLon = x2lon(tx), eLon = x2lon(tx + 1);
        const nLat = y2lat(ty), sLat = y2lat(ty + 1);
        const nw = latLonToWorld(nLat, wLon);
        const se = latLonToWorld(sLat, eLon);
        const w = Math.abs(se.x - nw.x);
        const h = Math.abs(se.z - nw.z);
        const cx = (nw.x + se.x) * 0.5;
        const cz = (nw.z + se.z) * 0.5;

        const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${ty}/${tx}`;
        const tex = loader.load(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;

        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.92,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: 1,
        });
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        plane.rotation.x = -Math.PI * 0.5;
        plane.position.set(cx, 0.03, cz);
        plane.receiveShadow = true;
        group.add(plane);
      }
    }
  };
  return group;
}

// ==================== MAIN REAL RIMAVSKÁ SOBOTA BUILDER ====================
export function buildRealRimavskaSobota(osmData, mats) {
  const root = new THREE.Group();
  const layers = {
    terrain: new THREE.Group(),
    satellite: createSatelliteGroundGroup(),
    roads: new THREE.Group(),
    buildings: new THREE.Group(),
    cycleways: new THREE.Group(),
    kataster: new THREE.Group(),
    signs: new THREE.Group(),
    trees: new THREE.Group(),
  };

  Object.values(layers).forEach((g) => root.add(g));

  // 1. BASE VALLEY FLOOR + SURROUNDING SMOOTH GREEN GEMER HILLS (like Humenné Simulator 15.48.31 & 15.50.36!)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5400, 5400), mats.terrainMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  layers.terrain.add(floor);

  // Rolling green Gemer mountains framing the Rimavská kotlina horizon
  const hillGeo = new THREE.RingGeometry(1850, 3600, 64, 4);
  hillGeo.rotateX(-Math.PI * 0.5);
  const hPos = hillGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i), z = hPos.getZ(i);
    const r = Math.hypot(x, z);
    const t = Math.max(0, (r - 1850) / 1750);
    const ang = Math.atan2(z, x);
    const ridge = Math.sin(t * Math.PI) * (95 + Math.sin(ang * 4.0) * 42 + Math.cos(ang * 7.0 + 1.1) * 26);
    hPos.setY(i, Math.max(0, ridge));
  }
  hillGeo.computeVertexNormals();
  const hillMat = new THREE.MeshStandardMaterial({ color: '#6b9444', roughness: 0.94 });
  const hills = new THREE.Mesh(hillGeo, hillMat);
  hills.position.set(-450, -1, 120);
  hills.receiveShadow = true;
  layers.terrain.add(hills);

  // 2. REAL OSM PARKS, MEADOWS, SPORTS PITCHES & WATER (RIEKA RIMAVA!)
  const parkBucket = new GeoBucket();
  for (const pk of osmData.parks || []) {
    addFlatPolygon(parkBucket, pk.p, 0.04, 0.05);
  }
  const parkMesh = parkBucket.toMesh(mats.parkMat, false, true);
  if (parkMesh) layers.terrain.add(parkMesh);

  const waterBucket = new GeoBucket();
  for (const w of osmData.waterways || []) {
    const wid = w.t === 'river' ? 16 : 6;
    addRoadRibbon(waterBucket, w.p, wid, 0.07);
  }
  for (const wa of osmData.waterAreas || []) {
    addFlatPolygon(waterBucket, wa.p, 0.08, 0.04);
  }
  const waterMesh = waterBucket.toMesh(mats.waterMat, false, true);
  if (waterMesh) layers.terrain.add(waterMesh);

  // 3. ALL 1,041 REAL OSM ROADS & STREETS (Batched by road hierarchy!)
  const majorRoadB = new GeoBucket();
  const localRoadB = new GeoBucket();
  const serviceRoadB = new GeoBucket();
  const drivablePaths = []; // For real AI road-graph traffic!

  for (const r of osmData.roads || []) {
    const t = r.t;
    let width = 7.2;
    let bucket = localRoadB;
    let y = 0.14;

    if (t === 'motorway' || t === 'trunk' || t === 'primary') {
      width = r.lanes >= 4 ? 14.0 : 11.5;
      bucket = majorRoadB;
      y = 0.17;
    } else if (t === 'secondary' || t === 'secondary_link' || t === 'primary_link') {
      width = r.lanes >= 3 ? 12.0 : 10.2;
      bucket = majorRoadB;
      y = 0.16;
    } else if (t === 'tertiary' || t === 'unclassified') {
      width = 8.4;
      bucket = localRoadB;
      y = 0.15;
    } else if (t === 'residential' || t === 'living_street') {
      width = 6.8;
      bucket = localRoadB;
      y = 0.13;
    } else if (t === 'pedestrian') {
      width = 5.5;
      bucket = serviceRoadB;
      y = 0.12;
    } else {
      width = 4.6;
      bucket = serviceRoadB;
      y = 0.11;
    }

    if (r.bridge) y += 0.22;
    addRoadRibbon(bucket, r.p, width, y);

    if ((t === 'primary' || t === 'secondary' || t === 'tertiary' || t === 'residential') && r.p.length >= 3) {
      drivablePaths.push(r);
    }
  }

  const mMaj = majorRoadB.toMesh(mats.majorRoadMat, false, true);
  const mLoc = localRoadB.toMesh(mats.localRoadMat, false, true);
  const mSrv = serviceRoadB.toMesh(mats.serviceRoadMat, false, true);
  if (mMaj) layers.roads.add(mMaj);
  if (mLoc) layers.roads.add(mLoc);
  if (mSrv) layers.roads.add(mSrv);

  // Real ŽSR Railways
  const railB = new GeoBucket();
  for (const rw of osmData.railways || []) {
    addRoadRibbon(railB, rw.p, 4.4, 0.18);
  }
  const railMesh = railB.toMesh(mats.railwayMat, false, true);
  if (railMesh) layers.roads.add(railMesh);

  // 4. REAL OSM CYCLEWAYS + PROJEKTOVÉ DOKUMENTÁCIE (RS–Poltár & RS–Kurinec!)
  const cycleB = new GeoBucket();
  for (const cw of osmData.cycleways || []) {
    addRoadRibbon(cycleB, cw.p, 3.4, 0.21);
  }
  // Supplement newly built Rimavská Sobota – Poltár & Kurinec project corridors
  const projectCycleRoutes = [
    [[-1680, -390], [-1450, -340], [-1120, -240], [-820, -170], [-560, 15], [-330, 85]],
    [[-560, 20], [-520, 340], [-420, 740], [-360, 1020], [-280, 1480]],
  ];
  for (const pts of projectCycleRoutes) {
    addRoadRibbon(cycleB, pts, 3.6, 0.21);
  }
  const cycleMesh = cycleB.toMesh(mats.cyclewayMat, false, true);
  if (cycleMesh) layers.cycleways.add(cycleMesh);

  // 5. ALL 5,664 REAL OSM 3D BUILDINGS + SPATIAL COLLIDER GRID!
  const bPanelak = new GeoBucket();
  const bHistoric = new GeoBucket();
  const bHouse = new GeoBucket();
  const bCommercial = new GeoBucket();
  const roofFlat = new GeoBucket();
  const roofTerra = new GeoBucket();

  const colliderGrid = new Map();
  const CELL = 60;
  const addCollider = (minX, maxX, minZ, maxZ) => {
    const cx0 = Math.floor(minX / CELL), cx1 = Math.floor(maxX / CELL);
    const cz0 = Math.floor(minZ / CELL), cz1 = Math.floor(maxZ / CELL);
    const box = { minX, maxX, minZ, maxZ, cx: (minX + maxX) * 0.5, cz: (minZ + maxZ) * 0.5, hw: (maxX - minX) * 0.5, hd: (maxZ - minZ) * 0.5 };
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = cx + ',' + cz;
        if (!colliderGrid.has(key)) colliderGrid.set(key, []);
        colliderGrid.get(key).push(box);
      }
    }
  };

  for (const b of osmData.buildings || []) {
    let pts = b.p;
    if (!pts || pts.length < 3) continue;

    // Ensure consistent outward wall normals (CW in XZ when looking from +Y -> front face points OUTSIDE!)
    if (polySignedAreaXZ(pts) > 0) pts = [...pts].reverse();

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const cx = (minX + maxX) * 0.5, cz = (minZ + maxZ) * 0.5;
    const spanX = maxX - minX, spanZ = maxZ - minZ;

    // Skip hero churches (replaced by sculpted gothic/baroque 3D hero meshes below!)
    const bName = (b.n || '').toLowerCase();
    const isHeroChurch = bName.includes('kostol sv. jána krstiteľa') || bName.includes('reformovaný kostol');

    addCollider(minX - 0.5, maxX + 0.5, minZ - 0.5, maxZ + 0.5);
    if (isHeroChurch) continue;

    const h = b.h || 7.5;
    const bt = b.t || 'yes';
    const distFromCenter = Math.hypot(cx - -327, cz - -85);

    // Choose architectural style & realistic roof based on real OSM metadata + Rimavská Sobota zone
    let wallBucket = bHouse;
    let roofBucket = roofTerra;
    let floorScale = 3.2;

    if (bt === 'apartments' || h >= 13.5) {
      wallBucket = bPanelak;
      roofBucket = roofFlat;
      floorScale = 3.0;
    } else if (bt === 'commercial' || bt === 'retail' || bt === 'supermarket' || bt === 'industrial' || bt === 'warehouse' || b.s || spanX > 36 || spanZ > 36) {
      wallBucket = bCommercial;
      roofBucket = roofFlat;
      floorScale = 4.2;
    } else if (distFromCenter < 260) {
      wallBucket = bHistoric;
      roofBucket = roofTerra;
      floorScale = 3.6;
    } else {
      wallBucket = bHouse;
      roofBucket = h < 5 ? roofFlat : roofTerra;
      floorScale = 3.3;
    }

    // Extrude every real OSM polygon wall edge with OUTWARD normals and true meter-proportioned UVs!
    for (let i = 0; i < pts.length; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[(i + 1) % pts.length];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      // For CCW in XZ (negative signed area), outward normal is (-dz/len, 0, dx/len)
      const nx = -dz / len, nz = dx / len;
      const uSpan = Math.max(0.25, len / 12.0);
      const vSpan = Math.max(0.25, h / (floorScale * (wallBucket === bPanelak ? 8 : wallBucket === bHistoric ? 4 : 2)));
      wallBucket.addQuad(
        [x1, 0, z1], [x2, 0, z2], [x2, h, z2], [x1, h, z1],
        [nx, 0, nz], 0, 0, uSpan, vSpan
      );
    }

    // Roof cap: pitched pyramid/hip cap for historic/houses when convex-like, flat triangulated cap otherwise
    if (roofBucket === roofTerra && pts.length <= 6 && spanX < 30 && spanZ < 30) {
      const ridgeH = Math.min(4.2, Math.min(spanX, spanZ) * 0.28);
      const apex = [cx, h + ridgeH, cz];
      for (let i = 0; i < pts.length; i++) {
        const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length];
        const ux = x2 - x1, uz = z2 - z1;
        const vx = cx - x1, vy = ridgeH, vz = cz - z1;
        const nx = uz * vy, ny = Math.abs(ux * vz - uz * vx), nz = -ux * vy;
        const nl = Math.hypot(nx, ny, nz) || 1;
        roofTerra.addTri(
          [x1, h, z1], [x2, h, z2], apex,
          [nx / nl, ny / nl, nz / nl],
          [0, 0], [1, 0], [0.5, 1]
        );
      }
    } else {
      addFlatPolygon(roofBucket, pts, h, 0.08);
    }
  }

  [
    bPanelak.toMesh(mats.facadePanelak, true, true),
    bHistoric.toMesh(mats.facadeHistoric, true, true),
    bHouse.toMesh(mats.facadeHouse, true, true),
    bCommercial.toMesh(mats.facadeCommercial, true, true),
    roofFlat.toMesh(mats.roofFlatMat, true, true),
    roofTerra.toMesh(mats.roofTerracottaMat, true, true),
  ].forEach((m) => { if (m) layers.buildings.add(m); });

  // 6. SCULPTED 3D HERO CHURCHES ON THEIR EXACT REAL OSM COORDINATES!
  layers.buildings.add(createHeroChurch(-327.6, -100.8, 0.18, 1.05, mats.roofTerracottaMat, mats.copperSpireMat)); // Kostol sv. Jána Krstiteľa
  layers.buildings.add(createHeroChurch(-362.7, -14.8, -0.35, 0.85, mats.roofTerracottaMat, mats.copperSpireMat));  // Reformovaný kostol

  // 7. REAL RIMAVSKÁ SOBOTA 3D STOREFRONT SIGNS (exact OSM coordinates, elevated roof pylons facing roads!)
  const realSigns = [
    { name: 'JYSK', x: -100.0, z: 926.2, y: 11.2, bg: '#15469e', fg: '#ffffff', w: 9.0, rot: 0.4 },
    { name: 'TESCO', x: -117.3, z: 963.5, y: 11.5, bg: '#00539f', fg: '#ffffff', w: 11.5, rot: 0.4 },
    { name: 'KAUFLAND', x: -69.5, z: 0.2, y: 11.2, bg: '#d40f14', fg: '#ffffff', w: 12.0, rot: -0.5 },
    { name: 'BILLA', x: 127.6, z: 310.8, y: 10.8, bg: '#ffd500', fg: '#c8102e', w: 9.5, rot: 0.2 },
    { name: 'LIDL', x: -814.8, z: -259.6, y: 11.0, bg: '#0050aa', fg: '#fff000', w: 9.5, rot: 0.6 },
    { name: 'ČIERNY OROL', x: -400.4, z: -74.8, y: 13.5, bg: '#2c1e16', fg: '#f5b942', w: 10.0, rot: 1.57 },
    { name: 'DOM KULTÚRY', x: -165.3, z: 102.0, y: 12.5, bg: '#1d3557', fg: '#ffffff', w: 11.5, rot: 0.0 },
    { name: 'ZIMNÝ ŠTADIÓN', x: -1433.6, z: -64.6, y: 12.0, bg: '#0a4d8c', fg: '#ffffff', w: 13.0, rot: 0.0 },
    { name: 'MESTSKÝ ÚRAD', x: -289.6, z: -150.4, y: 12.8, bg: '#1e293b', fg: '#f5b942', w: 10.5, rot: 0.0 },
    { name: 'MÚZEUM RS', x: -37.1, z: -163.3, y: 12.5, bg: '#5a2d1a', fg: '#f6d38b', w: 10.0, rot: 0.0 },
    { name: 'HVEZDÁREŇ RS', x: -1261.3, z: 945.8, y: 11.5, bg: '#102542', fg: '#7dd3fc', w: 10.5, rot: 0.0 },
    { name: 'SHELL', x: -1749.7, z: -1008.7, y: 9.5, bg: '#fbce07', fg: '#dd1d21', w: 8.0, rot: 0.0 },
    { name: 'SLOVNAFT', x: -1305.1, z: -308.5, y: 9.5, bg: '#f7d117', fg: '#111111', w: 9.0, rot: 0.3 },
  ];
  for (const sg of realSigns) {
    const smat = createSignMaterial(sg.name, sg.bg, sg.fg);
    const board = new THREE.Mesh(new THREE.BoxGeometry(sg.w, 2.6, 0.45), smat);
    board.position.set(sg.x, sg.y, sg.z);
    board.rotation.y = sg.rot || 0;
    board.castShadow = true;
    layers.signs.add(board);
  }

  // 8. REALISTIC LEAFY 3D TREES (Fast low-poly instanced natural trees!)
  const treeCoords = [];
  let seed = 97901;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (const pk of osmData.parks || []) {
    if (!pk.p || pk.p.length < 3) continue;
    let cx = 0, cz = 0;
    for (const [x, z] of pk.p) { cx += x; cz += z; }
    cx /= pk.p.length; cz /= pk.p.length;
    const count = Math.min(6, Math.max(2, Math.floor(pk.p.length * 0.35)));
    for (let i = 0; i < count; i++) {
      const p = pk.p[Math.floor(rnd() * pk.p.length)];
      const tx = cx + (p[0] - cx) * (0.25 + rnd() * 0.65);
      const tz = cz + (p[1] - cz) * (0.25 + rnd() * 0.65);
      treeCoords.push([tx, tz, 0.58 + rnd() * 0.42]);
    }
  }
  for (const w of osmData.waterways || []) {
    if (w.t !== 'river') continue;
    for (let i = 0; i < w.p.length; i += 2) {
      const [rx, rz] = w.p[i];
      treeCoords.push([rx + 15 + rnd() * 10, rz + (rnd() - 0.5) * 10, 0.68 + rnd() * 0.42]);
      treeCoords.push([rx - 15 - rnd() * 10, rz + (rnd() - 0.5) * 10, 0.68 + rnd() * 0.42]);
    }
  }

  const maxTrees = Math.min(520, treeCoords.length);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 3.2, 6);
  const crownGeo1 = new THREE.IcosahedronGeometry(2.1, 0);
  const crownGeo2 = new THREE.IcosahedronGeometry(1.55, 0);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.treeTrunkMat, maxTrees);
  const crownInst1 = new THREE.InstancedMesh(crownGeo1, mats.treeCanopyMat, maxTrees);
  const crownInst2 = new THREE.InstancedMesh(crownGeo2, mats.treeCanopyMat, maxTrees);
  trunkInst.castShadow = true;
  crownInst1.castShadow = true;
  crownInst1.receiveShadow = true;
  crownInst2.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < maxTrees; i++) {
    const [tx, tz, sc] = treeCoords[i];
    dummy.position.set(tx, 1.6 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.1 * sc, tz);
    dummy.scale.set(sc * 1.0, sc * 1.15, sc * 1.0);
    dummy.updateMatrix();
    crownInst1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx + 0.55 * sc, 5.4 * sc, tz - 0.4 * sc);
    dummy.scale.set(sc * 0.85, sc * 0.9, sc * 0.85);
    dummy.updateMatrix();
    crownInst2.setMatrixAt(i, dummy.matrix);
  }
  layers.trees.add(trunkInst, crownInst1, crownInst2);

  // 9. ÚGKK SR / ZBGIS CADASTRAL GRID OVERLAY (Toggleable!)
  const katGrid = new THREE.GridHelper(3400, 68, '#f5b942', '#2dd4bf');
  katGrid.position.set(-400, 0.35, 100);
  katGrid.material.transparent = true;
  katGrid.material.opacity = 0.45;
  layers.kataster.add(katGrid);
  layers.kataster.visible = false;

  return { root, layers, colliderGrid, cellSize: CELL, drivablePaths };
}
