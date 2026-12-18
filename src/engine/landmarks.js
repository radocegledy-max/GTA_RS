import {reformedChurch,reformedColliders,REFORMED_TIP} from './reformedChurch.js';
import {buildCatholicChurch,catholicParts,CATHOLIC_TIP} from './catholicChurch.js';
import {createHekschov,hekschovCollider,HEKSCHOV_EAVE} from './hekschov.js';
import {createCiernyOrol} from './ciernyOrol.js';
/**
 * 1:1 Satellite- and OSM-Aligned Rimavská Sobota Landmarks:
 *  - Kostol sv. Jána Krstiteľa rotated at its EXACT real SW->NE angle (-61.3 deg) on Hlavné námestie
 *  - Iconic circular blue Hlavné námestie fountain at its EXACT real satellite location (-303, -84)
 *  - Reformovaný kostol aligned to its exact diagonal OSM angle (-50.2 deg)
 *  - Gemersko-malohontské múzeum & Dom Kultúry
 *  - Authentic Slovak building signage on real Hlavné námestie facades (Mestský úrad, Hotel Tatra,
 *    Knižnica Mateja Hrebendu, Čierny orol, Hlavné námestie) + diagonal promenade benches & lamps
 */
import * as THREE from 'three';

function makeArchedWindow(width, height, depth, frameMat, glassMat) {
  const grp = new THREE.Group();
  const r = width * 0.5;
  const straightH = Math.max(0.2, height - r);

  const outer = new THREE.Shape();
  const ow = r + 0.22;
  outer.moveTo(-ow, 0);
  outer.lineTo(ow, 0);
  outer.lineTo(ow, straightH);
  outer.absarc(0, straightH, ow, 0, Math.PI, false);
  outer.closePath();

  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 14 });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  grp.add(frameMesh);

  const inner = new THREE.Shape();
  inner.moveTo(-r, 0.14);
  inner.lineTo(r, 0.14);
  inner.lineTo(r, straightH);
  inner.absarc(0, straightH, r, 0, Math.PI, false);
  inner.closePath();

  const glassGeo = new THREE.ExtrudeGeometry(inner, { depth: depth + 0.05, bevelEnabled: false, curveSegments: 14 });
  grp.add(new THREE.Mesh(glassGeo, glassMat));

  const vMul = new THREE.Mesh(new THREE.BoxGeometry(0.08, height - 0.16, depth + 0.08), frameMat);
  vMul.position.set(0, height * 0.5, (depth + 0.08) * 0.5);
  grp.add(vMul);
  const hMul = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, depth + 0.08), frameMat);
  hMul.position.set(0, straightH, (depth + 0.08) * 0.5);
  grp.add(hMul);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.62, 0.22, depth + 0.28), frameMat);
  sill.position.set(0, -0.05, (depth + 0.14) * 0.5);
  grp.add(sill);

  return grp;
}

function makeClockDialTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f8f5ea';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22262e';
  ctx.lineWidth = 10;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#1e2228';
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c99422';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 56, 128 - 28);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 78, 128 + 6);
  ctx.stroke();
  ctx.fillStyle = '#1e2228';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignboard(text, subtext = '', bg = '#1e293b', fg = '#f8fafc', w = 7.2, h = 1.35, borderColor = '#d4af37') {
  if(typeof document==='undefined')return new THREE.Group();
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 160);
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(7, 7, 754, 146);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let mainSize = 52;
  ctx.font = `800 ${mainSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
  while (ctx.measureText(text).width > 710 && mainSize > 22) {
    mainSize -= 2;
    ctx.font = `800 ${mainSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
  }
  ctx.fillText(text, 384, subtext ? 62 : 82);
  if (subtext) {
    ctx.fillStyle = '#facc15';
    let subSize = 28;
    ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
    while (ctx.measureText(subtext).width > 700 && subSize > 16) {
      subSize -= 2;
      ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
    }
    ctx.fillText(subtext, 384, 118);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), mat);
  board.castShadow = true;
  return board;
}

function makeGableRoof(width, length, ridgeH, roofMat, wallMat, overhang = 0.75) {
  const grp = new THREE.Group();
  const hw = width * 0.5 + overhang;
  const hl = length * 0.5 + overhang;
  const slopeLen = Math.hypot(hw, ridgeH);
  const angle = Math.atan2(ridgeH, hw);

  const slopeGeo = new THREE.BoxGeometry(slopeLen, 0.28, hl * 2);
  const east = new THREE.Mesh(slopeGeo, roofMat);
  east.position.set(hw * 0.5, ridgeH * 0.5, 0);
  east.rotation.z = -angle;
  east.castShadow = true;
  east.receiveShadow = true;
  grp.add(east);

  const west = new THREE.Mesh(slopeGeo, roofMat);
  west.position.set(-hw * 0.5, ridgeH * 0.5, 0);
  west.rotation.z = angle;
  west.castShadow = true;
  west.receiveShadow = true;
  grp.add(west);

  const tri = new THREE.Shape();
  tri.moveTo(-width * 0.5, 0);
  tri.lineTo(width * 0.5, 0);
  tri.lineTo(0, ridgeH);
  tri.closePath();
  const triGeo = new THREE.ExtrudeGeometry(tri, { depth: length, bevelEnabled: false });
  triGeo.translate(0, 0, -length * 0.5);
  const gableMesh = new THREE.Mesh(triGeo, wallMat);
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  grp.add(gableMesh);

  return grp;
}

function makeHippedRoof(width, length, ridgeH, roofMat, overhang = 0.28, backInset, frontInset) {
  const hw = width * 0.5 + overhang;
  const hl = length * 0.5 + overhang;
  const inset = Math.min(hw * 0.88, hl * 0.65);
  const rz = Math.max(0.15, hl - inset);
  const rear = backInset == null ? -rz : -hl + backInset;
  const front = frontInset == null ? rz : hl - frontInset;

  // 4 eave corners (y=0) + 2 ridge vertices (y=ridgeH) along Z
  const pFL = [-hw, 0,  hl];
  const pFR = [ hw, 0,  hl];
  const pBR = [ hw, 0, -hl];
  const pBL = [-hw, 0, -hl];
  const rF  = [  0, ridgeH, front];
  const rB  = [  0, ridgeH, rear];

  const pos = [];
  const uv = [];
  const slopeW = Math.hypot(hw, ridgeH);
  const slopeFront = Math.hypot(hl - front, ridgeH);
  const slopeRear = Math.hypot(hl + rear, ridgeH);
  const pushTri = (a, b, c, ua, ub, uc) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };
  const tile = 3.2;
  // +X (East) trapezoidal slope
  pushTri(pFR, pBR, rB, [0, 0], [(2 * hl) / tile, 0], [(hl - rear) / tile, slopeW / tile]);
  pushTri(pFR, rB,  rF, [0, 0], [(hl - rear) / tile, slopeW / tile], [(hl - front) / tile, slopeW / tile]);
  // -X (West) trapezoidal slope
  pushTri(pBL, pFL, rF, [0, 0], [(2 * hl) / tile, 0], [(hl + front) / tile, slopeW / tile]);
  pushTri(pBL, rF,  rB, [0, 0], [(hl + front) / tile, slopeW / tile], [(hl + rear) / tile, slopeW / tile]);
  // +Z (Front) hip triangle
  pushTri(pFL, pFR, rF, [0, 0], [(2 * hw) / tile, 0], [hw / tile, slopeFront / tile]);
  // With a vertical gable the caller supplies the plaster end wall.
  if (backInset !== 0) pushTri(pBR, pBL, rB, [0, 0], [(2 * hw) / tile, 0], [hw / tile, slopeRear / tile]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, roofMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const addBox = (parent, mat, x, y, z, sx, sy, sz, cast = true) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

const makeMondrianMat = (palette, seedOff = 0) => {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 0, 512, 256);

  const cols = [0, 64, 136, 196, 268, 332, 404, 460, 512];
  const rows = [0, 64, 128, 192, 256];
  let k = seedOff;
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols.length - 1; c++) {
      k = (k * 37 + 17) % 97;
      if (k < 28) {
        ctx.fillStyle = palette[k % palette.length];
        ctx.fillRect(cols[c], rows[r], cols[c + 1] - cols[c], rows[r + 1] - rows[r]);
      } else if (k < 40) {
        ctx.fillStyle = '#e7e9ed';
        ctx.fillRect(cols[c], rows[r], cols[c + 1] - cols[c], rows[r + 1] - rows[r]);
      }
    }
  }
  ctx.strokeStyle = 'rgba(55,60,68,0.42)';
  ctx.lineWidth = 2.5;
  for (const x of cols) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  for (const y of rows) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }

  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.06 });
};

// Oriented to ZBGIS building B164DC5F-834F-4465-9B97-B6F5F9A4B8B3.
export function createTeatrium(dem, mats, height=5) {
  const fasciaDarkMat = new THREE.MeshStandardMaterial({ color:0x454950, roughness:0.52, metalness:0.22 });
  const steelSilverMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.34, metalness: 0.72 });
  const teatriumMat = typeof document === "undefined" ? mats.plasterClean : makeMondrianMat(['#29abe2', '#8dc63f', '#f37021', '#fcd800', '#c8357b'], 7);
  const tx = -102.23, tz = 422.05;
  const ty = dem.heightAt(tx, tz);
  const tRot = 0.975; // +Z = ESE facing P. Hostinského, +X = NNE facing customer parking lot, -X = SSW toward Správcovia
  const tea = new THREE.Group();
  tea.position.set(tx, ty, tz);
  tea.rotation.y = tRot;
  tea.name='RS_2351';
  tea.scale.set(12.43/12.8,height/4.62,21.73/22.8);

  // Ground plinth + crisp white/colorful Mondrian cladding body (12.8m wide x 22.8m deep x 3.65m)
  addBox(tea, mats.stonePlinth, 0, -0.35, 0, 13.0, 1.1, 23.0);
  addBox(tea, teatriumMat, 0, 1.92, 0, 12.8, 3.65, 22.8);
  // Overhanging dark anthracite modern top fascia (y = 3.70..4.52m) + flat light membrane roof
  addBox(tea, fasciaDarkMat, 0, 4.12, 0, 13.25, 0.84, 23.25);
  addBox(tea, mats.roofFlatWhite, 0, 4.56, 0, 12.9, 0.12, 22.9, false);

  // Front (+Z facing P. Hostinského): 2 wide anthracite-framed glass entrance/showroom bays + warm interior glow
  for (const gx of [-1.15, 3.35]) {
    addBox(tea, mats.anthraciteMetal, gx, 1.58, 11.44, 3.35, 2.95, 0.16, false);
    addBox(tea, mats.warmInteriorGlow, gx, 1.55, 11.36, 3.05, 2.72, 0.08, false);
    addBox(tea, mats.glassCurtain, gx, 1.58, 11.50, 3.12, 2.78, 0.08, false);
    addBox(tea, mats.anthraciteMetal, gx, 1.58, 11.54, 0.08, 2.78, 0.06, false);
  }

  // Silver steel entrance pergola canopy (4.6m wide x 3.1m deep) on 2 slender front steel posts (exact Street View!)
  addBox(tea, steelSilverMat, -1.15, 3.24, 12.95, 4.6, 0.14, 3.1);
  addBox(tea, mats.glassCurtain, -1.15, 3.32, 12.95, 4.3, 0.06, 2.85, false);
  for (const px of [-3.25, 0.95]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 3.25, 10), steelSilverMat);
    post.position.set(px, 1.62, 14.35);
    post.castShadow = true;
    tea.add(post);
  }

  if (typeof document !== 'undefined') {
    // Iconic VERTICAL anthracite "TEÁTRIUM" blade sign at the SE front corner (lx = -5.55, lz = +11.68)!
    {
      const vcv = document.createElement('canvas');
      vcv.width = 128; vcv.height = 512;
      const vctx = vcv.getContext('2d');
      vctx.fillStyle = '#3f434a';
      vctx.fillRect(0, 0, 128, 512);
      vctx.strokeStyle = '#8dc63f';
      vctx.lineWidth = 6;
      vctx.strokeRect(6, 6, 116, 500);
      vctx.save();
      vctx.translate(68, 256);
      vctx.rotate(-Math.PI * 0.5);
      vctx.fillStyle = '#ffffff';
      vctx.font = '900 66px -apple-system, BlinkMacSystemFont, sans-serif';
      vctx.textAlign = 'center';
      vctx.textBaseline = 'middle';
      vctx.fillText('TEÁTRIUM', 0, 0);
      vctx.restore();
      const vtex = new THREE.CanvasTexture(vcv);
      vtex.colorSpace = THREE.SRGBColorSpace;
      const vmat = new THREE.MeshStandardMaterial({ map: vtex, roughness: 0.45 });
      const totem = new THREE.Mesh(new THREE.BoxGeometry(0.88, 3.55, 0.28), vmat);
      totem.position.set(-5.55, 1.88, 11.65);
      totem.castShadow = true;
      tea.add(totem);
    }

    // Crisp RSNET • TeatrO plaque next to main entrance
    const rsnetSign = makeSignboard('RSNET  •  TeatrO', 'Optický internet & digitálna TV • P. Hostinského 2593', '#2d3138', '#8dc63f', 3.6, 0.56, '#8dc63f');
    rsnetSign.position.set(3.35, 3.36, 11.54);
    tea.add(rsnetSign);

  }
  // North side (+X = +6.42m, facing NNE parking lot): 5 large dark-framed RSNET office windows
  for (const wz of [-8.2, -4.1, 0.0, 4.1, 8.2]) {
    addBox(tea, mats.anthraciteMetal, 6.44, 1.95, wz, 0.14, 2.05, 2.35, false);
    addBox(tea, mats.glassCurtain, 6.49, 1.95, wz, 0.08, 1.85, 2.15, false);
  }

  // 2 white parabolic RSNET telecom satellite dishes on the flat roof
  for (const [dx, dz] of [[-2.4, -4.5], [1.8, -7.2]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.1, 8), steelSilverMat);
    mast.position.set(dx, 5.1, dz);
    tea.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, 1.05), mats.churchWhite);
    dish.position.set(dx, 5.55, dz);
    dish.rotation.x = 0.85;
    tea.add(dish);
  }

  // Modern low dark-grey concrete benches between Teátrium and Správcovia
  for (const bz of [9.5, 11.6]) {
    addBox(tea, fasciaDarkMat, -7.4, 0.35, bz, 1.65, 0.52, 0.62);
  }

  return tea;
}

// SRF1 returns, registered +0.428 X, +0.236 Z. Heights refer to the original
// DEM anchors below. #2165 has airborne cross returns up to 45.047 m
// and street scan returns to 44.36 m. #2099 reaches 52.727 m in the airborne
// survey, beyond the SRF1 height cutoff.
// The editor can override these defaults without changing the horizontal fit.
export const churchTips = {2165:CATHOLIC_TIP, 2099:REFORMED_TIP};

export function createCatholicChurch(dem, mats, height=churchTips[2165]) {
  return buildCatholicChurch(dem,mats,height,makeClockDialTexture);
}

export function createReformedChurch(dem, mats, height=churchTips[2099]) {
  return reformedChurch(dem,mats,height);
}


// The editor, city and Blender export share these nine models. Heights here
// include the highest point of the roof, with the ground as the local origin.
export const civicTops={2046:15.33,2133:4.41,2166:25,2168:4.47,3055:13.53,
  3213:16.23,3868:6.54,3897:6.96,4049:42.9};

export function createCivicBuilding(id,dem,mats,height=civicTops[id],colliders=[]){
  let building;
  // Batch repeated glazing, rails and trim per building and material. Depth is
  // always measured outwards from the wall, including the returns along X.
  function facadeDetails(parent, draw) {
    const parts = new Map();
    const metal = mats.anthraciteMetal;
    function wall(edge, side = false) {
      function box(mat, u, y, depth, width, height, thickness) {
        const v = edge + Math.sign(edge) * depth;
        const transform = new THREE.Matrix4();
        if (side) transform.makeScale(thickness, height, width).setPosition(v, y, u);
        else transform.makeScale(width, height, thickness).setPosition(u, y, v);
        if (!parts.has(mat)) parts.set(mat, []);
        parts.get(mat).push(transform);
      }
      function glazing(u, y, width, height, panes, offset = 0) {
        // Opaque reveals keep the underlying plaster out of the translucent panes.
        box(metal, u, y, offset + 0.035, width, height, 0.08);
        box(mats.glassCurtain, u, y, offset + 0.102, width - 0.14, height - 0.14, 0.036);
        for (let i = 0; i <= panes; i++) {
          box(metal, u + (i / panes - 0.5) * (width - 0.07), y, offset + 0.12, 0.07, height, 0.10);
        }
        for (const sign of [-1, 1]) {
          box(metal, u, y + sign * (height / 2 - 0.035), offset + 0.115, width, 0.07, 0.09);
        }
      }
      function doors(u) {
        glazing(u, 1.24, 2.4, 2.44, 2);
        box(metal, u, 0.14, 0.14, 2.4, 0.22, 0.08);
        for (const x of [u - 0.14, u + 0.14]) {
          box(mats.pavilionRoof, x, 1.16, 0.19, 0.04, 0.65, 0.04);
          for (const y of [0.9, 1.42]) box(metal, x, y, 0.15, 0.04, 0.04, 0.08);
        }
      }
      return { box, glazing, doors };
    }
    draw(wall);
    const unit = new THREE.BoxGeometry();
    for (const [material, transforms] of parts) {
      const batch = new THREE.InstancedMesh(unit, material, transforms.length);
      transforms.forEach((transform, i) => batch.setMatrixAt(i, transform));
      batch.receiveShadow = true;
      parent.add(batch);
    }
  }
  switch (id){
    case 2046: { // Múzeum
      const gm = new THREE.Group();
      const mx = -39.9;
      const mz = -166.0;
      const my = dem.heightAt(mx, mz);
      const gmRotY = -2.442;
      gm.position.set(mx, my, mz);
      gm.rotation.y = gmRotY;

      addBox(gm, mats.stonePlinth, 0, -0.5, 0, 17.5, 3.0, 54.0);
      addBox(gm, mats.museumOchre, 0, 5.5, 0, 17.0, 9.4, 53.4);
      addBox(gm, mats.churchWhite, 0, 10.35, 0, 17.8, 0.55, 54.2);
      const roof = makeGableRoof(17.0, 53.4, 4.6, mats.roofTerra, mats.museumOchre, 0.65);
      roof.position.y = 10.6;
      gm.add(roof);

      // Classicist 4-column portico + grand arched entrance portal + stone stairs + triangular tympanum pediment!
      addBox(gm, mats.stonePlinth, 9.2, -0.25, 0, 2.8, 1.5, 11.4);
      addBox(gm, mats.stonePlinth, 9.6, 0.35, 0, 2.2, 0.55, 10.6);
      const gmDoor = makeArchedWindow(2.8, 4.4, 0.30, mats.churchWhite, mats.darkOak);
      gmDoor.position.set(8.52, 0.65, 0);
      gmDoor.rotation.y = Math.PI * 0.5;
      gm.add(gmDoor);
      // Classical stringcourse belt between 1st and 2nd floor
      addBox(gm, mats.churchWhite, 8.56, 5.15, 0, 0.22, 0.28, 53.6, false);
      for (let i = 0; i < 4; i++) {
        const czPos = -4.5 + i * 3.0;
        addBox(gm, mats.churchWhite, 9.5, 0.85, czPos, 1.05, 0.55, 1.05, false);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.41, 8.6, 14), mats.churchWhite);
        col.position.set(9.5, 5.4, czPos);
        col.castShadow = true;
        gm.add(col);
        addBox(gm, mats.churchWhite, 9.5, 9.85, czPos, 1.08, 0.42, 1.08, false);
      }
      // Portico architrave + triangular classical tympanum pediment
      addBox(gm, mats.churchWhite, 9.5, 10.35, 0, 1.45, 0.72, 11.8);
      const gmPedShape = new THREE.Shape();
      gmPedShape.moveTo(-6.1, 0);
      gmPedShape.lineTo(6.1, 0);
      gmPedShape.lineTo(0, 2.35);
      gmPedShape.closePath();
      const gmPed = new THREE.Mesh(new THREE.ExtrudeGeometry(gmPedShape, { depth: 1.4, bevelEnabled: false }), mats.churchWhite);
      gmPed.position.set(8.8, 10.7, 0);
      gmPed.rotation.y = Math.PI * 0.5;
      gm.add(gmPed);

      // Full 2-story historic windows with classical lintel cornices & sills along NE plaza facade (+X local)
      for (const wz of [-22, -18, -14, -10, -2.2, 2.2, 10, 14, 18, 22]) {
        for (const wy of [3.0, 7.2]) {
          if (Math.abs(wz) < 3 && wy < 5) continue; // keep entrance portal clean!
          addBox(gm, mats.churchWhite, 8.55, wy, wz, 0.16, 2.35, 1.48, false);
          addBox(gm, mats.cathedralGlass, 8.62, wy, wz, 0.12, 1.95, 1.12, false);
          addBox(gm, mats.churchWhite, 8.66, wy + 1.28, wz, 0.24, 0.20, 1.72, false);
          addBox(gm, mats.churchWhite, 8.64, wy - 1.22, wz, 0.22, 0.14, 1.64, false);
        }
      }
      const sign = makeSignboard('GEMERSKO-MALOHONTSKÉ MÚZEUM', 'Námestie M. Tompu • Rimavská Sobota', '#1e293b', '#f8fafc', 12.2, 1.38);
      sign.position.set(10.32, 10.35, 0);
      sign.rotation.y = Math.PI * 0.5;
      gm.add(sign);

      building=gm;
      colliders.push({ type: 'obox', cx: mx, cz: mz, hw: 9.0, hd: 27.2, rotY: gmRotY });
      break;
    }
    case 2166: { // Dom kultúry
      const dk = new THREE.Group();
      const dx = -165.3;
      const dz = 102.0;
      const dy = dem.heightAt(dx, dz);
      const dkRotY = 0.693;
      dk.position.set(dx, dy, dz);
      dk.rotation.y = dkRotY;

      // The cadastral outline, ortho and SRF1 returns all put the west
      // return at u=-27.4 and the pier line at v=31. The foyer is inset
      // on the promenade side. Keep its billboard and entrance datum.
      const stucco = mats.churchWhite;
      const roof = mats.roofFlatWhite;
      addBox(dk, stucco, 4.25, 4.5, 3.85, 63.1, 13, 53.7);
      addBox(dk, roof, 4.25, 11.12, 3.85, 63.4, .24, 54);
      addBox(dk, stucco, 4.25, 13.14, 27.75, 63.1, 4.28, 5.9);
      addBox(dk, roof, 4.25, 15.43, 27.75, 63.4, .30, 6.2);
      // The 15.5 m parapet turns the corner and continues to the
      // promenade, 13 m wide on the orthophoto.
      addBox(dk, stucco, -20.95, 13.14, .9, 12.7, 4.28, 47.8);
      addBox(dk, roof, -20.95, 15.43, .75, 13, .30, 47.8);

      facadeDetails(dk, wall => {
        // Glazing sits behind projecting concrete spandrels. A separate
        // darker fanlight catches the lintel shadow. Pane subdivisions
        // approximate the joinery between the measured column centres.
        const metal = mats.anthraciteMetal;
        function ribbon(face, left, right, bottom, top, panes) {
          const w=right-left, mid=(left+right)/2, h=top-bottom, cy=(top+bottom)/2;
          const rail=top-Math.min(.67,h*.24);
          face.box(mats.shopGlass, mid, cy, .045, w, h, .11);
          face.box(mats.shopDoorArch, mid, (top+rail)/2, .11, w, top-rail, .028);
          for (let i=0;i<=panes;i++) face.box(metal, left+w*i/panes, cy, .135, .068, h, .12);
          for (const y of [bottom,rail,top]) face.box(metal, mid, y, .15, w+.08, .066, .13);
          face.box(mats.pavilionRoof, mid, bottom-.07, .16, w+.19, .10, .36);
        }
        const lobby = wall(-23);
        for (const x of [-10.2, 10.2]) ribbon(lobby,x-7.8,x+7.8,.16,3.06,10);
        for (const x of [-1.2, 1.2]) lobby.doors(x);
        lobby.glazing(0, 2.76, 4.8, 0.6, 4);
        ribbon(lobby,-18,18,3.2,7.44,24);
        lobby.box(mats.pavilionRoof, 0, 3.12, 0.33, 6.4, 0.15, 0.7);
        for (const x of [-18.22, -12, -6, 6, 12, 18.22]) lobby.box(stucco, x, 3.82, 0.21, 0.42, 7.64, 0.44);

        // A break in the low west ribbon at -13..-4 marks the recessed entrance.
        const west = wall(-27.3, true);
        ribbon(west,-22.85,-13.1,1.91,4.35,7);
        ribbon(west,-3.9,30.54,1.91,4.35,23);
        ribbon(west,-22.85,30.54,6.21,9.12,36);
        ribbon(west,-22.85,30.54,11.31,13.78,36);
        ribbon(west,-12.95,-4.05,.26,3.61,6);
        for(const z of [-12.85,-4.15]) west.box(stucco,z,1.9,.26,.40,3.8,.57);
        west.box(mats.pavilionRoof,-8.5,3.73,1.55,9.02,.18,3.2);
        // The lowest row has a raised breast wall at the west corner,
        // solid infill between -8.2 and -1.9, and clear bays to the east.
        const rear=wall(30.7);
        ribbon(rear,-27.1,-16.24,2.1,4.47,7);
        ribbon(rear,-13.98,-10.16,.65,4.47,3);
        ribbon(rear,-1.7,34.65,1.17,4.47,24);
        ribbon(rear,-27.1,-16.24,6.31,9.16,7);
        ribbon(rear,-13.98,-8.92,6.31,9.16,3);
        ribbon(rear,-1.7,34.65,6.31,9.16,24);
        ribbon(rear,-27.1,-16.24,11.06,13.78,7);
        ribbon(rear,-13.98,34.65,11.06,13.78,32);
        for(const [lo,hi] of [[4.56,6.17],[9.24,10.94],[13.88,15.26]])
          rear.box(stucco,4.25,(lo+hi)/2,.23,63.14,hi-lo,.5);
        for(const x of [-9.9,-1.9,4.1,10.1,16.1,22.1]) rear.box(stucco,x,5.3,.24,.68,11.1,.55);
        rear.box(stucco,-15.1,7.56,.26,2.21,15.38,.59);
      });
      // The fly tower is over the west half of the hall. SRF1 resolves
      // a 16 m blind face at +25.8 m, rising to 25 m over the foyer.
      addBox(dk, stucco, 11.55, 14.14, 15.45, 19.7, 6.1, 18.4);
      addBox(dk, roof, 11.55, 17.32, 15.45, 19.96, .26, 18.66);
      addBox(dk, stucco, -6.4, 17.94, 15.8, 16.3, 13.66, 20.0);
      addBox(dk, mats.roofBitumen, -6.4, 24.885, 15.8, 16.64, .23, 20.34);
      const sign = makeSignboard('DOM KULTÚRY', 'Rimavská Sobota', '#0f172a', '#f8fafc', 9.0, 1.4);
      sign.position.set(0, 8.2, -23.3);
      sign.rotation.y = Math.PI;
      dk.add(sign);

      building=dk;
      const c=Math.cos(dkRotY),s=Math.sin(dkRotY);
      colliders.push({ type: 'obox', cx: dx+4.25*c+4.04*s, cz: dz-4.25*s+4.04*c, hw: 31.78, hd: 27.23, rotY: dkRotY });
      break;
    }
    case 2168: { // Sklenený pavilón
      const pav = new THREE.Group();
      const px = -317.8;
      const pz = -44.2;
      const py = dem.heightAt(px, pz) + 0.12;
      pav.position.set(px, py, pz);
      pav.rotation.y = 0.12; // Exact N-S alignment from #2168 OSM vertices

      // Clean low dark-granite base platform + warm oak interior floor
      addBox(pav, mats.anthraciteMetal, 0, 0.14, 0, 7.6, 0.28, 21.6);
      addBox(pav, mats.benchWood, 0, 0.30, 0, 6.8, 0.06, 20.4, false);
      // Warm lit central espresso bar & pastry counter core visible cleanly through transparent glass walls!
      addBox(pav, mats.warmInteriorGlow, 0, 1.55, -2.2, 2.6, 2.3, 9.5, false);
      addBox(pav, mats.benchWood, 0, 0.78, 3.2, 2.4, 1.15, 7.5, false);
      // Floor-to-ceiling reflective tinted architectural glass walls on all 4 sides
      addBox(pav, mats.glassCurtain,  3.55, 2.05, 0, 0.12, 3.6, 20.8, false);
      addBox(pav, mats.glassCurtain, -3.55, 2.05, 0, 0.12, 3.6, 20.8, false);
      addBox(pav, mats.glassCurtain, 0, 2.05,  10.4, 7.1, 3.6, 0.12, false);
      addBox(pav, mats.glassCurtain, 0, 2.05, -10.4, 7.1, 3.6, 0.12, false);
      // Crisp anthracite steel vertical mullions & corner posts
      for (let mz = -10.4; mz <= 10.5; mz += 2.6) {
        addBox(pav, mats.anthraciteMetal,  3.62, 2.05, mz, 0.14, 3.7, 0.14, false);
        addBox(pav, mats.anthraciteMetal, -3.62, 2.05, mz, 0.14, 3.7, 0.14, false);
      }
      for (let mx = -3.6; mx <= 3.65; mx += 2.4) {
        addBox(pav, mats.anthraciteMetal, mx, 2.05,  10.45, 0.14, 3.7, 0.14, false);
        addBox(pav, mats.anthraciteMetal, mx, 2.05, -10.45, 0.14, 3.7, 0.14, false);
      }
      // Horizontal transom bars
      addBox(pav, mats.anthraciteMetal, 0, 3.15,  10.46, 7.3, 0.10, 0.14, false);
      addBox(pav, mats.anthraciteMetal, 0, 3.15, -10.46, 7.3, 0.10, 0.14, false);
      addBox(pav, mats.anthraciteMetal,  3.63, 3.15, 0, 0.14, 0.10, 21.0, false);
      addBox(pav, mats.anthraciteMetal, -3.63, 3.15, 0, 0.14, 0.10, 21.0, false);
      // Sleek cantilevered bright silver-white modern flat roof + warm wooden interior soffit + glowing café pendants!
      addBox(pav, mats.benchWood, 0, 3.74, 0, 7.1, 0.10, 20.6, false);
      for (const lz of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mats.warmInteriorGlow);
        globe.position.set(0, 3.15, lz);
        pav.add(globe);
      }
      addBox(pav, mats.anthraciteMetal, 0, 3.92, 0, 8.6, 0.22, 22.8);
      addBox(pav, mats.pavilionRoof, 0, 4.18, 0, 8.9, 0.34, 23.1);
      // Subtle rooftop glass skylight strip
      addBox(pav, mats.glassCurtain, 0, 4.40, 0, 2.8, 0.14, 14.0, false);

      // WSW Glazed Conservatory & Outdoor Cafe Terrace wing (exact second arm of #2168!)
      const wing = new THREE.Group();
      wing.position.set(-7.6, 0, 2.6);
      wing.rotation.y = 0.28;
      addBox(wing, mats.benchWood, 0, 0.10, 0, 9.6, 0.20, 10.6);
      // Glass conservatory wall + steel pergola roof with smoked glass panels
      addBox(wing, mats.glassCurtain, 0, 1.85, -5.0, 9.0, 3.3, 0.12, false);
      addBox(wing, mats.glassCurtain, -4.5, 1.85, 0, 0.12, 3.3, 10.0, false);
      addBox(wing, mats.glassCurtain, 0, 0.72, 5.0, 9.0, 1.1, 0.08, false);
      for (const wx of [-4.55, -1.5, 1.5, 4.55]) {
        for (const wz of [-5.05, 0.0, 5.05]) {
          if (Math.abs(wx) < 4.0 && Math.abs(wz) < 4.0) continue;
          addBox(wing, mats.anthraciteMetal, wx, 1.85, wz, 0.14, 3.5, 0.14, false);
        }
      }
      addBox(wing, mats.anthraciteMetal, 0, 3.60, 0, 9.6, 0.18, 10.6);
      addBox(wing, mats.glassCurtain, 0, 3.72, 0, 9.2, 0.08, 10.2, false);
      // Outdoor cafe tables & crisp parasols on the terrace
      for (const [tx, tz] of [[-2.0, 2.2], [1.8, 2.2], [-2.0, -1.8], [1.8, -1.8]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.76, 8), mats.anthraciteMetal);
        leg.position.set(tx, 0.48, tz);
        wing.add(leg);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 12), mats.pavilionRoof);
        top.position.set(tx, 0.88, tz);
        wing.add(top);
      }
      // Two crisp outdoor terrace café parasols just outside the glass conservatory
      for (const [ux, uz] of [[-2.2, 6.8], [1.8, 6.8]]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.55, 8), mats.anthraciteMetal);
        pole.position.set(ux, 1.35, uz);
        wing.add(pole);
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.48, 8), mats.pavilionRoof);
        canopy.position.set(ux, 2.58, uz);
        canopy.castShadow = true;
        wing.add(canopy);
      }
      pav.add(wing);

      building=pav;
      colliders.push({ type: 'obox', cx: px, cz: pz, hw: 4.1, hd: 11.2, rotY: 0.12 });
      colliders.push({ type: 'obox', cx: -327.6, cz: -41.0, hw: 5.0, hd: 5.4, rotY: 0.40 });
      break;
    }
    case 4049: { // Evanjelický kostol
      const ev = new THREE.Group();
      const ex = -658.3;
      const ez = -350.1;
      const ey = dem.heightAt(ex, ez);
      const evRotY = 0.767;
      ev.position.set(ex, ey, ez);
      ev.rotation.y = evRotY;

      addBox(ev, mats.stonePlinth, 0, -0.4, 0, 14.4, 2.2, 26.0);
      addBox(ev, mats.churchPlaster, 0, 6.2, 0, 14.0, 11.2, 25.4);
      addBox(ev, mats.churchWhite, 0, 11.95, 0, 14.8, 0.5, 26.2);
      const evRoof = makeGableRoof(14.0, 25.4, 5.4, mats.roofChurchTerra, mats.churchPlaster, 0.65);
      evRoof.position.y = 12.15;
      ev.add(evRoof);

      // Rounded NW apse (-Z local)
      const apse = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 10.6, 16, 1, false, Math.PI, Math.PI), mats.churchPlaster);
      apse.position.set(0, 5.8, -12.7);
      ev.add(apse);
      const apseRoof = new THREE.Mesh(new THREE.ConeGeometry(6.1, 4.2, 16), mats.roofChurchTerra);
      apseRoof.position.set(0, 13.2, -12.7);
      ev.add(apseRoof);

      // Arched windows along both sides
      for (const wz of [-8.0, -2.5, 3.0, 8.5]) {
        const wl = makeArchedWindow(1.5, 3.2, 0.25, mats.churchWhite, mats.cathedralGlass);
        wl.position.set(-7.05, 5.2, wz); wl.rotation.y = -Math.PI * 0.5; ev.add(wl);
        const wr = makeArchedWindow(1.5, 3.2, 0.25, mats.churchWhite, mats.cathedralGlass);
        wr.position.set(7.05, 5.2, wz); wr.rotation.y = Math.PI * 0.5; ev.add(wr);
      }

      // Eclectic SE bell tower (+Z local): square lower shaft -> octagonal belfry -> copper bell helm
      const etz = 13.6;
      addBox(ev, mats.churchPlaster, 0, 11.5, etz, 6.4, 23.0, 6.4);
      addBox(ev, mats.churchWhite, 0, 14.0, etz, 6.8, 0.4, 6.8);
      addBox(ev, mats.churchWhite, 0, 22.8, etz, 7.0, 0.45, 7.0);
      const oct = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.1, 7.0, 8), mats.churchPlaster);
      oct.position.set(0, 26.5, etz);
      oct.rotation.y = Math.PI * 0.125;
      oct.castShadow = true;
      ev.add(oct);
      const bellPts = [
        new THREE.Vector2(3.15, 0.0), new THREE.Vector2(3.35, 1.4),
        new THREE.Vector2(2.4, 3.4), new THREE.Vector2(1.5, 5.2),
        new THREE.Vector2(0.75, 7.6), new THREE.Vector2(0.08, 10.6),
      ];
      const bellHelm = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 8), mats.copperPatina);
      bellHelm.position.set(0, 30.0, etz);
      bellHelm.castShadow = true;
      ev.add(bellHelm);
      addBox(ev, mats.goldCross, 0, 41.8, etz, 0.18, 2.2, 0.18, false);
      addBox(ev, mats.goldCross, 0, 42.3, etz, 1.05, 0.18, 0.18, false);

      building=ev;
      colliders.push({ type: 'obox', cx: ex, cz: ez, hw: 7.4, hd: 16.5, rotY: evRotY });
      break;
    }
    case 3055: { // Slovenská sporiteľňa
      const sb = new THREE.Group();
      const sbx = -431.8;
      const sbz = -106.8;
      const sby = dem.heightAt(sbx, sbz);
      const sbRotY = 0.6909; // +Z local points SE (facing Jánošíkova!), +X local points NE (SLSP corner closest to Hlavné námestie!)
      sb.position.set(sbx, sby, sbz);
      sb.rotation.y = sbRotY;

      // Right / NE half: SLOVENSKÁ SPORITEĽŇA — warm terracotta-beige stone tiles (3 stories, 10.6m)
      addBox(sb, mats.slspStone, 5.2, 5.3, 0, 10.4, 10.6, 15.6);
      // Horizontal limestone cornice & sill bands + 2 rows of refined bronze-framed recessed windows
      for (const cy of [3.45, 6.75, 10.35]) {
        addBox(sb, mats.churchWhite, 5.2, cy, 7.86, 10.5, 0.22, 0.22, false);
      }
      for (const wy of [5.4, 8.4]) {
        for (const wx of [2.6, 5.4, 8.2]) {
          addBox(sb, mats.anthraciteMetal, wx, wy, 7.82, 1.9, 2.0, 0.14, false);
          addBox(sb, mats.glassCurtain, wx, wy, 7.88, 1.72, 1.82, 0.08, false);
        }
      }
      // Ground-floor glass bank entrance + crisp blue/white SLOVENSKÁ SPORITEĽŇA sign centered cleanly on fascia band!
      addBox(sb, mats.anthraciteMetal, 6.6, 1.75, 7.86, 6.2, 3.1, 0.18, false);
      addBox(sb, mats.glassCurtain, 6.6, 1.75, 7.92, 5.8, 2.8, 0.12, false);
      const slspSign = makeSignboard('SLOVENSKÁ SPORITEĽŇA', '', '#f8fafc', '#1d4ed8', 5.2, 0.86);
      slspSign.position.set(6.5, 3.92, 8.04);
      sb.add(slspSign);

      // Left / SW half: BUSINESS CENTER RS — light-grey plaster piers + dark-taupe window bays (Photo 4!)
      const plaster = mats.churchWhite.clone();
      plaster.color.setHex(0xc8cacd);
      const taupe = new THREE.MeshStandardMaterial({ color: 0x7e766e, roughness: 0.81 });
      addBox(sb, plaster, -5.05, 5.3, 0, 10.1, 10.6, 15.6);
      facadeDetails(sb, wall => {
        const shop = wall(7.8);
        const courtyard = wall(-7.8);
        for (const x of [-8.65, -6.25, -3.85, -1.45]) {
          shop.box(taupe, x, 7.02, 0.035, 1.65, 5.92, 0.08);
          for (const [y, h] of [[5.47, 2.28], [8.78, 1.74]]) {
            shop.glazing(x, y, 1.37, h, 2, 0.08);
            shop.box(mats.pavilionRoof, x, y - h / 2, 0.16, 1.48, 0.08, 0.32);
            courtyard.glazing(x, y, 1.37, h, 2);
          }
        }
        shop.glazing(-7.75, 1.69, 3.5, 2.98, 3);
        shop.doors(-4.8);
        shop.glazing(-4.8, 2.83, 2.4, 0.7, 2);
        shop.glazing(-2.2, 1.69, 2.8, 2.98, 2);
        shop.box(mats.anthraciteMetal, -5.15, 3.23, 0.14, 8.85, 0.12, 0.32);
      });
      const bcSign = makeSignboard('BUSINESS CENTER RS', '', '#c8cacd', '#1e293b', 6.4, 0.88);
      bcSign.position.set(-4.8, 3.75, 7.96);
      sb.add(bcSign);

      // Dark charcoal pitched mansard roof spanning the whole modern corner block
      const sbRoof = makeGableRoof(16.0, 21.0, 2.8, mats.roofSlate, mats.anthraciteMetal, 0.35);
      sbRoof.position.set(0.1, 10.6, 0);
      sbRoof.rotation.y = Math.PI * 0.5;
      sb.add(sbRoof);

      // Iconic RED Packeta Z-BOX parcel locker right on the sidewalk under SLSP sign (exact Photo 4!)
      const zboxMat = new THREE.MeshStandardMaterial({ color: 0xcc1d2c, roughness: 0.42, metalness: 0.12 });
      addBox(sb, zboxMat, 1.4, 1.15, 8.65, 4.2, 2.25, 0.72);
      const zSign = makeSignboard('Packeta  Z-BOX', '', '#cc1d2c', '#ffffff', 3.8, 0.48);
      zSign.position.set(1.4, 1.98, 9.04);
      sb.add(zSign);
      // White-and-blue GLS parcel locker right next to Business Center entrance (Photo 4!)
      addBox(sb, mats.pavilionRoof, -8.8, 1.05, 8.55, 1.45, 2.05, 0.70);
      addBox(sb, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }), -8.8, 1.88, 8.92, 1.42, 0.32, 0.08, false);

      building=sb;
      colliders.push({ type: 'obox', cx: sbx, cz: sbz, hw: 10.6, hd: 8.2, rotY: sbRotY });
      break;
    }
    case 2133: { // Správcovia
      const fasciaDarkMat = new THREE.MeshStandardMaterial({ color: 0x454950, roughness: 0.52, metalness: 0.22 });
      const spravcoviaMat = typeof document==="undefined" ? mats.plasterClean : makeMondrianMat(['#f6b4c0', '#8496cc', '#d4608a', '#cfd3da'], 19);
      const sx = -112.47, sz = 436.27;
      const sy = dem.heightAt(sx, sz);
      const sRot = 0.970; // +Z = ESE facing P. Hostinského
      const spr = new THREE.Group();
      spr.position.set(sx, sy, sz);
      spr.rotation.y = sRot;

      addBox(spr, mats.stonePlinth, 0, -0.35, 0, 12.9, 1.1, 23.2);
      addBox(spr, spravcoviaMat, 0, 1.82, 0, 12.7, 3.45, 23.0);
      addBox(spr, fasciaDarkMat, 0, 3.92, 0, 13.15, 0.80, 23.45);
      addBox(spr, mats.roofFlatWhite, 0, 4.35, 0, 12.8, 0.12, 23.1, false);

      // Clean borderless white-on-anthracite "SPRÁVCOVIA" fascia sign on upper right of front (+Z) — exact May 2024 Street View!
      const sprSign = makeSignboard('◎ SPRÁVCOVIA', '', '#454950', '#ffffff', 6.2, 0.72, null);
      sprSign.position.set(2.4, 3.92, 11.78);
      spr.add(sprSign);

      // Side office windows & entrance along NNE driveway (+X = +6.38m) & SSW side (-X = -6.38m)
      for (const wz of [-7.5, -2.5, 2.5, 7.5]) {
        addBox(spr, mats.anthraciteMetal, 6.38, 1.85, wz, 0.14, 1.65, 1.85, false);
        addBox(spr, mats.glassCurtain, 6.43, 1.85, wz, 0.08, 1.45, 1.65, false);
        addBox(spr, mats.anthraciteMetal, -6.38, 1.85, wz, 0.14, 1.65, 1.85, false);
        addBox(spr, mats.glassCurtain, -6.43, 1.85, wz, 0.08, 1.45, 1.65, false);
      }

      building=spr;
      colliders.push({ type: 'obox', cx: sx, cz: sz, hw: 6.45, hd: 11.6, rotY: sRot });
      break;
    }
    case 3213: { // Záboj
      const fasciaDarkMat = new THREE.MeshStandardMaterial({ color: 0x454950, roughness: 0.52, metalness: 0.22 });
      const zx = -62.45, zz = 445.00;
      const zy = dem.heightAt(zx, zz);
      const zRot = -1.995; // +Z = WNW facing P. Hostinského (29.0m wide along X, 16.4m deep along Z)
      const zab = new THREE.Group();
      zab.position.set(zx, zy, zz);
      zab.rotation.y = zRot;

      const modernPureWhite = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.68, metalness: 0.02 });
      const pilMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.78 });
      addBox(zab, mats.sidewalk, 0, -0.2, 0, 29.4, 0.85, 16.8);
      addBox(zab, fasciaDarkMat, 0, 1.75, -1.2, 16.0, 3.2, 7.6);
      for (const px of [-13.2, -7.9, -2.6, 2.6, 7.9, 13.2]) {
        for (const pz of [7.1, -7.1]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 3.25, 12), pilMat);
          col.position.set(px, 1.68, pz);
          col.castShadow = true;
          zab.add(col);
        }
      }

      // Floors 2–4 (y = 3.3..13.1m): crisp pure-white insulated residential body + anthracite windows & corner loggias
      addBox(zab, modernPureWhite, 0, 8.2, 0, 29.0, 9.8, 16.4);
      for (const wy of [4.8, 8.1, 11.4]) {
        for (const wx of [-11.4, -7.6, -3.8, 0.0, 3.8, 7.6, 11.4]) {
          addBox(zab, mats.anthraciteMetal, wx, wy, 8.24, 1.65, 1.85, 0.12, false);
          addBox(zab, mats.glassCurtain, wx, wy, 8.29, 1.45, 1.65, 0.06, false);
          addBox(zab, mats.anthraciteMetal, wx, wy, -8.24, 1.65, 1.85, 0.12, false);
          addBox(zab, mats.glassCurtain, wx, wy, -8.29, 1.45, 1.65, 0.06, false);
        }
        addBox(zab, modernPureWhite, 14.9, wy - 0.95, 4.2, 1.0, 0.22, 6.2);
        addBox(zab, mats.glassCurtain, 15.35, wy - 0.35, 4.2, 0.08, 1.0, 6.1, false);
      }

      // Recessed 5th-floor penthouse (y = 13.1..16.0m) + rooftop terrace railing + anthracite parapet cap
      addBox(zab, modernPureWhite, -1.5, 14.55, -1.0, 23.5, 2.9, 12.6);
      addBox(zab, mats.anthraciteMetal, -1.5, 16.10, -1.0, 23.9, 0.26, 13.0);
      addBox(zab, mats.glassCurtain, 0, 13.65, 8.12, 28.6, 1.05, 0.08, false);
      for (const wx of [-9.0, -3.0, 3.0, 8.0]) {
        addBox(zab, mats.anthraciteMetal, wx, 14.45, 5.34, 2.6, 2.0, 0.12, false);
        addBox(zab, mats.glassCurtain, wx, 14.45, 5.39, 2.35, 1.8, 0.06, false);
      }

      building=zab;
      colliders.push({ type: 'obox', cx: zx, cz: zz, hw: 14.6, hd: 8.3, rotY: zRot });
      break;
    }
    case 3897: { // STK
      const stkAnthracite = new THREE.MeshStandardMaterial({ color: 0x3e4551, roughness: 0.52, metalness: 0.24 });
      const stkDoorDark = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.46, metalness: 0.34 });
      const stkDoorRib = new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.42, metalness: 0.45 });
      const stkYellow = new THREE.MeshStandardMaterial({ color: 0xeaba0c, roughness: 0.36, metalness: 0.12 });
      const kx = 876.62, kz = 925.72;
      const ky = dem.heightAt(kx, kz);
      const kRot = -0.769;
      const stk = new THREE.Group();
      stk.position.set(kx, ky, kz);
      stk.rotation.y = kRot;

      addBox(stk, mats.stonePlinth, 0, -0.35, 0, 43.4, 1.1, 17.8);

      // Left / NW Taller Drive-Through STK Inspection Hall (lx = -21.6..-1.6 -> center -11.6, width 20.0m, height 6.8m)
      addBox(stk, stkAnthracite, -11.6, 3.4, 0, 20.0, 6.8, 17.6);
      addBox(stk, stkYellow, -11.6, 6.72, 0, 20.3, 0.32, 17.9);
      addBox(stk, mats.roofBitumen, -11.6, 6.90, 0, 19.9, 0.12, 17.5, false);

      // Right / SE Customer Reception & "STK kancel Ceco" Office Wing (lx = -1.6..+21.6 -> center +10.0, width 23.2m, height 5.1m)
      addBox(stk, stkAnthracite, 10.0, 2.55, 0, 23.2, 5.1, 17.6);
      addBox(stk, stkYellow, 10.0, 5.02, 0, 23.5, 0.28, 17.9);
      addBox(stk, mats.roofBitumen, 10.0, 5.20, 0, 23.1, 0.12, 17.5, false);

      // GIANT 3D GOLDEN-YELLOW "S   T   K" LETTERS on the 43.2m NE wall (-Z = -8.92m) facing Školská main road (exact skolska_stk_3!)
      if(typeof document!=='undefined'){
        const scv = document.createElement('canvas');
        scv.width = 1024; scv.height = 256;
        const sctx = scv.getContext('2d');
        sctx.fillStyle = '#3e4551';
        sctx.fillRect(0, 0, 1024, 256);
        sctx.strokeStyle = 'rgba(24,28,34,0.50)';
        sctx.lineWidth = 3;
        for (let y = 32; y < 256; y += 36) { sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(1024, y); sctx.stroke(); }
        sctx.strokeStyle = 'rgba(175,184,196,0.38)';
        sctx.lineWidth = 5;
        for (let x = 128; x < 1024; x += 192) { sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, 256); sctx.stroke(); }
        sctx.fillStyle = '#eaba0c';
        sctx.font = '900 205px -apple-system, BlinkMacSystemFont, "Arial Black", sans-serif';
        sctx.textAlign = 'center';
        sctx.textBaseline = 'middle';
        sctx.fillText('S     T     K', 512, 138);
        const stex = new THREE.CanvasTexture(scv);
        stex.colorSpace = THREE.SRGBColorSpace;
        stex.anisotropy = 4;
        const smat = new THREE.MeshStandardMaterial({ map: stex, roughness: 0.46, metalness: 0.18 });
        const stkWallPanel = new THREE.Mesh(new THREE.PlaneGeometry(28.0, 4.6), smat);
        stkWallPanel.position.set(2.5, 2.55, -8.88);
        stkWallPanel.rotation.y = Math.PI;
        stk.add(stkWallPanel);
      }

      // Drive-through sectional roll-up doors with bright #EABA0C yellow portal frames + horizontal steel ribs & vision windows!
      for (const dx of [-16.2, -7.2]) {
        addBox(stk, stkYellow, dx, 2.55, 8.86, 4.6, 4.9, 0.16);
        addBox(stk, stkDoorDark, dx, 2.42, 8.92, 4.0, 4.55, 0.14);
        for (const ry of [0.8, 1.5, 2.2, 2.9, 3.6, 4.3]) {
          addBox(stk, stkDoorRib, dx, ry, 8.98, 3.9, 0.06, 0.06, false);
        }
        addBox(stk, mats.glassCurtain, dx, 2.55, 8.99, 3.2, 0.48, 0.05, false);
        const baySign = makeSignboard('STK  •  EMISNÁ KONTROLA', 'u Myšiaka • Školská 38/A', '#181b20', '#eaba0c', 4.4, 0.68, '#eaba0c');
        baySign.position.set(dx, 5.65, 8.94);
        stk.add(baySign);
      }
      for (const dz of [-4.2, 4.2]) {
        addBox(stk, stkYellow, -21.64, 2.55, dz, 0.16, 4.9, 4.8);
        addBox(stk, stkDoorDark, -21.70, 2.42, dz, 0.14, 4.55, 4.2);
        for (const ry of [0.8, 1.5, 2.2, 2.9, 3.6, 4.3]) {
          addBox(stk, stkDoorRib, -21.76, ry, dz, 0.06, 0.06, 4.1, false);
        }
        addBox(stk, mats.glassCurtain, -21.77, 2.55, dz, 0.05, 0.48, 3.3, false);
      }
      const nwSign = makeSignboard('STK u Myšiaka', 'Technická & Emisná kontrola • Kontrola originality', '#181b20', '#eaba0c', 11.2, 1.05, '#eaba0c');
      nwSign.position.set(-21.72, 5.75, 0.0);
      nwSign.rotation.y = -Math.PI * 0.5;
      stk.add(nwSign);

      // Customer Reception ("PRÍJEM VOZIDIEL" + STK kancel Ceco) on SW forecourt (+Z = +8.86m, lx = +1.5..+19.0)
      const prijemSign = makeSignboard('PRÍJEM VOZIDIEL', 'STK u Myšiaka • Kancelária & Čakáreň', '#eaba0c', '#111317', 5.8, 0.86, null);
      prijemSign.position.set(4.5, 4.12, 8.94);
      stk.add(prijemSign);
      addBox(stk, stkYellow, 4.5, 1.65, 8.86, 3.8, 3.1, 0.14);
      addBox(stk, mats.glassCurtain, 4.5, 1.62, 8.92, 3.4, 2.85, 0.08, false);
      for (const wx of [10.8, 15.2, 19.0]) {
        addBox(stk, mats.anthraciteMetal, wx, 2.15, 8.86, 2.4, 1.65, 0.12, false);
        addBox(stk, mats.glassCurtain, wx, 2.15, 8.91, 2.15, 1.45, 0.06, false);
      }

      // Open concrete forecourt with only a low 0.32m parking curb on the NW edge (no perimeter fence — verified 1:1!)
      addBox(stk, mats.stonePlinth, -22.2, 0.22, 16.5, 0.35, 0.32, 14.0);

      // Ornamental green bushes along the NE Školská verge in front of the giant S T K letters (exact skolska_stk_3!)
      const shrubMat = new THREE.MeshStandardMaterial({ color: 0x4d7c38, roughness: 0.88 });
      for (const bx of [-8.0, -3.5, 1.5, 6.2, 11.5]) {
        const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), shrubMat);
        sh.position.set(bx, 0.65, -10.4);
        sh.scale.set(1.2, 0.82, 1.0);
        stk.add(sh);
      }

      building=stk;
      colliders.push({ type: 'obox', cx: kx, cz: kz, hw: 21.8, hd: 8.9, rotY: kRot });
      break;
    }
    case 3868: { // Mimesis
      const mimesisWhite = new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.58, metalness: 0.03 });
      const mimesisBlack = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.42, metalness: 0.24 });
      const mimesisYellow = new THREE.MeshStandardMaterial({ color: 0xffc700, roughness: 0.36, metalness: 0.12 });
      const mx = 819.52, mz = 685.10;
      const my = dem.heightAt(mx, mz);
      const mRot = -2.225; // +Z faces WSW toward Školská
      const mim = new THREE.Group();
      mim.position.set(mx, my, mz);
      mim.rotation.y = mRot;

      addBox(mim, mats.stonePlinth, 0, -0.35, 0, 25.0, 1.1, 27.2);
      // Smooth contemporary minimalist pure-white CNC production & studio volume (ZERO historic classical window texture!)
      addBox(mim, mimesisWhite, 0, 3.1, 0, 24.8, 6.2, 27.0);
      addBox(mim, mimesisBlack, -3.5, 3.25, 13.55, 16.4, 6.3, 0.45);
      addBox(mim, mimesisYellow, -3.5, 6.22, 13.82, 16.5, 0.28, 0.22);
      addBox(mim, mimesisBlack, 0, 6.28, 0, 25.2, 0.34, 27.4);
      addBox(mim, mats.roofFlatWhite, 0, 6.48, 0, 24.8, 0.12, 27.0, false);

      // Modern horizontal clerestory window on the right white CNC production wing
      addBox(mim, mimesisBlack, 8.2, 4.45, 13.54, 5.4, 1.35, 0.12, false);
      addBox(mim, mats.glassCurtain, 8.2, 4.45, 13.59, 5.1, 1.15, 0.06, false);

      // Floor-to-ceiling glazed furniture showroom front w/ warm interior glow
      addBox(mim, mats.warmInteriorGlow, -3.5, 2.05, 13.45, 14.2, 3.6, 0.12, false);
      addBox(mim, mats.glassCurtain, -3.5, 2.08, 13.80, 14.6, 3.7, 0.10, false);
      for (let gx = -10.8; gx <= 3.9; gx += 3.65) {
        addBox(mim, mimesisBlack, gx, 2.08, 13.86, 0.12, 3.75, 0.12, false);
      }

      // Crisp Mimesis brand fascia signs (front + NW side facing Školská approach)
      const mimFront = makeSignboard('MIMESIS', 'NÁBYTOK NA MIERU  •  DIZAJNOVÉ ŠTÚDIO  •  Školská', '#111317', '#ffffff', 9.8, 1.15, '#ffc700');
      mimFront.position.set(-3.5, 4.95, 13.88);
      mim.add(mimFront);
      const mimSide = makeSignboard('MIMESIS  STUDIO', 'Výroba nábytku • Rimavská Sobota', '#111317', '#ffc700', 8.6, 1.05, '#ffc700');
      mimSide.position.set(-12.48, 4.85, 2.5);
      mimSide.rotation.y = -Math.PI * 0.5;
      mim.add(mimSide);

      building=mim;
      colliders.push({ type: 'obox', cx: mx, cz: mz, hw: 12.5, hd: 13.6, rotY: mRot });
      break;
    }
    default: throw Error('Neznáma budova '+id);
  }
  building.name='RS_'+id;
  building.scale.y=height/civicTops[id];
  return building;
}

export function buildRimavskaSobotaLandmarks(scene, dem, mats, scanCoverage = null, teatriumHeight = 5, tips=churchTips, hekHeight=HEKSCHOV_EAVE, orolHeight, civicHeights=civicTops) {
  const root = new THREE.Group();
  root.name = 'RS_Landmarks_Root';
  const colliders = [];
  const animatedFountainJets = [];
  const lampLights = [];

  // Separate local rectangles avoid blocking the pavement by either tower.
  const churches = [
    [createCatholicChurch(dem,mats,tips[2165]), catholicParts],
    [createReformedChurch(dem,mats,tips[2099]), reformedColliders],
  ];
  for (const [building, parts] of churches) {
    root.add(building);
    for (const [x,z,hw,hd] of parts) {
      const centre = building.localToWorld(new THREE.Vector3(x,0,z));
      colliders.push({type:'obox',cx:centre.x,cz:centre.z,hw,hd,rotY:building.rotation.y});
    }
  }

  for(const key of Object.keys(civicTops)){
    root.add(createCivicBuilding(Number(key),dem,mats,civicHeights[key],colliders));
  }

  // 4D. Čierny orol
  const orol=createCiernyOrol(dem,mats,orolHeight);
  root.add(orol.root);
  colliders.push(...orol.colliders);

  // =========================================================================
  // 4E. Hekschov roh and adjoining square
  {
    root.add(createHekschov(dem,mats,hekHeight));
    colliders.push(hekschovCollider);

    // 1B) #3124 La Cubana Outdoor Café Terrace & Cream Canopy right next to Hekschov roh (Photos 1 & 3!)
    {
      const lc = new THREE.Group();
      const lcx = -390.8, lcz = -115.6;
      lc.position.set(lcx, dem.heightAt(lcx, lcz), lcz);
      lc.rotation.y = 0.62;
      // Wooden slat outdoor terrace enclosure
      addBox(lc, mats.benchWood, 0, 0.55, 2.2, 7.6, 1.0, 0.12);
      addBox(lc, mats.benchWood, -3.75, 0.55, 1.1, 0.12, 1.0, 2.2);
      addBox(lc, mats.benchWood,  3.75, 0.55, 1.1, 0.12, 1.0, 2.2);
      // Cream-white café tent canopy overhead
      const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.72, 4), mats.churchWhite);
      tent.position.set(0.2, 2.95, 1.1);
      tent.rotation.y = Math.PI * 0.25;
      tent.castShadow = true;
      lc.add(tent);
      const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.7, 8), mats.anthraciteMetal);
      tPole.position.set(0.2, 1.4, 1.1);
      lc.add(tPole);
      root.add(lc);
    }

    // 4) Iconic tall organic spruce tree (smrek) on Hlavné námestie + tall spruces lining 4 Jánošíkova
    //    Built from organic layered photographic evergreen branch fronds (zero smooth plastic Christmas cones!)
    const spruceBoughMat = mats.treeLeafCard.clone();
    spruceBoughMat.color = new THREE.Color(0x4b7642);
    spruceBoughMat.emissive = new THREE.Color(0x142810);
    spruceBoughMat.emissiveIntensity = 0.28;
    const spruceCoreMat = new THREE.MeshStandardMaterial({
      color: 0x264222,
      roughness: 0.94,
    });
    const boughGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const addOrganicSpruce = (spx, spz, scale = 1.0) => {
      const spy = dem.heightAt(spx, spz) + 0.12;
      const spruce = new THREE.Group();
      spruce.position.set(spx, spy, spz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.30 * scale, 8.8 * scale, 10), mats.treeBark);
      trunk.position.y = 4.4 * scale;
      trunk.castShadow = true;
      spruce.add(trunk);

      // Shaded inner evergreen core so zero sky leaks through deep interior
      const core = new THREE.Mesh(new THREE.ConeGeometry(1.05 * scale, 8.2 * scale, 8), spruceCoreMat);
      core.position.y = 5.4 * scale;
      core.castShadow = true;
      spruce.add(core);

      // 8 organic spiral whorls of photographic alpha-cutout evergreen branch fronds!
      const nTiers = 8;
      for (let tier = 0; tier < nTiers; tier++) {
        const f = tier / (nTiers - 1);
        const yT = (1.8 + f * 7.7) * scale;
        const ringR = (1.65 * (1 - f * 0.80) + 0.14) * scale;
        const cardS = (2.40 * (1 - f * 0.64) + 0.55) * scale;
        const nBoughs = tier < 4 ? 6 : tier < 6 ? 5 : 4;
        for (let b = 0; b < nBoughs; b++) {
          const ang = (b / nBoughs) * Math.PI * 2 + tier * 0.61;
          const frond = new THREE.Mesh(boughGeo, spruceBoughMat);
          frond.position.set(Math.cos(ang) * ringR * 0.55, yT, Math.sin(ang) * ringR * 0.55);
          frond.rotation.set(0.42 + (b % 2) * 0.14, -ang + Math.PI * 0.5, (b % 2 === 0 ? 0.12 : -0.12));
          frond.scale.set(cardS, cardS * 0.88, 1);
          frond.receiveShadow = true;
          spruce.add(frond);
        }
      }
      for (let k = 0; k < 3; k++) {
        const tip = new THREE.Mesh(boughGeo, spruceBoughMat);
        tip.position.set(0, 9.9 * scale, 0);
        tip.rotation.set(0.12, (k / 3) * Math.PI, 0);
        tip.scale.set(1.15 * scale, 1.55 * scale, 1);
        spruce.add(tip);
      }
      root.add(spruce);
      colliders.push({ type: 'circle', x: spx, z: spz, r: 0.95 * scale });
    };
    addOrganicSpruce(-327.0, -62.5, 1.0);  // Hlavné námestie central spruce!
    // Jánošíkova street spruces in front of #2203 (EXACT Photo 4, 5 & 6!)
    addOrganicSpruce(-444.0, -96.5, 1.15);
    addOrganicSpruce(-456.0, -86.5, 1.25);
    addOrganicSpruce(-474.0, -72.0, 1.10);
    addOrganicSpruce(-492.0, -58.0, 1.20);

    // 5) Authentic Low White Rounded Granite Dome Bollards (kamenné pologule — exact Photos 1, 2 & 3!)
    const domeBollardGeo = new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    for (let k = 0; k < 16; k++) {
      const t = k / 15;
      const bx = -352.0 + t * (-396.0 - (-352.0));
      const bz = -36.0 + t * (-88.0 - (-36.0));
      const by = dem.heightAt(bx, bz) + 0.14;
      const bol = new THREE.Mesh(domeBollardGeo, mats.churchWhite);
      bol.position.set(bx, by, bz);
      root.add(bol);
    }
    // Granite dome bollards also lining the NW corner in front of Telekom / La Cubana (Photo 1 & 3!)
    for (let k = 0; k < 7; k++) {
      const t = k / 6;
      const bx = -396.0 + t * (-376.0 - (-396.0));
      const bz = -109.0 + t * (-122.0 - (-109.0));
      const by = dem.heightAt(bx, bz) + 0.14;
      const bol = new THREE.Mesh(domeBollardGeo, mats.churchWhite);
      bol.position.set(bx, by, bz);
      root.add(bol);
    }

    // 6) Ornate Black Cast-Iron 3-Globe Historic Streetlamps w/ Lush Geranium Flower Planters (Photos 1, 2 & 3!)
    const flowerRedMat = new THREE.MeshStandardMaterial({ color: 0xd62839, roughness: 0.78 });
    const flowerPinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.78 });
    const planterGreenMat = new THREE.MeshStandardMaterial({ color: 0x2d6a32, roughness: 0.85 });
    for (const [lx, lz] of [[-386.5, -73.5], [-397.5, -86.5], [-391.0, -108.5], [-375.0, -61.5]]) {
      const ly = dem.heightAt(lx, lz) + 0.14;
      const lg = new THREE.Group();
      lg.position.set(lx, ly, lz);
      const basePed = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.75, 10), mats.anthraciteMetal);
      basePed.position.y = 0.38;
      lg.add(basePed);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 4.35, 10), mats.anthraciteMetal);
      pole.position.y = 2.25;
      lg.add(pole);
      // Wrought-iron hanging flower planter bowl + lush green foliage + multi-colored red/pink geranium clusters!
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.24, 10), mats.anthraciteMetal);
      bowl.position.y = 2.95;
      lg.add(bowl);
      for (let b = 0; b < 8; b++) {
        const a = (b / 8) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), planterGreenMat);
        leaf.position.set(Math.cos(a) * 0.24, 3.12, Math.sin(a) * 0.24);
        lg.add(leaf);
        const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), b % 2 === 0 ? flowerRedMat : flowerPinkMat);
        bloom.position.set(Math.cos(a + 0.3) * 0.28, 3.22, Math.sin(a + 0.3) * 0.28);
        lg.add(bloom);
      }
      // Curved wrought-iron cross-arm + 3 classic glass globe lanterns
      addBox(lg, mats.anthraciteMetal, 0, 4.18, 0, 1.12, 0.06, 0.06, false);
      for (const ox of [-0.52, 0, 0.52]) {
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), mats.streetLampBulb);
        lantern.position.set(ox, ox === 0 ? 4.62 : 4.36, 0);
        lg.add(lantern);
      }
      root.add(lg);
    }

    // 7) Iconic City-Wide Brand & Civic Fascia Signboards (Pošta 1, Kaufland, Lidl, Billa, Tesco + COOP Jednota, Gymnázium, Župný dom, Polícia, Zimný štadión, Plaváreň, OC — exact OSM outward normals!)
    const brandSigns = [
      { text: 'SLOVENSKÁ POŠTA', sub: 'Rimavská Sobota 1 • 979 01', x: -451.5, z: -11.9, rot: -2.428, y: 6.2, bg: '#facc15', fg: '#1e3a8a', w: 9.6, h: 1.45 },
      { text: 'KAUFLAND', sub: 'Rimavská Sobota', x: -101.4, z: -7.3, rot: -2.399, y: 6.4, bg: '#dc2626', fg: '#ffffff', w: 12.0, h: 2.1 },
      { text: 'LIDL', sub: 'Sídlisko Západ', x: -803.2, z: -268.9, rot: 2.536, y: 5.8, bg: '#1d4ed8', fg: '#facc15', w: 7.4, h: 2.0 },
      { text: 'LIDL', sub: 'Rimavská Sobota', x: 40.5, z: 342.1, rot: 2.624, y: 4.8, bg: '#1d4ed8', fg: '#facc15', w: 7.4, h: 2.0 },
      { text: 'BILLA', sub: 'Supermarket', x: 105.6, z: 324.5, rot: -0.519, y: 5.8, bg: '#facc15', fg: '#dc2626', w: 8.6, h: 1.9 },
      { text: 'TESCO', sub: 'Hypermarket Rimavská Sobota', x: -1419.9, z: -363.6, rot: -0.467, y: 5.2, bg: '#f8fafc', fg: '#1d4ed8', w: 11.5, h: 2.0 },
      { text: 'COOP JEDNOTA', sub: 'Supermarket • P. Hostinského', x: -114.5, z: 467.0, rot: 0.966, y: 3.6, bg: '#15803d', fg: '#ffffff', w: 7.2, h: 1.15 },
      { text: 'GYMNÁZIUM IVANA KRASKA', sub: 'Obchodná akadémia • P. Hostinského', x: -43.5, z: 554.8, rot: 1.149, y: 8.2, bg: '#1e293b', fg: '#f8fafc', w: 11.8, h: 1.45 },
      { text: 'ŽUPNÝ DOM', sub: 'Námestie Mihálya Tompu', x: 42.0, z: -154.3, rot: -0.800, y: 9.2, bg: '#1e293b', fg: '#facc15', w: 7.6, h: 1.25 },
      { text: 'DAŇOVÝ ÚRAD', sub: 'Rimavská Sobota', x: 33.1, z: -14.3, rot: -0.879, y: 8.4, bg: '#172554', fg: '#ffffff', w: 7.4, h: 1.2 },
      { text: 'POLÍCIA', sub: 'Okresné riaditeľstvo PZ', x: -16.8, z: 257.9, rot: 1.130, y: 9.8, bg: '#1e3a8a', fg: '#facc15', w: 7.0, h: 1.3 },
      { text: 'ZIMNÝ ŠTADIÓN', sub: 'Rimavská Sobota', x: -1429.1, z: -37.6, rot: 0.842, y: 5.0, bg: '#0f172a', fg: '#38bdf8', w: 10.5, h: 1.65 },
      { text: 'MESTSKÁ PLAVÁREŇ', sub: 'Relax & Plávanie', x: -1263.1, z: -29.4, rot: -0.476, y: 5.0, bg: '#0284c7', fg: '#ffffff', w: 9.6, h: 1.55 },
      { text: 'OC SPEKTRUM', sub: 'Nákupné centrum • JYSK', x: -189.5, z: 964.4, rot: -0.435, y: 5.0, bg: '#111827', fg: '#facc15', w: 10.8, h: 1.75 },
      { text: 'OC GALÉRIA KOMÍN', sub: 'Nákupné centrum', x: -1362.4, z: -592.6, rot: 2.516, y: 5.0, bg: '#1e293b', fg: '#f8fafc', w: 10.8, h: 1.75 },
      { text: 'AUTOBUSOVÁ STANICA', sub: 'Rimavská Sobota • SAD', x: 480.5, z: -157.7, rot: 0.965, y: 3.5, bg: '#0f172a', fg: '#38bdf8', w: 11.4, h: 1.55 },
      { text: 'OC PRIMUM', sub: 'Obchodná galéria • Rimavská Sobota', x: -1398.3, z: -452.7, rot: -0.625, y: 5.0, bg: '#1e293b', fg: '#f8fafc', w: 10.6, h: 1.65 },
      { text: 'ÚRAD PRÁCE', sub: 'Soc. vecí a rodiny • Rimavská Sobota', x: -450.1, z: -635.6, rot: 2.486, y: 6.7, bg: '#172554', fg: '#ffffff', w: 9.2, h: 1.35 },
      { text: 'CBA POTRAVINY', sub: 'Supermarket • Sídlisko Západ', x: -629.2, z: -263.4, rot: -0.839, y: 3.5, bg: '#b91c1c', fg: '#ffffff', w: 8.2, h: 1.3 },
      { text: 'VŠEOBECNÁ ZDRAVOTNÁ POISŤOVŇA', sub: 'Pobočka Rimavská Sobota', x: 10.8, z: -38.2, rot: -0.850, y: 9.2, bg: '#0369a1', fg: '#ffffff', w: 10.2, h: 1.35 },
      { text: 'ORBIS', sub: 'Kino & Kultúrne centrum', x: -2.2, z: -36.8, rot: 0.716, y: 8.4, bg: '#18181b', fg: '#facc15', w: 7.2, h: 1.25 },
      { text: 'DOM OSVETY', sub: 'Rimavská Sobota', x: 69.7, z: -369.7, rot: 1.045, y: 6.2, bg: '#3f523a', fg: '#f8fafc', w: 9.0, h: 1.25 },
      { text: 'HOTEL CARRERA', sub: 'Reštaurácia & Ubytovanie', x: 730.1, z: -267.0, rot: -0.878, y: 7.6, bg: '#292524', fg: '#f59e0b', w: 8.4, h: 1.3 },
      { text: 'HVEZDÁREŇ A PLANETÁRIUM', sub: 'M. Hella • Rimavská Sobota', x: -1266.1, z: 942.2, rot: -2.223, y: 4.9, bg: '#0f172a', fg: '#38bdf8', w: 9.4, h: 1.35 },
    ];
    for (const bs of brandSigns) {
      const sign = makeSignboard(bs.text, bs.sub, bs.bg, bs.fg, bs.w, bs.h);
      sign.position.set(bs.x, dem.heightAt(bs.x, bs.z) + bs.y, bs.z);
      sign.rotation.y = bs.rot;
      root.add(sign);
    }
  }

  // =========================================================================
  // 5. SCULPTED DARK-GRANITE CENTRAL FOUNTAIN OF HLAVNÉ NÁMESTIE (-303.0, -84.0)
  // =========================================================================
  {
    const fx = -303.0;
    const fz = -84.0;
    const fy = dem.heightAt(fx, fz) + 0.14;
    const fGrp = new THREE.Group();
    fGrp.position.set(fx, fy, fz);

    const darkGranite = new THREE.MeshStandardMaterial({ color: 0x4b515a, roughness: 0.42, metalness: 0.14 });
    const lightGranite = new THREE.MeshStandardMaterial({ color: 0x8e959e, roughness: 0.50, metalness: 0.08 });

    // Wide stepped granite curb & circular dark-granite basin wall
    const stepBase = new THREE.Mesh(new THREE.CylinderGeometry(4.95, 5.15, 0.22, 32), lightGranite);
    stepBase.position.y = 0.11;
    stepBase.receiveShadow = true;
    fGrp.add(stepBase);

    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.62, 0.72, 32), darkGranite);
    basinOuter.position.y = 0.48;
    basinOuter.castShadow = true;
    basinOuter.receiveShadow = true;
    fGrp.add(basinOuter);

    const copingRim = new THREE.Mesh(new THREE.TorusGeometry(4.36, 0.16, 10, 32), lightGranite);
    copingRim.rotation.x = Math.PI * 0.5;
    copingRim.position.y = 0.84;
    fGrp.add(copingRim);

    const basinWater = new THREE.Mesh(
      new THREE.CylinderGeometry(4.15, 4.15, 0.14, 32),
      new THREE.MeshPhysicalMaterial({ color: 0x1aa6c4, roughness: 0.05, metalness: 0.08, clearcoat: 1.0, envMapIntensity: 1.45 })
    );
    basinWater.position.y = 0.72;
    fGrp.add(basinWater);

    // Sculpted dark-granite tiered bowls (replaces old beige mushroom!)
    const pedestalPts = [
      new THREE.Vector2(1.05, 0.0),
      new THREE.Vector2(0.72, 0.45),
      new THREE.Vector2(0.42, 1.15),
      new THREE.Vector2(1.68, 1.48),
      new THREE.Vector2(1.72, 1.66),
      new THREE.Vector2(1.52, 1.66),
      new THREE.Vector2(0.38, 1.48),
      new THREE.Vector2(0.32, 2.35),
      new THREE.Vector2(0.95, 2.62),
      new THREE.Vector2(0.98, 2.74),
      new THREE.Vector2(0.24, 2.64),
      new THREE.Vector2(0.14, 3.10),
    ];
    const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedestalPts, 24), darkGranite);
    pedestal.position.y = 0.58;
    pedestal.castShadow = true;
    fGrp.add(pedestal);

    const jetMat = new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.78,
    });
    // Central vertical plume + 12 outer sparkling arching jets
    const centerPlume = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.35, 10), jetMat);
    centerPlume.position.y = 4.25;
    fGrp.add(centerPlume);
    animatedFountainJets.push({ mesh: centerPlume, phase: 0 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.075, 1.85, 8), jetMat);
      jet.position.set(Math.cos(a) * 1.45, 2.05, Math.sin(a) * 1.45);
      jet.rotation.z = -Math.cos(a) * 0.46;
      jet.rotation.x = Math.sin(a) * 0.46;
      fGrp.add(jet);
      animatedFountainJets.push({ mesh: jet, phase: i * 0.52 });
    }
    root.add(fGrp);
    colliders.push({ type: 'circle', x: fx, z: fz, r: 4.85 });

    // Pomník Sándora Petőfiho — sculpted granite pedestal, cornice & patinated bronze figure on Hlavné námestie!
    {
      const px = -332.0, pz = -72.0;
      const py = dem.heightAt(px, pz) + 0.16;
      const mon = new THREE.Group();
      mon.position.set(px, py, pz);
      mon.rotation.y = 2.45;
      // Stepped dressed ashlar granite base + classical pedestal + molded cap
      addBox(mon, mats.plinthArch, 0, 0.16, 0, 2.55, 0.32, 2.55);
      addBox(mon, mats.stonePlinth, 0, 0.44, 0, 2.05, 0.26, 2.05);
      addBox(mon, mats.modernTrav, 0, 0.64, 0, 1.55, 0.16, 1.55);
      addBox(mon, mats.modernTrav, 0, 1.52, 0, 1.18, 1.60, 1.18);
      addBox(mon, mats.stonePlinth, 0, 2.38, 0, 1.46, 0.18, 1.46);
      addBox(mon, mats.plinthArch, 0, 2.54, 0, 1.24, 0.16, 1.24);
      // Engraved dark bronze memorial plaque on front face
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b493f, roughness: 0.34, metalness: 0.78, envMapIntensity: 1.3 });
      const bronzeGold = new THREE.MeshStandardMaterial({ color: 0x8b7346, roughness: 0.36, metalness: 0.72, envMapIntensity: 1.2 });
      addBox(mon, bronzeGold, 0, 1.54, 0.61, 0.74, 0.82, 0.04, false);
      // Sculpted bronze plinth & standing Romantic poet figure (draped coat, shoulders, head, raised gesturing arm)
      const figPts = [
        new THREE.Vector2(0.42, 0.0), new THREE.Vector2(0.36, 0.12),
        new THREE.Vector2(0.30, 0.55), new THREE.Vector2(0.24, 0.95),
        new THREE.Vector2(0.32, 1.34), new THREE.Vector2(0.28, 1.50),
        new THREE.Vector2(0.11, 1.56), new THREE.Vector2(0.14, 1.66),
        new THREE.Vector2(0.15, 1.80), new THREE.Vector2(0.08, 1.92),
        new THREE.Vector2(0.0, 1.95),
      ];
      const figure = new THREE.Mesh(new THREE.LatheGeometry(figPts, 16), bronzeMat);
      figure.position.y = 2.62;
      figure.castShadow = true;
      mon.add(figure);
      // Sculpted cloak cape & expressive gesturing right arm
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.68, 10), bronzeMat);
      arm.position.set(0.24, 3.88, 0.14);
      arm.rotation.z = -0.68;
      arm.rotation.x = 0.42;
      arm.castShadow = true;
      mon.add(arm);
      const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), bronzeGold);
      scroll.position.set(-0.22, 3.72, 0.18);
      scroll.rotation.z = 0.55;
      mon.add(scroll);
      root.add(mon);
      colliders.push({ type: 'circle', x: px, z: pz, r: 1.35 });
    }

    // Cast-iron benches & historic globe lamps neatly aligned along Hlavné námestie walkways
    const benchSpots = [
      [-318, -74, -0.65], [-312, -70, -0.65], [-294, -76, 0.90],
      [-335, -72, 0.85], [-365, -99, 0.85], [-318, -124, -0.65],
    ];
    for (const [bx, bz, rot] of benchSpots) {
      const by = dem.heightAt(bx, bz) + 0.14;
      const b = new THREE.Group();
      b.position.set(bx, by, bz);
      b.rotation.y = rot;
      addBox(b, mats.benchWood, 0, 0.45, 0, 1.9, 0.08, 0.52);
      addBox(b, mats.benchWood, 0, 0.78, -0.22, 1.9, 0.36, 0.07);
      addBox(b, mats.streetPole, -0.78, 0.25, 0, 0.08, 0.5, 0.48);
      addBox(b, mats.streetPole,  0.78, 0.25, 0, 0.08, 0.5, 0.48);
      root.add(b);
    }

    const lampSpots = [
      [-364, -84], [-324, -64], [-306, -50], [-288, -68],
      [-286, -92], [-306, -118], [-334, -128], [-360, -104],
      [-312, -88], [-332, -84],
    ];
    for (const [lx, lz] of lampSpots) {
      const ly = dem.heightAt(lx, lz) + 0.14;
      const lg = new THREE.Group();
      lg.position.set(lx, ly, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 4.3, 10), mats.streetPole);
      pole.position.y = 2.15;
      pole.castShadow = true;
      lg.add(pole);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.streetLampBulb);
      globe.position.y = 4.45;
      lg.add(globe);
      root.add(lg);
      lampLights.push(globe);
    }
  }

  {
    const tea = createTeatrium(dem,mats,teatriumHeight);
    root.add(tea);
    colliders.push({ type:'obox', cx:tea.position.x, cz:tea.position.z, hw:6.26, hd:10.91, rotY:tea.rotation.y });
  }

  // =========================================================================
  // 4H. KRAJSKÁ HVEZDÁREŇ A PLANETÁRIUM M. HELLA (#1662) & AUTOBUSOVÁ STANICA 3D SAD BUSES
  // =========================================================================
  {
    // 1) Astronomical Observatory Dome perched cleanly on #1662 (-1261.3, 945.8)
    const ox = -1261.3;
    const oz = 945.8;
    const oy = dem.heightAt(ox, oz);
    const obsGrp = new THREE.Group();
    obsGrp.position.set(ox, oy, oz);
    const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.85, 2.2, 24), mats.churchWhite);
    domeDrum.position.set(0, 7.2, 0);
    domeDrum.castShadow = true;
    domeDrum.receiveShadow = true;
    obsGrp.add(domeDrum);
    const domeCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.28, metalness: 0.35 });
    const domeCap = new THREE.Mesh(new THREE.SphereGeometry(3.65, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), domeCapMat);
    domeCap.position.set(0, 8.2, 0);
    domeCap.castShadow = true;
    obsGrp.add(domeCap);
    // Telescope shutter arc slit across dome crown
    const shutter = new THREE.Mesh(
      new THREE.TorusGeometry(3.68, 0.22, 8, 24, Math.PI * 0.56),
      mats.anthraciteMetal
    );
    shutter.position.set(0, 8.2, 0);
    shutter.rotation.z = Math.PI * 0.22;
    obsGrp.add(shutter);
    root.add(obsGrp);
  }
  {
    // 2) Autobusová stanica Rimavská Sobota: 2 raised pedestrian platform islands (#3114 & #3115) + 3 Slovak SAD buses
    const busWhite = new THREE.MeshStandardMaterial({ color: 0xf5f7fa, roughness: 0.36, metalness: 0.14 });
    const sadBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.16 });
    const amberStrip = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, emissive: 0x92400e, emissiveIntensity: 0.35 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.85 });
    const platRot = -0.607;

    for (const [px, pz, pw, pd] of [
      [513.0, -123.1, 58.0, 5.2],
      [495.1, -105.2, 58.0, 5.2],
    ]) {
      const py = dem.heightAt(px, pz) + 0.13;
      const pGrp = new THREE.Group();
      pGrp.position.set(px, py, pz);
      pGrp.rotation.y = platRot;
      addBox(pGrp, mats.sidewalk, 0, 0.13, 0, pw, 0.26, pd);
      addBox(pGrp, mats.stonePlinth, 0, 0.04, 0, pw + 0.25, 0.12, pd + 0.25, false);
      root.add(pGrp);
    }

    const addSADBus = (bx, bz, rotY, accentMat = sadBlue) => {
      const by = dem.heightAt(bx, bz) + 0.14;
      const bus = new THREE.Group();
      bus.position.set(bx, by, bz);
      bus.rotation.y = rotY;
      // Length 11.2m along X, width 2.55m along Z, height 3.2m
      addBox(bus, busWhite, 0, 1.82, 0, 11.1, 2.55, 2.52);
      addBox(bus, accentMat, 0, 0.92, 0, 11.14, 0.72, 2.55, false);
      // Panoramic tinted glass side windows & windshield
      addBox(bus, mats.glassCurtain, -0.1, 2.15, 0, 10.6, 1.15, 2.56, false);
      addBox(bus, mats.glassCurtain, 5.56, 2.02, 0, 0.08, 1.38, 2.34, false);
      // Roof A/C pod & LED destination strip
      addBox(bus, mats.pavilionRoof, -0.6, 3.20, 0, 3.4, 0.24, 1.75, false);
      addBox(bus, amberStrip, 5.58, 2.86, 0, 0.08, 0.22, 1.65, false);
      // Headlights + taillights
      for (const side of [-0.92, 0.92]) {
        addBox(bus, mats.churchWhite, 5.58, 0.78, side, 0.08, 0.24, 0.36, false);
        addBox(bus, mats.roofChurchTerra, -5.58, 0.85, side, 0.08, 0.28, 0.32, false);
      }
      // 4 wheels
      for (const wx of [-3.4, 3.4]) {
        for (const wz of [-1.22, 1.22]) {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.30, 14), tireMat);
          wh.rotation.x = Math.PI * 0.5;
          wh.position.set(wx, 0.48, wz);
          wh.castShadow = true;
          bus.add(wh);
        }
      }
      root.add(bus);
      colliders.push({ type: 'obox', cx: bx, cz: bz, hw: 5.6, hd: 1.35, rotY });
    };
    addSADBus(502.0, -124.9, platRot, sadBlue);
    addSADBus(518.5, -113.5, platRot, sadBlue);
    addSADBus(502.5, -97.5, platRot, mats.roofChurchTerra);
  }

  scene.add(root);

  function setScanMode(_on) {
    // Landmarks stay solid & watertight in Hollywood Film Mode; raw point cloud is an optional overlay!
  }

  function update(elapsed) {
    for (const j of animatedFountainJets) {
      const s = 0.88 + 0.18 * Math.sin(elapsed * 5.2 + j.phase);
      j.mesh.scale.set(1, s, 1);
    }
  }

  return { root, colliders, update, lampLights, setScanMode };
}
