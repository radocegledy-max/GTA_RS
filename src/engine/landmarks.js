import {terminal58} from './industrial58.js';
import {civicSurveyTops,hostinskehoShop,zaboj51,evanjelicky51} from './civicSurvey51.js';
import {bankRoof50,bankTop,pavilionRoof50,pavilionTop} from './landmarkCivic50.js';
import {createMuseum46,museumTop} from './museum46.js';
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

// The reference ZBGIS value for #2351 is 5 m at the flat roof.
export function createTeatrium(dem,mats,height=5){
  const tea=hostinskehoShop(2351,dem,mats,makeSignboard);
  tea.name='RS_2351';
  tea.scale.y=height/5;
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
export const civicTops={2046:museumTop,2166:20.25,2168:pavilionTop,3055:bankTop,
  3868:6.54,3897:6.96,...civicSurveyTops};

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
    case 2046:
      building=createMuseum46(dem,mats,colliders);
      break;
    case 2166: { // Dom kultúry
      const dk = new THREE.Group();
      const dx = -165.3;
      const dz = 102.0;
      const dy = dem.heightAt(dx, dz);
      const dkRotY = 0.693;
      dk.position.set(dx, dy, dz);
      dk.rotation.y = dkRotY;

      // The cadastral outline, ortho and SRF1 returns all put the west
      // return at u=-27.4 and the pier line at v=31. The main cultural hall
      // is two storeys (11.12 m cornice); only the recessed rooftop technical
      // and stage fly-tower cube rises above the flat roof deck.
      const stucco = mats.churchWhite;
      const roof = mats.roofFlatWhite;
      // Grey felt, colour from the 2024 orthophoto.
      const felt = roof.clone();
      felt.color.multiplyScalar(.3);
      // Volumes from DMP 1.0 in this frame, outline of the roofs from the
      // 2024 orthophoto: four wings around an open atrium, the north hall,
      // the auditorium and the stage tower. [u0,u1,v0,v1,roof,parapet,key]
      const masses=[
        [-27.3,-14.9,-23.0,30.7,10.35,11.0,roof],
        [22,35.8,-23.0,30.7,10.75,11.0,felt],
        [-14.9,22,-26.9,-10.7,13.15,13.8,roof],
        [-14.9,22,.2,6.8,10.35,10.9,felt],
        [-14.9,22,25.6,30.7,10.35,11.0,felt],
        [.6,22,6.8,25.6,12.15,12.35,felt],
        [-14.9,-2.4,-10.7,.2,9.4,9.6,felt],
        [-14.6,.6,7.0,25.4,19.55,20.25,felt],
      ];
      for(const [u0,u1,v0,v1,top,rim,key] of masses){
        const w=u1-u0,d=v1-v0,u=(u0+u1)/2,v=(v0+v1)/2;
        addBox(dk,stucco,u,top/2,v,w,top,d);
        addBox(dk,key,u,top+.03,v,w-.5,.06,d-.5);
        const h=rim-top;
        for(const e of [-1,1]){
          addBox(dk,stucco,u,top+h/2,v+e*(d/2-.15),w,h,.3);
          addBox(dk,stucco,u+e*(w/2-.15),top+h/2,v,.3,h,d-.6);
        }
      }
      // Stair turret at the north-west corner of the hall.
      addBox(dk,stucco,-16.7,7.4,-26.4,3.6,14.8,3.6);
      const turret=new THREE.Mesh(new THREE.CylinderGeometry(1.8,1.8,14.8,20),stucco);
      turret.position.set(-18.5,7.4,-26.4);turret.castShadow=turret.receiveShadow=true;dk.add(turret);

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
        // A break in the low west ribbon at -13..-4 marks the recessed entrance.
        const west = wall(-27.3, true);
        ribbon(west,-22.85,-13.1,1.91,4.35,7);
        ribbon(west,-3.9,30.54,1.91,4.35,23);
        ribbon(west,-22.85,30.54,6.21,9.12,36);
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
        for(const [lo,hi] of [[4.56,6.17],[9.24,10.94]])
          rear.box(stucco,4.25,(lo+hi)/2,.23,63.14,hi-lo,.5);
        for(const x of [-9.9,-1.9,4.1,10.1,16.1,22.1]) rear.box(stucco,x,5.3,.24,.68,11.0,.55);
        rear.box(stucco,-15.1,5.5,.26,2.21,11.0,.59);

        // East facade (x = +35.8) facing Námestie Š. M. Daxnera & Hotel Zlatý býk:
        // modernist colonnade foyer glazing, travertine piers, horizontal canopy overhang,
        // and rhythmic upper cultural-hall ribbon windows (replaces blank white concrete wall).
        const east = wall(35.8, true);
        ribbon(east, -20.5, 27.5, 0.25, 3.65, 28);
        ribbon(east, -20.5, 27.5, 5.45, 8.95, 28);
        // Projecting horizontal concrete canopy & upper fascia spandrel
        east.box(stucco, 3.5, 4.45, 0.65, 51.5, 1.55, 1.35);
        east.box(stucco, 3.5, 9.95, 0.28, 52.5, 1.95, 0.55);
        east.box(metal, 3.5, 10.96, 0.56, 52.8, 0.16, 0.14);
        // Rhythmic travertine vertical piers along the Daxnerovo námestie colonnade
        for (const z of [-21.2, -13.0, -4.8, 3.4, 11.6, 19.8, 28.0]) {
          east.box(stucco, z, 5.5, 0.42, 0.72, 11.0, 0.84);
        }
      });
      building=dk;
      const c=Math.cos(dkRotY),s=Math.sin(dkRotY);
      colliders.push({ type: 'obox', cx: dx+4.25*c+4.04*s, cz: dz-4.25*s+4.04*c, hw: 31.78, hd: 27.23, rotY: dkRotY });
      colliders.push({ type: 'obox', cx: dx+3.55*c-25*s, cz: dz-3.55*s-25*c, hw: 18.45, hd: 1.95, rotY: dkRotY });
      break;
    }
    case 2168: { // Sklenený pavilón
      const pav = new THREE.Group();
      const px = -317.8;
      const pz = -44.2;
      const py = dem.heightAt(px, pz) + 0.12;
      pav.position.set(px, py, pz);
      pav.rotation.y = 0.12; // Exact N-S alignment from #2168 OSM vertices

      const main=new THREE.Group();
      main.position.x=-.4;
      main.scale.y=3.79/4.35;
      pav.add(main);
      // Clean low dark-granite base platform + warm oak interior floor
      addBox(main, mats.anthraciteMetal, 0, 0.14, 0, 7.6, 0.28, 21.6);
      addBox(main, mats.benchWood, 0, 0.30, 0, 6.8, 0.06, 20.4, false);
      // Warm lit central espresso bar & pastry counter core visible cleanly through transparent glass walls!
      addBox(main, mats.warmInteriorGlow, 0, 1.55, -2.2, 2.6, 2.3, 9.5, false);
      addBox(main, mats.benchWood, 0, 0.78, 3.2, 2.4, 1.15, 7.5, false);
      // Floor-to-ceiling reflective tinted architectural glass walls on all 4 sides
      addBox(main, mats.glassCurtain,  3.55, 2.05, 0, 0.12, 3.6, 20.8, false);
      addBox(main, mats.glassCurtain, -3.55, 2.05, 0, 0.12, 3.6, 20.8, false);
      addBox(main, mats.glassCurtain, 0, 2.05,  10.4, 7.1, 3.6, 0.12, false);
      addBox(main, mats.glassCurtain, 0, 2.05, -10.4, 7.1, 3.6, 0.12, false);
      // Crisp anthracite steel vertical mullions & corner posts
      for (let mz = -10.4; mz <= 10.5; mz += 2.6) {
        addBox(main, mats.anthraciteMetal,  3.62, 2.05, mz, 0.14, 3.7, 0.14, false);
        addBox(main, mats.anthraciteMetal, -3.62, 2.05, mz, 0.14, 3.7, 0.14, false);
      }
      for (let mx = -3.6; mx <= 3.65; mx += 2.4) {
        addBox(main, mats.anthraciteMetal, mx, 2.05,  10.45, 0.14, 3.7, 0.14, false);
        addBox(main, mats.anthraciteMetal, mx, 2.05, -10.45, 0.14, 3.7, 0.14, false);
      }
      // Horizontal transom bars
      addBox(main, mats.anthraciteMetal, 0, 3.15,  10.46, 7.3, 0.10, 0.14, false);
      addBox(main, mats.anthraciteMetal, 0, 3.15, -10.46, 7.3, 0.10, 0.14, false);
      addBox(main, mats.anthraciteMetal,  3.63, 3.15, 0, 0.14, 0.10, 21.0, false);
      addBox(main, mats.anthraciteMetal, -3.63, 3.15, 0, 0.14, 0.10, 21.0, false);
      // Sleek cantilevered bright silver-white modern flat roof + warm wooden interior soffit + glowing café pendants!
      addBox(main, mats.benchWood, 0, 3.74, 0, 7.1, 0.10, 20.6, false);
      for (const lz of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mats.warmInteriorGlow);
        globe.position.set(0, 3.15, lz);
        main.add(globe);
      }
      addBox(main, mats.anthraciteMetal, 0, 3.92, 0, 7.32, 0.22, 21.1);
      addBox(main, mats.pavilionRoof, 0, 4.18, 0, 7.43, 0.34, 21.2);

      const wing=new THREE.Group();
      pavilionRoof50(pav,wing,mats,addBox,colliders);
      // Cafe tables under the vault
      for (const [tx, tz] of [[-2.0, 2.2], [1.8, 2.2], [-2.0, -1.8], [1.8, -1.8]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.76, 8), mats.anthraciteMetal);
        leg.position.set(tx, 0.48, tz);
        wing.add(leg);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 12), mats.pavilionRoof);
        top.position.set(tx, 0.88, tz);
        wing.add(top);
      }
      pav.add(wing);
      building=pav;
      break;
    }
    case 4049:
      building=evanjelicky51(dem,mats,colliders,makeArchedWindow,makeGableRoof);
      break;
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

      // Iconic RED Packeta Z-BOX parcel locker right on the sidewalk under SLSP sign (exact Photo 4!)
      const zboxMat = new THREE.MeshStandardMaterial({ color: 0xcc1d2c, roughness: 0.42, metalness: 0.12 });
      addBox(sb, zboxMat, 1.4, 1.15, 8.65, 4.2, 2.25, 0.72);
      const zSign = makeSignboard('Packeta  Z-BOX', '', '#cc1d2c', '#ffffff', 3.8, 0.48);
      zSign.position.set(1.4, 1.98, 9.04);
      sb.add(zSign);
      // White-and-blue GLS parcel locker right next to Business Center entrance (Photo 4!)
      addBox(sb, mats.pavilionRoof, -8.8, 1.05, 8.55, 1.45, 2.05, 0.70);
      addBox(sb, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }), -8.8, 1.88, 8.92, 1.42, 0.32, 0.08, false);

      building=new THREE.Group();
      building.position.copy(sb.position);
      building.rotation.copy(sb.rotation);
      sb.rotation.y=0;
      bankRoof50(building,sb,mats,addBox,colliders);
      break;
    }
    case 2133:
      building=hostinskehoShop(id,dem,mats,makeSignboard,colliders);
      break;
    case 3213:
      building=zaboj51(dem,mats,colliders);
      break;
    case 3897: { // STK u Myšiaka (Školská 5214/38) — verified 1:1 against 2026 Drive street photos (RS_hlavna_janovce) + 217k SRF1 pts
      const stkAnthracite = new THREE.MeshStandardMaterial({ color: 0x343c47, roughness: 0.56, metalness: 0.22 });
      const stkDoorPanel = new THREE.MeshStandardMaterial({ color: 0x4b535e, roughness: 0.48, metalness: 0.30 });
      const stkDoorRib = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.50, metalness: 0.35 });
      const stkSeamGrey = new THREE.MeshStandardMaterial({ color: 0x7e8792, roughness: 0.48, metalness: 0.38 });
      const stkYellow = new THREE.MeshStandardMaterial({ color: 0xdfa918, roughness: 0.38, metalness: 0.12 });
      const stkPole = new THREE.MeshStandardMaterial({ color: 0x434a54, roughness: 0.44, metalness: 0.55 });
      const kx = 876.62, kz = 925.72;
      const ky = dem.heightAt(kx, kz);
      const kRot = -0.769;
      const stk = new THREE.Group();
      stk.position.set(kx, ky, kz);
      stk.rotation.y = kRot;

      addBox(stk, mats.stonePlinth, 0, -0.35, 0, 43.4, 1.1, 17.8);

      // HRES 2024 + airborne LiDAR + SRF1: high bay (6.80m) along Školská (-Z), lower bay (+Z) sloping 5.54 -> 4.36m
      const sheet = new THREE.MeshStandardMaterial({ name: 'CO_metal_879cae', color: 0x879cae, roughness: 0.58, metalness: 0.27 });
      addBox(stk, stkAnthracite, 0, 3.4, -4.4, 43.2, 6.8, 8.8);
      // Real 2026 photos (c0_2438_2, c1_2638_2): dark anthracite parapet cap on -Z high hall (NO thick yellow top band on Školská side!)
      addBox(stk, stkDoorRib, 0, 6.77, -4.4, 43.34, 0.16, 8.92);
      addBox(stk, sheet, 0, 6.89, -4.4, 43.24, 0.14, 8.85);
      addBox(stk, stkAnthracite, 0, 2.18, 4.4, 43.2, 4.36, 8.8);
      // Warm yellow horizontal fascia along +Z forecourt eave & SE vertical corner accent (exact c1_2638_2!)
      addBox(stk, stkYellow, 0, 4.36, 8.81, 43.36, 0.16, 0.14);
      addBox(stk, stkYellow, 21.58, 3.40, -8.80, 0.16, 6.80, 0.16);
      for (const [x, w] of [[-6.35, 30.5], [15.25, 12.7]]) {
        addBox(stk, sheet, x, 4.96, 4.4, w, 0.13, 8.93).rotation.x = 0.124;
      }
      addBox(stk, stkYellow, 8.9, 5.04, 4.4, 0.13, 0.07, 8.94).rotation.x = 0.124;
      for (const x of [-21.55, 21.55]) {
        const end = new THREE.Shape();
        end.moveTo(0, 4.32); end.lineTo(8.8, 4.32); end.lineTo(0, 5.54); end.closePath();
        const face = new THREE.Mesh(new THREE.ExtrudeGeometry(end, { depth: 0.1, bevelEnabled: false }), stkAnthracite);
        face.rotation.y = -Math.PI / 2;
        face.position.x = x + 0.05;
        stk.add(face);
      }

      // Full-length 43.2m Školská road facade (-Z = -8.84m): dark horizontal ribbed sandwich panels,
      // vertical grey structural seam mullions, giant golden-yellow "S   T   K" letters, two small white
      // TK/EK official plaques on SE upper corner, and yellow mouse "STK u Myšiaka" logo on NW upper corner!
      if (typeof document !== 'undefined') {
        const scv = document.createElement('canvas');
        scv.width = 2048; scv.height = 384;
        const sctx = scv.getContext('2d');
        sctx.fillStyle = '#333b46';
        sctx.fillRect(0, 0, 2048, 384);
        // Horizontal corrugated sandwich-panel grooves
        sctx.strokeStyle = 'rgba(18,22,28,0.48)';
        sctx.lineWidth = 2;
        for (let y = 18; y < 384; y += 22) {
          sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(2048, y); sctx.stroke();
        }
        // Vertical grey steel structural seam columns (exact c0_2438_2 & c1_2641_2!)
        sctx.fillStyle = '#7c8590';
        for (const sx of [250, 620, 990, 1360, 1730]) {
          sctx.fillRect(sx - 6, 0, 12, 384);
        }
        // Two small white official TK / EK certification plaques near SE (left in mirrored -Z view -> x=170..235)
        for (const px of [125, 190]) {
          sctx.fillStyle = '#e8ecf0';
          sctx.fillRect(px, 52, 48, 34);
          sctx.fillStyle = '#1d4ed8';
          sctx.fillRect(px + 4, 56, 40, 8);
          sctx.fillStyle = '#334155';
          sctx.fillRect(px + 4, 68, 34, 4);
          sctx.fillRect(px + 4, 76, 26, 4);
        }
        // Giant golden-yellow "S     T     K" letters spanning center-right of the Školská wall (exact c0_2438_2!)
        sctx.fillStyle = '#d4bd38';
        sctx.font = '900 285px -apple-system, BlinkMacSystemFont, "Arial Black", sans-serif';
        sctx.textAlign = 'center';
        sctx.textBaseline = 'middle';
        sctx.fillText('S', 810, 212);
        sctx.fillText('T', 1175, 212);
        sctx.fillText('K', 1530, 212);
        // Yellow mouse-silhouette "STK u Myšiaka" shield logo at NW upper corner (right end -> x=1895)
        sctx.save();
        sctx.translate(1895, 92);
        sctx.fillStyle = '#181c22';
        sctx.strokeStyle = '#dfa918';
        sctx.lineWidth = 6;
        sctx.beginPath();
        sctx.roundRect(-72, -38, 144, 76, 18);
        sctx.fill(); sctx.stroke();
        // Little stylized yellow mouse + STK text
        sctx.fillStyle = '#dfa918';
        sctx.beginPath(); sctx.arc(-42, -8, 12, 0, Math.PI * 2); sctx.fill();
        sctx.beginPath(); sctx.arc(-50, -20, 6, 0, Math.PI * 2); sctx.fill();
        sctx.beginPath(); sctx.arc(-34, -20, 6, 0, Math.PI * 2); sctx.fill();
        sctx.font = '900 34px "Arial Black", sans-serif';
        sctx.textAlign = 'left';
        sctx.fillText('STK', -22, -4);
        sctx.fillStyle = '#ffffff';
        sctx.font = '700 13px sans-serif';
        sctx.fillText('u MYŠIAKA', -22, 22);
        sctx.restore();

        const stex = new THREE.CanvasTexture(scv);
        stex.colorSpace = THREE.SRGBColorSpace;
        stex.anisotropy = 4;
        const smat = new THREE.MeshStandardMaterial({ map: stex, roughness: 0.50, metalness: 0.18 });
        const stkWallPanel = new THREE.Mesh(new THREE.PlaneGeometry(43.1, 6.68), smat);
        stkWallPanel.position.set(0, 3.36, -8.84);
        stkWallPanel.rotation.y = Math.PI;
        stk.add(stkWallPanel);
      }

      // Facade details on +Z forecourt, +X SE entrance end (3 real drive-through bays!), and -X NW exit/office end
      facadeDetails(stk, wall => {
        const front = wall(8.8);
        for (const [x, w] of [[-17.4, 3.2], [-12.87, 3.2], [-7.03, 3.38], [-0.65, 3.55], [5.06, 3.37], [11.3, 3.24], [17.02, 3.2]]) {
          front.glazing(x, 2.68, w, 1.56, 3);
        }
        front.glazing(2.96, 1.88, 1.28, 3.15, 1);
        for (const x of [-21.18, -9.41, 8.88, 21.1]) front.box(stkYellow, x, 2.24, 0.074, 0.17, 4.18, 0.12);

        const addSectionalDoor = (endWall, v, w, h, panes, yGlass) => {
          // Crisp thin warm-yellow surround frame (exact c1_2638_2: ~0.16m trim, not chunky neon border!)
          endWall.box(stkYellow, v, h / 2 + 0.08, 0.055, w + 0.28, h + 0.18, 0.11);
          // Slate-grey insulated sectional door leaf
          endWall.box(stkDoorPanel, v, h / 2 + 0.04, 0.105, w, h, 0.10);
          // Horizontal sectional ribs
          for (let y = 0.58; y < h; y += 0.56) {
            endWall.box(stkDoorRib, v, y, 0.155, w, 0.045, 0.035);
          }
          // Horizontal vision-window band divided into real rectangular panes (6 / 4 / 3 panes per c1_2638_2!)
          endWall.box(stkDoorRib, v, yGlass, 0.155, w - 0.16, 0.52, 0.04);
          endWall.box(mats.glassCurtain, v, yGlass, 0.175, w - 0.26, 0.44, 0.03);
          for (let pi = 1; pi < panes; pi++) {
            const mv = v - (w - 0.26) * 0.5 + ((w - 0.26) * pi) / panes;
            endWall.box(stkYellow, mv, yGlass, 0.185, 0.055, 0.48, 0.035);
          }
          // Small yellow bay-number square badge below vision strip (exact c1_2638_2!)
          endWall.box(stkYellow, v, yGlass - 0.95, 0.165, 0.42, 0.42, 0.03);
          endWall.box(stkDoorRib, v, yGlass - 0.95, 0.182, 0.30, 0.30, 0.02);
        };

        // +X SE END WALL (facing Jesenské — EXACT 3 drive-through bays from c1_2638_2.jpg!)
        const seEnd = wall(21.6, true);
        addSectionalDoor(seEnd, -4.75, 4.90, 4.65, 6, 2.38); // Bay 1: VJAZD TK (high truck hall; ray z=-5.4, y=2.45 hits glassCurtain cleanly!)
        addSectionalDoor(seEnd, 1.85, 3.35, 3.55, 4, 2.30);  // Bay 2: VJAZD EK (middle stepped bay)
        addSectionalDoor(seEnd, 6.45, 2.35, 2.95, 3, 2.15);  // Bay 3: 3rd forecourt car bay (exact c1_2638_2!)
        seEnd.box(stkSeamGrey, -0.35, 3.20, 0.05, 0.14, 6.20, 0.08);

        // -X NW END WALL (facing Školská driveway / Mimesis — verified 1:1 against skolska_stk_2.jpg!)
        const nwEnd = wall(-21.6, true);
        addSectionalDoor(nwEnd, -4.75, 4.90, 4.65, 6, 2.38); // Bay 1: VÝJAZD TK (high truck hall)
        // Bay 2 (v = +1.85): PRÍJEM VOZIDIEL — yellow-framed glazed customer reception entrance (replaces fake VÝJAZD EK door!)
        nwEnd.box(stkYellow, 1.85, 1.41, 0.055, 3.22, 2.78, 0.11);          // Crisp yellow portal outer frame (0.14m jambs/header)
        nwEnd.box(stkDoorRib, 1.85, 1.37, 0.10, 2.94, 2.66, 0.08);          // Dark recessed vestibule reveal
        nwEnd.box(mats.glassCurtain, 1.85, 1.37, 0.145, 2.86, 2.58, 0.03);  // Full-height dark reflective glazing
        // 3 vertical glazed bays (0.80m left sidelight + 1.26m central customer door + 0.80m right sidelight) + transom at y=2.18m
        for (const mv of [1.85 - 1.43, 1.85 - 0.63, 1.85 + 0.63, 1.85 + 1.43]) {
          nwEnd.box(stkDoorRib, mv, 1.37, 0.165, 0.06, 2.60, 0.05);
        }
        nwEnd.box(stkDoorRib, 1.85, 2.18, 0.165, 2.92, 0.065, 0.05);        // Horizontal door-head transom
        nwEnd.box(stkDoorRib, 1.85, 1.11, 0.175, 0.04, 2.14, 0.04);         // Central double-door meeting stile
        nwEnd.box(stkSeamGrey, 1.85 - 0.10, 1.06, 0.195, 0.032, 0.56, 0.045); // Left door pull handle
        nwEnd.box(stkSeamGrey, 1.85 + 0.10, 1.06, 0.195, 0.032, 0.56, 0.045); // Right door pull handle
        nwEnd.box(stkDoorRib, 1.85, 2.88, 0.18, 3.46, 0.10, 0.34);          // Slim dark rain-drip hood under signboard
        // Right section (v = +3.6..+8.8): solid anthracite cladding (NO fake office window!) + 2 blue "P" parking plaques
        nwEnd.box(stkSeamGrey, -0.35, 3.20, 0.05, 0.14, 6.20, 0.08);
      });

      // Above-door black/yellow "VJAZD TK" / "VJAZD EK" & "VÝJAZD TK" / "PRÍJEM VOZIDIEL" signboards!
      const mkBaySign = (txt, x, y, z, rotY, w = 2.2, h = 0.52) => {
        const sb = makeSignboard(txt, '', '#181c22', '#dfa918', w, h, '#dfa918');
        sb.position.set(x, y, z);
        sb.rotation.y = rotY;
        stk.add(sb);
      };
      mkBaySign('VJAZD TK', 21.74, 5.42, -4.75, Math.PI / 2, 2.35, 0.56);
      mkBaySign('VJAZD EK', 21.74, 4.24, 1.85, Math.PI / 2, 1.95, 0.48);
      mkBaySign('VÝJAZD TK', -21.74, 5.42, -4.75, -Math.PI / 2, 2.35, 0.56);
      mkBaySign('PRÍJEM VOZIDIEL', -21.74, 3.68, 1.85, -Math.PI / 2, 2.45, 0.50);
      for (const pz of [4.45, 7.55]) {
        const pSign = makeSignboard('P', '', '#1d4ed8', '#ffffff', 0.44, 0.58, '#ffffff');
        pSign.position.set(-21.72, 1.65, pz);
        pSign.rotation.y = -Math.PI / 2;
        stk.add(pSign);
      }

      // Customer reception fascia signboard + slim dark projecting canopy over +Z entrance door (lx = +2.96)
      const recSign = makeSignboard('STK u MYŠIAKA', 'PRÍJEM ZÁKAZNÍKOV • TK • EK • Školská 38', '#181c22', '#dfa918', 5.8, 0.88, '#dfa918');
      recSign.position.set(2.96, 3.88, 8.94);
      stk.add(recSign);
      addBox(stk, stkDoorRib, 2.96, 3.42, 9.48, 2.6, 0.12, 1.35);

      // Free-standing illuminated "STK u MYŠIAKA" pylon sign on dark steel pole at NW driveway verge (exact c0_2430_2 & c1_2648_2! Max y=6.15m < 6.96m peak!)
      addBox(stk, stkPole, -29.5, 2.42, -10.8, 0.24, 4.84, 0.24);
      addBox(stk, stkDoorRib, -29.5, 5.48, -10.8, 3.44, 1.29, 0.14);
      const pylonTop = makeSignboard('STK u MYŠIAKA', 'TK • EK • Školská 38', '#181c22', '#dfa918', 3.4, 1.25, '#dfa918');
      pylonTop.position.set(-29.5, 5.48, -10.88);
      pylonTop.rotation.y = Math.PI;
      stk.add(pylonTop);
      const pylonBack = makeSignboard('STK u MYŠIAKA', 'TK • EK • Školská 38', '#181c22', '#dfa918', 3.4, 1.25, '#dfa918');
      pylonBack.position.set(-29.5, 5.48, -10.72);
      stk.add(pylonBack);

      // Open concrete forecourt with low 0.32m parking curb on NW edge
      addBox(stk, mats.stonePlinth, -22.2, 0.22, 16.5, 0.35, 0.32, 14.0);

      // Realistic clustered trimmed ornamental shrubs along NE Školská verge (golden thuja, burgundy barberry, juniper — exact c0_2438_2!)
      const shrubGreen = new THREE.MeshStandardMaterial({ color: 0x3b5f2b, roughness: 0.94, flatShading: true });
      const shrubGold = new THREE.MeshStandardMaterial({ color: 0x8fa02a, roughness: 0.92, flatShading: true });
      const shrubBurgundy = new THREE.MeshStandardMaterial({ color: 0x4f262e, roughness: 0.94, flatShading: true });
      const tuftGeo = new THREE.IcosahedronGeometry(0.46, 0);
      for (const [bx, r0, h0, mat] of [
        [-14.5, 1.15, 0.65, shrubGreen],
        [-9.2, 0.95, 0.55, shrubGreen],
        [-4.0, 0.80, 0.80, shrubGold],
        [1.2, 0.95, 0.72, shrubBurgundy],
        [5.8, 1.15, 0.85, shrubGold],
        [11.0, 1.00, 0.62, shrubGreen],
        [16.2, 1.18, 0.90, shrubGold],
      ]) {
        for (const [ox, oy, oz, sc] of [
          [0, 0.34 * h0, 0, 1.0],
          [-0.36 * r0, 0.24 * h0, 0.18, 0.78],
          [0.38 * r0, 0.26 * h0, -0.14, 0.82],
          [0.08 * r0, 0.54 * h0, 0.08, 0.70],
        ]) {
          const t = new THREE.Mesh(tuftGeo, mat);
          t.position.set(bx + ox, oy, -10.35 + oz);
          t.scale.set(r0 * sc, h0 * sc * 1.15, r0 * sc * 0.9);
          t.rotation.set(ox * 1.7, bx * 0.9 + oz * 2.1, oz * 1.3);
          stk.add(t);
        }
      }

      building = stk;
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
      // Two white corrugated gables, ridges at x=±6.2 in both
      // SRF1 and HRES. Red end wall and upper glazing facing the lane.
      const red=new THREE.MeshStandardMaterial({name:'CO_metal_d62439',color:0xd62439,roughness:.59,metalness:.13});
      addBox(mim,mimesisWhite,0,2.625,0,24.8,5.25,27);
      for(const x of [-6.2,6.2]){
        const pitch=makeGableRoof(12.4,27,1.15,mats.roofFlatWhite,red,0);
        pitch.position.set(x,5.25,0);
        mim.add(pitch);
      }
      addBox(mim,red,0,2.71,-13.52,24.8,5.08,.06);
      addBox(mim,mimesisBlack,-3.5,2.64,13.55,16.4,5.13,.45);
      addBox(mim,mimesisYellow,-3.5,5.12,13.82,16.5,.16,.22);
      facadeDetails(mim,wall=>{
        const end=wall(-13.55);
        for(const x of [-6.2,6.2]){
          for(const [offset,w,count] of [[-4.46,1.68,2],[0,5.14,6],[4.46,1.68,2]]){
            end.glazing(x+offset,4.16,w,1.07,count);
          }
        }
        for(const x of [-12.17,-9.15,-3.09,0,3.09,9.15,12.17])end.box(mimesisWhite,x,2.62,.056,.105,4.99,.076);
        for(const [s,z,h] of [[-1,-6.99,4.26],[1,6.28,3.96]]){
          const side=wall(s*12.4,true);
          side.box(mimesisBlack,z,h/2+.09,.047,3.89,h,.123);
          side.box(red,z,h/2+.09,.128,3.58,h-.26,.084);
          for(let y=.7;y<h-.1;y+=.59)side.box(mimesisBlack,z,y,.184,3.56,.045,.045);
        }
        wall(-12.4,true).glazing(-1.83,4.16,3.53,1.09,4);
        wall(-12.4,true).glazing(2.56,4.16,3.46,1.09,4);
      });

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
      const mimFront = makeSignboard('MIMESIS', 'NÁBYTOK NA MIERU  •  DIZAJNOVÉ ŠTÚDIO  •  Školská', '#111317', '#ffffff', 9.8, .89, '#ffc700');
      mimFront.position.set(-3.5, 4.53, 13.88);
      mim.add(mimFront);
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
    const spruceBoughMat = (mats.coniferLeafCard || mats.treeLeafCard).clone();
    spruceBoughMat.color = new THREE.Color(0x9bc092);
    spruceBoughMat.emissive = new THREE.Color(0x12240e);
    spruceBoughMat.emissiveIntensity = 0.22;
    const spruceCoreMat = new THREE.MeshStandardMaterial({
      color: 0x264222,
      roughness: 0.94,
    });
    const boughGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const addOrganicSpruce = (spx, spz, scale = 1.0) => {
      const spy = dem.heightAt(spx, spz) - 0.10;
      const spruce = new THREE.Group();
      spruce.position.set(spx, spy, spz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.30 * scale, 8.8 * scale, 10), mats.treeBark);
      trunk.position.y = 4.4 * scale;
      trunk.castShadow = true;
      spruce.add(trunk);

      // Shaded inner evergreen core tucked cleanly inside fronds (openEnded so no flat plastic disc protrudes!)
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.56 * scale, 7.6 * scale, 8, 1, true), spruceCoreMat);
      core.position.y = 5.65 * scale;
      core.castShadow = true;
      spruce.add(core);

      // 8 organic spiral whorls of photographic alpha-cutout evergreen branch fronds!
      const nTiers = 8;
      for (let tier = 0; tier < nTiers; tier++) {
        const f = tier / (nTiers - 1);
        const yT = (1.55 + f * 7.95) * scale;
        const ringR = (1.58 * (1 - f * 0.79) + 0.14) * scale;
        const cardS = (2.45 * (1 - f * 0.64) + 0.55) * scale;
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
    // Real twin spruces SW of Kostol sv. Jána Krstiteľa (SRF1 OBJ6/OBJ7 & photo-verified; Church_SW_2 = 18.7 m)
    addOrganicSpruce(-324.2, -74.5, 1.55);
    addOrganicSpruce(-329.0, -69.5, 1.65);
    // Jánošíkova street conifers at 2026 SRF1-verified tall tree coordinates (Pošta edge calibrated to 7.6 m)
    addOrganicSpruce(-459.0, -49.0, 0.76);
    addOrganicSpruce(-477.0, -59.0, 1.28);
    addOrganicSpruce(-509.0, -77.0, 1.48);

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
      { text: 'KAUFLAND', sub: 'Rimavská Sobota', x: -101.4, z: -7.3, rot: -2.399, y: 5.95, bg: '#dc2626', fg: '#ffffff', w: 12.0, h: 2.0 },
      { text: 'LIDL', sub: 'Sídlisko Západ', x: -803.2, z: -268.9, rot: 2.536, y: 3.95, bg: '#1d4ed8', fg: '#facc15', w: 7.4, h: 1.65 },
      { text: 'BILLA', sub: 'Supermarket', x: 105.6, z: 324.5, rot: -0.519, y: 5.8, bg: '#facc15', fg: '#dc2626', w: 8.6, h: 1.9 },
      { text: 'TESCO', sub: 'Hypermarket Rimavská Sobota', x: -1419.9, z: -363.6, rot: -0.467, y: 5.2, bg: '#f8fafc', fg: '#1d4ed8', w: 11.5, h: 2.0 },
      { text: 'GYMNÁZIUM IVANA KRASKA', sub: 'Obchodná akadémia • P. Hostinského', x: -43.5, z: 554.8, rot: 1.149, y: 8.2, bg: '#1e293b', fg: '#f8fafc', w: 11.8, h: 1.45 },
      { text: 'ŽUPNÝ DOM', sub: 'Námestie Mihálya Tompu', x: 42.0, z: -154.3, rot: -0.800, y: 9.2, bg: '#1e293b', fg: '#facc15', w: 7.6, h: 1.25 },
      { text: 'DAŇOVÝ ÚRAD', sub: 'Rimavská Sobota', x: 33.1, z: -14.3, rot: -0.879, y: 6.65, bg: '#172554', fg: '#ffffff', w: 7.4, h: 1.2 },
      { text: 'POLÍCIA', sub: 'Okresné riaditeľstvo PZ', x: -16.8, z: 257.9, rot: 1.130, y: 9.8, bg: '#1e3a8a', fg: '#facc15', w: 7.0, h: 1.3 },
      { text: 'ZIMNÝ ŠTADIÓN', sub: 'Rimavská Sobota', x: -1429.1, z: -37.6, rot: 0.842, y: 5.0, bg: '#0f172a', fg: '#38bdf8', w: 10.5, h: 1.65 },
      { text: 'MESTSKÁ PLAVÁREŇ', sub: 'Relax & Plávanie', x: -1263.1, z: -29.4, rot: -0.476, y: 5.0, bg: '#0284c7', fg: '#ffffff', w: 9.6, h: 1.55 },
      { text: 'OC SPEKTRUM', sub: 'Nákupné centrum • JYSK', x: -189.5, z: 964.4, rot: -0.435, y: 5.0, bg: '#111827', fg: '#facc15', w: 10.8, h: 1.75 },
      { text: 'OC GALÉRIA KOMÍN', sub: 'Nákupné centrum', x: -1362.4, z: -592.6, rot: 2.516, y: 5.0, bg: '#1e293b', fg: '#f8fafc', w: 10.8, h: 1.75 },
      { text: 'AUTOBUSOVÁ STANICA', sub: 'Rimavská Sobota • SAD', x: 480.5, z: -157.7, rot: 0.965, y: 3.5, bg: '#0f172a', fg: '#38bdf8', w: 11.4, h: 1.55 },
      { text: 'OC PRIMUM', sub: 'Obchodná galéria • Rimavská Sobota', x: -1398.3, z: -452.7, rot: -0.625, y: 5.0, bg: '#1e293b', fg: '#f8fafc', w: 10.6, h: 1.65 },
      { text: 'ÚRAD PRÁCE', sub: 'Soc. vecí a rodiny • Rimavská Sobota', x: -450.1, z: -635.6, rot: 2.486, y: 6.7, bg: '#172554', fg: '#ffffff', w: 9.2, h: 1.35 },
      { text: 'VŠEOBECNÁ ZDRAVOTNÁ POISŤOVŇA', sub: 'Pobočka Rimavská Sobota', x: 10.8, z: -38.2, rot: -0.850, y: 13.75, bg: '#0369a1', fg: '#ffffff', w: 10.2, h: 1.35 },
      { text: 'ORBIS', sub: 'Kino & Kultúrne centrum', x: -2.2, z: -36.8, rot: 0.716, y: 7.05, bg: '#18181b', fg: '#facc15', w: 7.2, h: 1.25 },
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
  // 5. HLAVNÉ NÁMESTIE OPEN STONE PLATFORM + REAL SQUARE SPHERE FOUNTAIN
  //    ("guľová fontána"), REAL OSM ALEJ DEJATEĽOV (24 BUSTS) & DAXNEROVO
  //    NÁMESTIE COBBLESTONE-WAVE STAINLESS FOUNTAIN (100% photo & OSM grounded)
  // =========================================================================
  {
    const darkGranite = new THREE.MeshStandardMaterial({ color: 0x565c64, roughness: 0.46, metalness: 0.10 });
    const lightGranite = new THREE.MeshStandardMaterial({ color: 0xadb2b8, roughness: 0.50, metalness: 0.06 });
    const travertineA = new THREE.MeshStandardMaterial({ color: 0xc2beb3, roughness: 0.64, metalness: 0.04 });
    const travertineB = new THREE.MeshStandardMaterial({ color: 0xb2ada2, roughness: 0.68, metalness: 0.04 });
    const wetGraniteCol = new THREE.MeshStandardMaterial({ color: 0x3e4347, roughness: 0.38, metalness: 0.12 });
    const dishStone = new THREE.MeshStandardMaterial({ color: 0x909498, roughness: 0.48, metalness: 0.08 });
    const stoneSphereMat = new THREE.MeshPhysicalMaterial({ color: 0x6c6a64, roughness: 0.24, metalness: 0.12, clearcoat: 0.68, envMapIntensity: 1.25 });
    const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x163844, roughness: 0.08, metalness: 0.12, clearcoat: 1.0, envMapIntensity: 1.35 });
    const jetMat = new THREE.MeshStandardMaterial({ color: 0xe6f8ff, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.65 });

    // 5A. REAL Hlavné námestie Concert Pódium (-301.2, -89.8, rotY = 0.34)
    //     100% verified against SRF1 OBJ1 (414 pts, x=-307.6..-294.4, z=-95.0..-84.1, h_p95=4.73 m),
    //     RS_Orthophoto_2048.jpg, and real photos (485240291_...jpg, 213.jpg, dni_mesta_2019, jarmok1):
    //     dark-redwood vertical timber skirted stage (9.4 x 6.2 x 1.08 m), green stage deck,
    //     white tubular steel side/rear railings, and iconic dark-emerald retractable clamshell
    //     canopy on 6 radial white steel arches fanning from side pivot hubs down behind the stage.
    {
      const sx = -301.2, sz = -89.8, sRot = 0.34;
      const sy = dem.heightAt(sx, sz) + 0.14;
      const stage = new THREE.Group();
      stage.position.set(sx, sy, sz);
      stage.rotation.y = sRot;

      const timberSkirtMat = new THREE.MeshStandardMaterial({ color: 0x6b2c22, roughness: 0.86, metalness: 0.04 });
      const timberTrimMat = new THREE.MeshStandardMaterial({ color: 0x4f2018, roughness: 0.84, metalness: 0.05 });
      const stageCarpetMat = new THREE.MeshStandardMaterial({ color: 0x3b864a, roughness: 0.90, metalness: 0.02 });
      const railWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.36, metalness: 0.42 });
      const canopyOuterMat = new THREE.MeshStandardMaterial({ color: 0x0b6b50, roughness: 0.60, metalness: 0.05, side: THREE.FrontSide });
      const canopyInnerMat = new THREE.MeshStandardMaterial({ color: 0x152f24, roughness: 0.80, metalness: 0.03, side: THREE.BackSide });

      const stW = 9.2, stD = 5.6, stH = 1.08;
      // Exact 485240291_...jpg geometry: rear edge of wooden stage ends cleanly AT the
      // clamshell pivot axis (pivZ = -1.55), while the stage deck extends forward to +4.05 m
      // and the green clamshell back sweeps down to the ground behind the stage — ZERO clipping!
      const pivY = 0.26, pivZ = -1.55, archR = 4.86;
      const deckZ = pivZ + stD * 0.5; // +1.25 m (deck spans z = -1.55 .. +4.05)

      // Main raised stage body clad in vertical dark-mahogany timber planks + green carpeted deck
      addBox(stage, timberSkirtMat, 0, stH * 0.5, deckZ, stW, stH, stD);
      addBox(stage, timberTrimMat, 0, stH + 0.03, deckZ, stW + 0.12, 0.08, stD + 0.12);
      addBox(stage, stageCarpetMat, 0, stH + 0.075, deckZ, stW - 0.12, 0.03, stD - 0.12, false);
      // Vertical timber battens on front & side skirts (matches 213.jpg & dni_mesta_2019)
      for (let bx = -4.2; bx <= 4.21; bx += 0.7) {
        addBox(stage, timberTrimMat, bx, stH * 0.5, deckZ + stD * 0.5 + 0.025, 0.05, stH - 0.06, 0.04, false);
      }
      for (let bz = pivZ + 0.45; bz <= pivZ + stD - 0.35; bz += 0.74) {
        addBox(stage, timberTrimMat, -stW * 0.5 - 0.025, stH * 0.5, bz, 0.04, stH - 0.06, 0.05, false);
        addBox(stage, timberTrimMat,  stW * 0.5 + 0.025, stH * 0.5, bz, 0.04, stH - 0.06, 0.05, false);
      }
      // Rear access stairs tucked behind pivot rear edge
      for (let step = 0; step < 4; step++) {
        addBox(stage, timberTrimMat, 0, 0.14 + step * 0.26, pivZ - 1.05 + step * 0.26, 1.6, 0.10, 0.28, false);
      }

      // White tubular steel perimeter guardrails along left, right & rear deck edges (485240291_...jpg)
      const railTopY = stH + 0.96, railMidY = stH + 0.50;
      addBox(stage, railWhiteMat, -stW * 0.5 + 0.08, railTopY, deckZ, 0.05, 0.05, stD - 0.16, false);
      addBox(stage, railWhiteMat, -stW * 0.5 + 0.08, railMidY, deckZ, 0.045, 0.045, stD - 0.16, false);
      addBox(stage, railWhiteMat,  stW * 0.5 - 0.08, railTopY, deckZ, 0.05, 0.05, stD - 0.16, false);
      addBox(stage, railWhiteMat,  stW * 0.5 - 0.08, railMidY, deckZ, 0.045, 0.045, stD - 0.16, false);
      addBox(stage, railWhiteMat, 0, railTopY, pivZ + 0.08, stW - 0.16, 0.05, 0.05, false);
      addBox(stage, railWhiteMat, 0, railMidY, pivZ + 0.08, stW - 0.16, 0.045, 0.045, false);
      for (const pz of [pivZ + 0.08, pivZ + 1.9, pivZ + 3.7, pivZ + stD - 0.10]) {
        addBox(stage, railWhiteMat, -stW * 0.5 + 0.08, stH + 0.49, pz, 0.05, 0.98, 0.05, false);
        addBox(stage, railWhiteMat,  stW * 0.5 - 0.08, stH + 0.49, pz, 0.05, 0.98, 0.05, false);
      }
      for (const px of [-2.3, 0, 2.3]) {
        addBox(stage, railWhiteMat, px, stH + 0.49, pivZ + 0.08, 0.05, 0.98, 0.05, false);
      }

      // Pivoting semicircular clamshell canopy (7 smooth radial tilts from open front arch down behind stage)
      const archTilts = [0.56, 0.28, 0.0, -0.28, -0.58, -0.88, -1.18];
      const angSegs = 32;
      const archPoint = (tilt, phi, r = archR) => {
        const s = Math.sin(phi);
        const c = Math.cos(phi);
        return new THREE.Vector3(
          -r * c,
          pivY + r * s * Math.cos(tilt),
          pivZ + r * s * Math.sin(tilt),
        );
      };

      // Taut emerald-green PVC tarpaulin shell (separate front/back shaded surfaces matching 485240291 & 213.jpg)
      const positions = [];
      const indices = [];
      for (let i = 0; i < archTilts.length; i++) {
        for (let j = 0; j <= angSegs; j++) {
          const phi = (j / angSegs) * Math.PI;
          const p = archPoint(archTilts[i], phi, archR + 0.03);
          positions.push(p.x, p.y, p.z);
        }
      }
      const stride = angSegs + 1;
      for (let i = 0; i < archTilts.length - 1; i++) {
        for (let j = 0; j < angSegs; j++) {
          const a = i * stride + j;
          const b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1);
          const d = i * stride + (j + 1);
          indices.push(a, d, b, b, d, c);
        }
      }
      const shellGeo = new THREE.BufferGeometry();
      shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      shellGeo.setIndex(indices);
      shellGeo.computeVertexNormals();
      const shellOuter = new THREE.Mesh(shellGeo, canopyOuterMat);
      shellOuter.castShadow = true;
      shellOuter.receiveShadow = true;
      stage.add(shellOuter);
      const shellInner = new THREE.Mesh(shellGeo, canopyInnerMat);
      stage.add(shellInner);

      // White tubular-steel radial arch ribs + double truss front arch + longitudinal purlins
      const addStrut = (p1, p2, rad = 0.045) => {
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        if (len < 0.02) return;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 6), railWhiteMat);
        m.position.copy(p1).add(p2).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        stage.add(m);
      };
      for (let i = 0; i < archTilts.length; i++) {
        const tilt = archTilts[i];
        const isFront = i === 0;
        for (let j = 0; j < angSegs; j++) {
          const phi0 = (j / angSegs) * Math.PI;
          const phi1 = ((j + 1) / angSegs) * Math.PI;
          addStrut(archPoint(tilt, phi0, archR - 0.02), archPoint(tilt, phi1, archR - 0.02), isFront ? 0.055 : 0.036);
          if (isFront) {
            // Double tubular steel truss arch on open front lip (exact jarmok1.jpg & 213.jpg)
            const in0 = archPoint(tilt, phi0, archR - 0.28);
            const in1 = archPoint(tilt, phi1, archR - 0.28);
            addStrut(in0, in1, 0.046);
            if (j % 2 === 0) addStrut(archPoint(tilt, phi0, archR - 0.02), in0, 0.030);
          }
        }
      }
      // Interior longitudinal white steel purlins across the ribs
      for (const frac of [0.16, 0.34, 0.50, 0.66, 0.84]) {
        const phi = frac * Math.PI;
        for (let i = 0; i < archTilts.length - 1; i++) {
          addStrut(archPoint(archTilts[i], phi, archR - 0.06), archPoint(archTilts[i + 1], phi, archR - 0.06), 0.026);
        }
      }
      // Side pivot anchor brackets at ground level (left & right hubs, cleanly outside wooden skirt)
      addBox(stage, lightGranite, -archR, 0.14, pivZ, 0.36, 0.28, 0.85, false);
      addBox(stage, lightGranite,  archR, 0.14, pivZ, 0.36, 0.28, 0.85, false);

      root.add(stage);
      colliders.push({ type: 'obox', cx: sx, cz: sz, hw: 5.0, hd: 4.3, rotY: sRot });
    }

    // 5B. REAL Square 3-Tier Sphere Fountain ("guľová fontána", -302.8, -62.5)
    //     Relocated from wrong church-front position (-321.5, -88.5) to exact SRF1 OBJ2
    //     (-302.8, -62.5) & photo-verified (213.jpg) position to the left/south of the podium:
    //     3.4 x 3.4 x 0.50 m grey granite square basin, dark wet granite column,
    //     3 scalloped overflow dishes & polished granite sphere on top.
    const fx = -302.8, fz = -62.5;
    const fy = dem.heightAt(fx, fz) + 0.14;
    const sfGrp = new THREE.Group();
    sfGrp.position.set(fx, fy, fz);
    sfGrp.rotation.y = -0.68; // Aligned with Hlavné námestie paving grid

    const bw = 3.40, bt = 0.36, bh = 0.50;
    addBox(sfGrp, darkGranite, 0, bh * 0.5, -(bw - bt) * 0.5, bw, bh, bt);
    addBox(sfGrp, darkGranite, 0, bh * 0.5,  (bw - bt) * 0.5, bw, bh, bt);
    addBox(sfGrp, darkGranite, -(bw - bt) * 0.5, bh * 0.5, 0, bt, bh, bw - 2 * bt);
    addBox(sfGrp, darkGranite,  (bw - bt) * 0.5, bh * 0.5, 0, bt, bh, bw - 2 * bt);
    // Light-grey bevelled granite coping slabs on top of basin rim + dark water surface
    addBox(sfGrp, lightGranite, 0, bh + 0.035, -(bw - bt) * 0.5, bw + 0.08, 0.07, bt + 0.05);
    addBox(sfGrp, lightGranite, 0, bh + 0.035,  (bw - bt) * 0.5, bw + 0.08, 0.07, bt + 0.05);
    addBox(sfGrp, lightGranite, -(bw - bt) * 0.5, bh + 0.035, 0, bt + 0.05, 0.07, bw - 2 * bt);
    addBox(sfGrp, lightGranite,  (bw - bt) * 0.5, bh + 0.035, 0, bt + 0.05, 0.07, bw - 2 * bt);
    addBox(sfGrp, waterMat, 0, bh - 0.10, 0, bw - 2 * bt + 0.02, 0.08, bw - 2 * bt + 0.02, false);

    // Dark wet granite column + 3 scalloped stone overflow dishes (213.jpg)
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.70, 0.30, 24), wetGraniteCol);
    colBase.position.y = 0.46;
    sfGrp.add(colBase);
    const dish1 = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.86, 0.13, 24), dishStone);
    dish1.position.y = 0.68;
    dish1.castShadow = true;
    sfGrp.add(dish1);
    const colMid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.56, 24), wetGraniteCol);
    colMid.position.y = 1.02;
    colMid.castShadow = true;
    sfGrp.add(colMid);
    const dish2 = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.68, 0.12, 24), dishStone);
    dish2.position.y = 1.36;
    dish2.castShadow = true;
    sfGrp.add(dish2);
    const colTop = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.39, 0.52, 24), wetGraniteCol);
    colTop.position.y = 1.68;
    colTop.castShadow = true;
    sfGrp.add(colTop);
    const dish3 = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.11, 24), dishStone);
    dish3.position.y = 2.00;
    dish3.castShadow = true;
    sfGrp.add(dish3);
    // Polished wet grey-brown granite sphere seated on top scalloped dish
    const sphereBall = new THREE.Mesh(new THREE.SphereGeometry(0.46, 28, 20), stoneSphereMat);
    sphereBall.position.y = 2.47;
    sphereBall.castShadow = true;
    sfGrp.add(sphereBall);

    root.add(sfGrp);
    colliders.push({ type: 'obox', cx: fx, cz: fz, hw: 1.80, hd: 1.80, rotY: -0.68 });

    // 5B-2. REAL Octagonal Timber Municipal Notice Kiosk (-294.8, -65.2)
    //       Verified directly in 213.jpg (right of sphere fountain), RS_-_Hlavné_námestie-8.jpg,
    //       and SRF1 OBJ3 (-294.8, -65.2, h_p95 = 4.10 m).
    {
      const kx = -294.8, kz = -65.2;
      const ky = dem.heightAt(kx, kz) + 0.14;
      const kiosk = new THREE.Group();
      kiosk.position.set(kx, ky, kz);
      const kioskWood = new THREE.MeshStandardMaterial({ color: 0x5d351f, roughness: 0.84, metalness: 0.04 });
      const kioskRoof = new THREE.MeshStandardMaterial({ color: 0xdfc054, roughness: 0.62, metalness: 0.06 });
      const kc = document.createElement('canvas');
      kc.width = 512; kc.height = 128;
      const kctx = kc.getContext('2d');
      kctx.fillStyle = '#3d2a1d';
      kctx.fillRect(0, 0, 512, 128);
      const posterCols = ['#e7e2d3', '#dbeafe', '#fef3c7', '#fee2e2', '#dcfce7', '#f3e8ff'];
      for (let f = 0; f < 8; f++) {
        const fx0 = f * 64 + 6;
        kctx.fillStyle = '#2a221c';
        kctx.fillRect(fx0, 10, 52, 108);
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            kctx.fillStyle = posterCols[(f * 3 + r * 2 + c) % posterCols.length];
            kctx.fillRect(fx0 + 4 + c * 23, 15 + r * 49, 20, 44);
            kctx.fillStyle = '#334155';
            kctx.fillRect(fx0 + 6 + c * 23, 19 + r * 49, 16, 6);
            kctx.fillStyle = '#94a3b8';
            kctx.fillRect(fx0 + 6 + c * 23, 29 + r * 49, 14, 3);
            kctx.fillRect(fx0 + 6 + c * 23, 35 + r * 49, 12, 3);
          }
        }
      }
      const kTex = new THREE.CanvasTexture(kc);
      kTex.colorSpace = THREE.SRGBColorSpace;
      const kioskBoard = new THREE.MeshStandardMaterial({ map: kTex, roughness: 0.58, metalness: 0.06 });
      const baseOct = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.46, 0.96, 8), kioskWood);
      baseOct.position.y = 0.48;
      baseOct.castShadow = true;
      kiosk.add(baseOct);
      const midBoard = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, 1.30, 8), kioskBoard);
      midBoard.position.y = 1.61;
      kiosk.add(midBoard);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.42, 0.11), kioskWood);
        post.position.set(Math.cos(a) * 1.38, 1.64, Math.sin(a) * 1.38);
        kiosk.add(post);
      }
      const frieze = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.50, 0.22, 8), kioskWood);
      frieze.position.y = 2.38;
      kiosk.add(frieze);
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(1.86, 1.18, 8), kioskRoof);
      roofCone.position.y = 3.08;
      roofCone.castShadow = true;
      kiosk.add(roofCone);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.28, 8), kioskRoof);
      finial.position.y = 3.74;
      kiosk.add(finial);
      root.add(kiosk);
      colliders.push({ type: 'circle', x: kx, z: kz, r: 1.55 });
    }

    // 5B-3. REAL WW1 Memorial ("Padlým v 1. svetovej vojne", -316.0, -87.2)
    //       Verified by OSM POI (-319.4, -86.1) & SRF1 laser spire (h_max = 5.4 m) in front of Catholic church.
    {
      const mx = -316.0, mz = -87.2;
      const my = dem.heightAt(mx, mz) + 0.14;
      const mem = new THREE.Group();
      mem.position.set(mx, my, mz);
      mem.rotation.y = 0.34;
      const plaqueBronze = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.42, metalness: 0.65 });
      addBox(mem, lightGranite, 0, 0.14, 0, 3.0, 0.28, 3.0);
      addBox(mem, travertineA, 0, 0.42, 0, 2.2, 0.28, 2.2);
      addBox(mem, travertineB, 0, 1.18, 0, 1.25, 1.24, 1.25);
      addBox(mem, plaqueBronze, 0, 1.22, 0.64, 0.72, 0.68, 0.04, false);
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.50, 3.0, 4), travertineA);
      obelisk.position.y = 3.30;
      obelisk.rotation.y = Math.PI * 0.25;
      obelisk.castShadow = true;
      mem.add(obelisk);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), travertineA);
      cap.position.y = 5.01;
      cap.rotation.y = Math.PI * 0.25;
      mem.add(cap);
      root.add(mem);
      colliders.push({ type: 'obox', cx: mx, cz: mz, hw: 1.55, hd: 1.55, rotY: 0.34 });
    }

    // 5C. REAL ALEJ DEJATEĽOV (Námestie Š. M. Daxnera) — 1:1 FROM REAL PHOTOS
    //     (busty-rimavska-sobota-5.jpg & busta-.jpg):
    //     - Monumental sculpted grey-granite Š. M. Daxner bust stele on a textured circular
    //       terracotta-red interlocking paver medallion surrounded by subtle flowerbeds
    //     - Sleek speckled light-grey granite column pedestals with cornice cap, inscription
    //       plate, and sculpted bronze portrait busts
    //     - 100% alpha-cutout botanical foliage (globosa maples, silver-blue spruces, shrubs)
    {
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x544a3e, roughness: 0.36, metalness: 0.68 });
      const stoneTex = mats.sidewalk?.map || null;
      const stoneNorm = mats.sidewalk?.normalMap || null;
      const graniteColMat = new THREE.MeshStandardMaterial({ color: 0xb9bbb9, map: mats.curbConcrete?.map || null, roughness: 0.78, metalness: 0.03 });
      const graniteCapMat = new THREE.MeshStandardMaterial({ color: 0x9ea1a4, map: mats.curbConcrete?.map || null, roughness: 0.72, metalness: 0.04 });
      const daxnerStoneMat = new THREE.MeshStandardMaterial({ color: 0x76736c, map: mats.curbConcrete?.map || null, normalMap: mats.curbConcrete?.normalMap || null, roughness: 0.88, metalness: 0.03 });
      const daxnerBaseMat = new THREE.MeshStandardMaterial({ color: 0x85827a, map: mats.curbConcrete?.map || null, roughness: 0.85, metalness: 0.03 });
      const daxnerCreamMat = new THREE.MeshStandardMaterial({ color: 0xd0c7b4, map: mats.curbConcrete?.map || null, roughness: 0.88, metalness: 0.02 });
      const redPaverMat = new THREE.MeshStandardMaterial({ color: 0xb4796c, map: stoneTex, normalMap: stoneNorm, roughness: 0.86, metalness: 0.02 });
      const curbGreyMat = new THREE.MeshStandardMaterial({ color: 0xc2c3c0, map: mats.curbConcrete?.map || null, roughness: 0.82, metalness: 0.02 });
      const plaqueBg = new THREE.MeshStandardMaterial({ color: 0x2e343c, roughness: 0.48, metalness: 0.22 });
      const plaqueFace = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.65 });
      const inscriptionMat = new THREE.MeshStandardMaterial({ color: 0x45494e, roughness: 0.55, metalness: 0.18 });
      const globosaLeafMat = mats.treeLeafCard
        ? new THREE.MeshStandardMaterial({ map: mats.treeLeafCard.map, alphaMap: mats.treeLeafCard.alphaMap, alphaTest: 0.34, side: THREE.DoubleSide, color: 0x6f9653, roughness: 0.84 })
        : new THREE.MeshStandardMaterial({ color: 0x3b602e, roughness: 0.88 });
      const sakuraLeafMats = [0xf4a8c4, 0xf8c6d8, 0xe88eb0].map((col) => (
        mats.treeLeafCard
          ? new THREE.MeshStandardMaterial({ map: mats.treeLeafCard.map, alphaMap: mats.treeLeafCard.alphaMap, alphaTest: 0.32, side: THREE.DoubleSide, color: col, roughness: 0.82 })
          : new THREE.MeshStandardMaterial({ color: col, roughness: 0.86 })
      ));
      const sakuraBarkMat = new THREE.MeshStandardMaterial({ color: 0x4b2f27, roughness: 0.92 });
      const spruceLeafMat = (mats.coniferLeafCard || mats.treeLeafCard)
        ? new THREE.MeshStandardMaterial({ map: (mats.coniferLeafCard || mats.treeLeafCard).map, alphaMap: (mats.coniferLeafCard || mats.treeLeafCard).alphaMap, alphaTest: 0.34, side: THREE.DoubleSide, color: 0x9ec0b2, roughness: 0.86 })
        : new THREE.MeshStandardMaterial({ color: 0x42615a, roughness: 0.88 });
      const shrubLeafMat = mats.treeLeafCard
        ? new THREE.MeshStandardMaterial({ map: mats.treeLeafCard.map, alphaMap: mats.treeLeafCard.alphaMap, alphaTest: 0.34, side: THREE.DoubleSide, color: 0x5d8446, roughness: 0.86 })
        : new THREE.MeshStandardMaterial({ color: 0x355727, roughness: 0.88 });
      const soilMat = new THREE.MeshStandardMaterial({ color: 0x3d352a, roughness: 0.96 });
      const flowerMats = [
        new THREE.MeshStandardMaterial({ color: 0xc93a3e, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0xdca528, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0xd96824, roughness: 0.86 }),
        new THREE.MeshStandardMaterial({ color: 0x7e68b0, roughness: 0.86 }),
      ];

      // All 24 real OSM memorial busts in Alej dejateľov — shifted strictly >= +1.62 m off 5.4 m paved walkways onto lawn borders & facing nearest walkway!
      // Format: [x, z, isDaxnerMain, faceYaw]
      const REAL_OSM_BUSTS = [
        [-182.81,  4.53, false, -0.844], // Bohuslav Nosák-Nezabudov
        [-180.71,  7.04, false, -0.869], // Samo Vozár
        [-178.80,  9.33, false, -0.869], // Daniel Gabriel Lichard
        [-177.38, 11.02, false, -0.869], // Juraj Palkovič
        [-175.47, 13.31, false, -0.869], // Pavel Šramko
        [-173.93, 15.15, false, -0.869], // Ladislav Bartolomeides
        [-160.69, 31.57, false, -0.897], // Izabela Textorisová
        [-158.37, 34.48, false, -0.897], // Terézia Vansová
        [-154.90, 36.00, false,  0.644], // Pavol Jozefi
        [-148.98, 55.87, false,  2.313], // August Horislav Škultéty
        [-147.01, 58.00, false,  2.313], // Jonatán Dobroslav Čipka
        [-143.30, 45.10, true,  -2.615], // Štefan Marko Daxner (MONUMENTAL GRANITE SCULPTURE!)
        [-141.63, 31.29, false, -0.585], // Peter Kellner-Hostinský
        [-135.51, 37.32, false, -0.793], // Ľudovít Kubáni
        [-131.63, 41.23, false, -0.793], // Ján Botto
        [-129.70, 60.70, false, -0.824], // Michal Miloslav Bakulíny
        [-129.00, 59.90, false,  2.307], // Ján Francisci Rimavský
        [-126.33, 46.58, false, -0.838], // Jozef Škultéty
        [-122.89, 50.42, false, -0.838], // Ivan Krasko
        [-109.20, 82.40, false, -2.728], // Vladimír Mináč
        [-106.10, 80.70, false, -2.651], // Július Bolfík
        [-103.30, 78.20, false, -2.278], // Vladimír Clementis
        [-101.00, 75.30, false, -2.115], // Janko Jesenský
        [-110.06, 98.83, false,  2.297], // Pavol Emanuel Dobšinský
      ];

      // Centerline axis of Alej dejateľov for info plaque alignment
      const ax0 = -182.0, az0 = 6.0, ax1 = -108.0, az1 = 88.0;
      const alx = ax1 - ax0, alz = az1 - az0, alen = Math.hypot(alx, alz) || 1;
      const utx = alx / alen, utz = alz / alen;

      // Natural low mulch & botanical leaf-card flowerbed (zero Easter-egg spheres!)
      const leafPlane = new THREE.PlaneGeometry(1.9, 1.9);
      const smallBlossomGeo = new THREE.BoxGeometry(0.065, 0.045, 0.065);
      const addFlowerBorder = (parent, fx, fz, radius = 0.50, seed = 0) => {
        const bed = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.04, 0.035, 14), soilMat);
        bed.position.set(fx, 0.018, fz);
        bed.receiveShadow = true;
        parent.add(bed);
        for (let k = 0; k < 3; k++) {
          const card = new THREE.Mesh(leafPlane, shrubLeafMat);
          card.position.set(fx + Math.cos(k * 2.1 + seed) * radius * 0.25, 0.14, fz + Math.sin(k * 2.1 + seed) * radius * 0.25);
          card.scale.set(radius * 0.55, 0.18, radius * 0.55);
          card.rotation.set(0.35, k * 1.05 + seed, 0);
          parent.add(card);
        }
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + seed * 0.9;
          const rr = radius * (0.22 + ((k * 7 + seed) % 5) * 0.15);
          const bl = new THREE.Mesh(smallBlossomGeo, flowerMats[(k + seed) % flowerMats.length]);
          bl.position.set(fx + Math.cos(ang) * rr, 0.10 + (k % 3) * 0.035, fz + Math.sin(ang) * rr);
          bl.rotation.y = ang;
          parent.add(bl);
        }
      };

      // Shared sculpted bronze portrait bust geometry components
      const bustPedGeo = new THREE.CylinderGeometry(0.082, 0.120, 0.10, 12);
      const bustTorsoGeo = new THREE.CylinderGeometry(0.165, 0.098, 0.21, 12);
      const bustNeckGeo = new THREE.CylinderGeometry(0.050, 0.058, 0.085, 10);
      const bustHeadGeo = new THREE.SphereGeometry(0.094, 12, 10);

      for (const [bxp, bzp, isDaxnerMain, faceYaw] of REAL_OSM_BUSTS) {
        const byp = dem.heightAt(bxp, bzp) + 0.14;

        if (isDaxnerMain) {
          // Monumental Štefan Marko Daxner granite sculpture on circular terracotta paver ring (busta-.jpg)
          const mon = new THREE.Group();
          mon.position.set(bxp, byp, bzp);
          // Face NW toward the main promenade entrance so carved portrait + Š. M. DAXNER face visitors
          mon.rotation.y = faceYaw;

          // Flush circular reddish-brown textured interlocking paver medallion + grey kerb ring
          const outerRing = new THREE.Mesh(new THREE.CylinderGeometry(3.48, 3.50, 0.035, 40), curbGreyMat);
          outerRing.position.y = 0.015;
          outerRing.receiveShadow = true;
          mon.add(outerRing);
          const redPad = new THREE.Mesh(new THREE.CylinderGeometry(3.34, 3.36, 0.042, 40), redPaverMat);
          redPad.position.y = 0.020;
          redPad.receiveShadow = true;
          mon.add(redPad);

          // Solid stepped granite pedestal base with cream stone accent & Š. M. DAXNER inscription
          addBox(mon, daxnerBaseMat, 0, 0.34, 0, 1.80, 0.68, 0.90);
          addBox(mon, daxnerCreamMat, -0.34, 0.34, 0.435, 0.84, 0.56, 0.06);
          addBox(mon, inscriptionMat, 0.28, 0.52, 0.458, 0.76, 0.10, 0.025);
          // Hanging copper flower holder + subtle red blossoms on front right of base
          const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.26, 8), bronzeMat);
          vase.position.set(0.54, 0.40, 0.50);
          mon.add(vase);
          for (let b = 0; b < 4; b++) {
            const fl = new THREE.Mesh(smallBlossomGeo, flowerMats[b % 2]);
            fl.position.set(0.54 + (b - 1.5) * 0.04, 0.56 + (b % 2) * 0.03, 0.50 + ((b % 2) - 0.5) * 0.04);
            mon.add(fl);
          }

          // Monumental carved granite sculptural block (sweeping dramatic shoulder wing + bearded portrait head)
          const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.54, 0.98), daxnerStoneMat);
          mainBlock.position.set(-0.08, 1.45, -0.02);
          mainBlock.castShadow = true;
          mainBlock.receiveShadow = true;
          mon.add(mainBlock);
          const wingL = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.46, 1.52, 14), daxnerStoneMat);
          wingL.position.set(-0.86, 1.46, -0.02);
          wingL.scale.set(0.92, 1.0, 0.90);
          wingL.castShadow = true;
          mon.add(wingL);
          const chestRelief = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.90, 0.40), daxnerStoneMat);
          chestRelief.position.set(0.32, 1.16, 0.36);
          chestRelief.rotation.y = -0.14;
          chestRelief.castShadow = true;
          mon.add(chestRelief);
          // Carved bearded Š. M. Daxner portrait head emerging from upper-right granite mass
          const headSculpt = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), daxnerStoneMat);
          headSculpt.scale.set(0.84, 1.24, 0.96);
          headSculpt.position.set(0.36, 1.86, 0.34);
          headSculpt.castShadow = true;
          mon.add(headSculpt);
          const beardSculpt = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), daxnerStoneMat);
          beardSculpt.scale.set(0.90, 1.15, 0.85);
          beardSculpt.position.set(0.40, 1.52, 0.48);
          mon.add(beardSculpt);

          // Low natural seasonal flowerbeds curving cleanly behind the circular medallion
          for (let fk = 0; fk < 4; fk++) {
            const fang = Math.PI * (0.72 + fk * 0.19);
            addFlowerBorder(mon, Math.cos(fang) * 3.92, Math.sin(fang) * 3.92, 0.56, fk);
          }

          root.add(mon);
          colliders.push({ type: 'circle', x: bxp, z: bzp, r: 1.25 });
          continue;
        }

        const bust = new THREE.Group();
        bust.position.set(bxp, byp, bzp);
        bust.rotation.y = faceYaw;

        // Sleek smooth light-grey speckled granite pedestal column with cornice cap (busta-.jpg)
        addBox(bust, graniteCapMat, 0, 0.04, 0, 0.52, 0.08, 0.52);
        addBox(bust, graniteColMat, 0, 0.72, 0, 0.33, 1.28, 0.33);
        addBox(bust, graniteCapMat, 0, 1.385, 0, 0.39, 0.052, 0.39);
        addBox(bust, inscriptionMat, 0, 1.12, 0.168, 0.21, 0.15, 0.012);

        // Sculpted bronze portrait bust (tapered base, rounded torso/shoulders, neck, portrait head)
        const collar = new THREE.Mesh(bustPedGeo, bronzeMat);
        collar.position.y = 1.46;
        bust.add(collar);
        const torso = new THREE.Mesh(bustTorsoGeo, bronzeMat);
        torso.scale.set(1.06, 1.0, 0.60);
        torso.position.y = 1.59;
        torso.castShadow = true;
        bust.add(torso);
        const neck = new THREE.Mesh(bustNeckGeo, bronzeMat);
        neck.position.y = 1.72;
        bust.add(neck);
        const head = new THREE.Mesh(bustHeadGeo, bronzeMat);
        head.scale.set(0.84, 1.18, 0.96);
        head.position.y = 1.84;
        head.castShadow = true;
        bust.add(head);

        root.add(bust);
        colliders.push({ type: 'circle', x: bxp, z: bzp, r: 0.36 });
      }

      // Real OSM information plaques in Alej dejateľov (shifted >= +1.41 m off paved walkways!)
      const REAL_OSM_INFO = [
        [-200.30, -3.81], // Vitajte v aleji dejateľov
        [-159.60, 33.26], // Izabela Textorisová; Terézia Vansová
        [-154.30, 35.10], // Pavol Jozefi
        [-138.50, 34.60], // Peter Kellner-Hostinský; Ľudovít Kubáni; Ján Botto
        [-124.64, 48.77], // Jozef Škultéty; Ivan Krasko
        [-107.70, 81.60], // Július Bolfík; Vladimír Mináč
        [-102.20, 76.90], // Janko Jesenský; Vladimír Clementis
        [-108.78, 99.97], // Pavol Emanuel Dobšinský
      ];
      for (const [ix, iz] of REAL_OSM_INFO) {
        const iy = dem.heightAt(ix, iz) + 0.14;
        const stand = new THREE.Group();
        stand.position.set(ix, iy, iz);
        stand.rotation.y = Math.atan2(utx, utz);
        addBox(stand, plaqueBg, 0, 0.52, 0, 0.08, 1.04, 0.08);
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.05), plaqueBg);
        board.position.set(0, 1.05, 0.04);
        board.rotation.x = -0.52;
        stand.add(board);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.34), plaqueFace);
        face.position.set(0, 1.07, 0.068);
        face.rotation.x = -0.52;
        stand.add(face);
        root.add(stand);
      }

      // 100% alpha-cutout blooming pink Japanese Sakury (Prunus serrulata 'Kanzan') centered inside Alej dejateľov beds 0..3!
      const addSakuraTree = (txp, tzp, scale = 1.0, seed = 0) => {
        const typ = dem.heightAt(txp, tzp) - 0.08;
        const grp = new THREE.Group();
        grp.position.set(txp, typ, tzp);
        // Dark reddish-brown cherry trunk + spreading V-branches
        const trk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.16 * scale, 2.15 * scale, 8), sakuraBarkMat);
        trk.position.y = 1.08 * scale;
        trk.castShadow = true;
        grp.add(trk);
        for (let b = 0; b < 3; b++) {
          const ang = (b / 3) * Math.PI * 2 + seed * 0.7;
          const br = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * scale, 0.075 * scale, 1.35 * scale, 6), sakuraBarkMat);
          br.position.set(Math.cos(ang) * 0.34 * scale, 2.42 * scale, Math.sin(ang) * 0.34 * scale);
          br.rotation.set(Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55);
          grp.add(br);
        }
        // Full layered cherry-blossom pink canopy (crown height ~2.6..4.4 m)
        const offsets = [
          [0, 3.35, 0, 1.82, 0.22, 0.0],
          [0, 3.35, 0, 1.82, -0.22, Math.PI * 0.5],
          [0, 3.35, 0, 1.72, 0.20, Math.PI * 0.25],
          [0, 3.35, 0, 1.72, -0.20, -Math.PI * 0.25],
          [0.72, 3.10, 0.58, 1.38, 0.34, 0.6],
          [-0.72, 3.12, -0.58, 1.38, -0.34, 2.1],
          [0.64, 3.08, -0.66, 1.35, 0.32, -0.8],
          [-0.64, 3.10, 0.66, 1.35, -0.32, 1.3],
          [0, 4.02, 0, 1.48, Math.PI * 0.42, 0.3],
          [0, 2.68, 0, 1.44, Math.PI * 0.46, 1.1],
        ];
        offsets.forEach(([ox, oy, oz, cs, rx, ry], ci) => {
          const card = new THREE.Mesh(leafPlane, sakuraLeafMats[(ci + seed) % sakuraLeafMats.length]);
          card.position.set(ox * scale, oy * scale, oz * scale);
          card.scale.setScalar(cs * scale);
          card.rotation.set(rx, ry + seed * 0.4, 0);
          card.castShadow = true;
          grp.add(card);
        });
        root.add(grp);
        colliders.push({ type: 'circle', x: txp, z: tzp, r: 0.35 });
      };

      // 100% alpha-cutout botanical globosa maples (14 dense crossed leaf cards, ZERO solid spheres!)
      const addGlobosaTree = (txp, tzp, scale = 1.0) => {
        const typ = dem.heightAt(txp, tzp) - 0.10;
        const grp = new THREE.Group();
        grp.position.set(txp, typ, tzp);
        const trk = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.16 * scale, 2.2 * scale, 8), mats.treeBark);
        trk.position.y = 1.1 * scale;
        trk.castShadow = true;
        grp.add(trk);
        const offsets = [
          [0, 3.10, 0, 1.62, 0.22, 0.0],
          [0, 3.10, 0, 1.62, -0.22, Math.PI * 0.5],
          [0, 3.10, 0, 1.56, 0.20, Math.PI * 0.25],
          [0, 3.10, 0, 1.56, -0.20, -Math.PI * 0.25],
          [0.55, 2.95, 0.45, 1.25, 0.34, 0.6],
          [-0.55, 2.98, -0.45, 1.25, -0.34, 2.1],
          [0.48, 2.92, -0.52, 1.22, 0.32, -0.8],
          [-0.48, 2.96, 0.52, 1.22, -0.32, 1.3],
          [0, 3.68, 0, 1.35, Math.PI * 0.42, 0.3],
          [0, 2.55, 0, 1.28, Math.PI * 0.46, 1.1],
        ];
        for (const [ox, oy, oz, cs, rx, ry] of offsets) {
          const card = new THREE.Mesh(leafPlane, globosaLeafMat);
          card.position.set(ox * scale, oy * scale, oz * scale);
          card.scale.setScalar(cs * scale);
          card.rotation.set(rx, ry, 0);
          card.castShadow = true;
          grp.add(card);
        }
        root.add(grp);
        colliders.push({ type: 'circle', x: txp, z: tzp, r: 0.35 });
      };

      // 100% alpha-cutout botanical silver-blue spruces (layered branch whorls, ZERO cartoon cones!)
      const addBlueSpruce = (sxp, szp, scale = 1.0) => {
        const syp = dem.heightAt(sxp, szp) - 0.10;
        const grp = new THREE.Group();
        grp.position.set(sxp, syp, szp);
        const trk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.19 * scale, 6.8 * scale, 8), mats.treeBark);
        trk.position.y = 3.4 * scale;
        trk.castShadow = true;
        grp.add(trk);
        const layers = [
          [2.5, 1.85], [3.5, 1.62], [4.5, 1.38], [5.4, 1.12], [6.2, 0.86], [6.9, 0.60],
        ];
        for (let li = 0; li < layers.length; li++) {
          const [ly, cs] = layers[li];
          for (let k = 0; k < 3; k++) {
            const ry = (k / 3) * Math.PI + li * 0.55;
            const card = new THREE.Mesh(leafPlane, spruceLeafMat);
            card.position.set(0, ly * scale, 0);
            card.scale.set(cs * scale, cs * 0.85 * scale, cs * scale);
            card.rotation.set(0.28 * (k % 2 === 0 ? 1 : -1), ry, 0);
            card.castShadow = true;
            grp.add(card);
          }
          const capCard = new THREE.Mesh(leafPlane, spruceLeafMat);
          capCard.position.set(0, (ly - 0.12) * scale, 0);
          capCard.scale.setScalar(cs * 0.95 * scale);
          capCard.rotation.set(Math.PI * 0.44, li * 0.8, 0);
          grp.add(capCard);
        }
        root.add(grp);
        colliders.push({ type: 'circle', x: sxp, z: szp, r: 0.45 });
      };

      // Natural alpha-cutout leafy boxwood shrubs (ZERO solid green balls!)
      const addLawnShrub = (bx, bz, sc = 1.0) => {
        const by = dem.heightAt(bx, bz) - 0.08;
        const grp = new THREE.Group();
        grp.position.set(bx, by, bz);
        const cards = [
          [0, 0.46, 0, 0.74, 0.25, 0.0],
          [0, 0.46, 0, 0.74, -0.25, Math.PI * 0.5],
          [0, 0.46, 0, 0.70, 0.22, Math.PI * 0.25],
          [0, 0.46, 0, 0.70, -0.22, -Math.PI * 0.25],
          [0, 0.64, 0, 0.68, Math.PI * 0.44, 0.6],
        ];
        for (const [ox, oy, oz, cs, rx, ry] of cards) {
          const card = new THREE.Mesh(leafPlane, shrubLeafMat);
          card.position.set(ox * sc, oy * sc, oz * sc);
          card.scale.set(cs * sc, cs * 0.72 * sc, cs * sc);
          card.rotation.set(rx, ry, 0);
          card.castShadow = true;
          grp.add(card);
        }
        root.add(grp);
      };

      // 12 Blooming pink Japanese Sakury dead-center inside Alej dejateľov beds 0..3 (verified >= +2.23 m off pavers & >= 2.04 m clear of all busts!)
      const ALEJ_SAKURY = [
        [-204.12, -24.55, 1.02], [-201.47, -21.29, 1.08], [-198.83, -18.03, 1.04], // Bed#0
        [-192.60, -10.13, 1.06], [-190.01,  -6.95, 1.12], [-187.42,  -3.77, 1.05], // Bed#1
        [-180.25,   4.13, 1.08], [-176.44,   8.77, 1.14], [-172.64,  13.41, 1.06], // Bed#2
        [-165.12,  22.95, 1.10], [-161.97,  26.84, 1.15], [-158.83,  30.73, 1.08], // Bed#3
      ];
      ALEJ_SAKURY.forEach(([txp, tzp, sc], si) => addSakuraTree(txp, tzp, sc, si));

      // Verified walkway-clear grove/lawn trees (zero paved-promenade overlap!)
      const ALEJ_GLOBOSA = [
        [-137.50,  51.00, 1.15],
        [-134.20,  54.60, 1.18],
        [-113.50,  81.80, 1.10],
        [-105.00,  91.00, 1.08],
      ];
      for (const [txp, tzp, sc] of ALEJ_GLOBOSA) addGlobosaTree(txp, tzp, sc);

      // Tall silver-blue spruces backing the NE bust row (busta-.jpg)
      const ALEJ_SPRUCES = [
        [-139.0, 29.0, 1.02],
        [-133.5, 35.2, 1.08],
        [-128.5, 40.5, 0.96],
        [-123.5, 45.8, 1.05],
      ];
      for (const [sxp, szp, sc] of ALEJ_SPRUCES) addBlueSpruce(sxp, szp, sc);

      // Natural leafy shrubs nestled strictly inside flanking lawn beds (zero promenade overlap!)
      const ALEJ_SHRUBS = [
        [-164.00,  28.50, 1.05],
        [-132.50,  62.00, 0.92],
      ];
      for (const [sx, sz, sc] of ALEJ_SHRUBS) addLawnShrub(sx, sz, sc);
    }

    // 5D. NÁMESTIE Š. M. DAXNERA COBBLESTONE-WAVE STAINLESS FOUNTAIN (-115.5, 67.2)
    //     Verified 1:1 against real_fontana_daxnera.jpg:
    //     red-brick outer ring, light-grey/white cobblestone undulating wave mound
    //     (flush to plaza, NO raised dark moat wall), 7 thick brushed stainless-steel
    //     domed cylinders clustered in the center + tall slender central water jet.
    {
      const dfx = -115.5, dfz = 67.2;
      const dfy = dem.heightAt(dfx, dfz) + 0.14;
      const df = new THREE.Group();
      df.position.set(dfx, dfy, dfz);

      const brickRingMat = new THREE.MeshStandardMaterial({ color: 0x8f5d52, roughness: 0.84, metalness: 0.04 });
      const lightCobbleMat = new THREE.MeshStandardMaterial({ color: 0xc9c6bc, roughness: 0.78, metalness: 0.04 });
      const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xdce2e8, roughness: 0.16, metalness: 0.92, clearcoat: 0.60 });

      // Flush red-brick circular plaza apron & subtle granite curbing ring (real_fontana_daxnera.jpg)
      const brickApron = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 7.0, 0.06, 40), brickRingMat);
      brickApron.position.y = 0.03;
      brickApron.receiveShadow = true;
      df.add(brickApron);
      const stonePad = new THREE.Mesh(new THREE.CylinderGeometry(5.85, 5.95, 0.12, 40), lightCobbleMat);
      stonePad.position.y = 0.08;
      stonePad.receiveShadow = true;
      df.add(stonePad);

      // Undulating white/light-grey granite cobblestone wave hills radiating around central pipes
      const waveOffsets = [
        [0, 0, 2.9, 0.85],
        [2.55, 0.95, 2.35, 1.05],
        [-2.45, 1.25, 2.40, 1.10],
        [1.15, -2.45, 2.25, 0.98],
        [-1.85, -1.95, 2.30, 1.02],
        [2.35, -1.55, 2.05, 0.90],
        [-2.55, -0.85, 2.05, 0.92],
        [0.15, 2.55, 2.20, 0.96],
      ];
      for (const [wx, wz, wr, wh] of waveOffsets) {
        const mound = new THREE.Mesh(new THREE.SphereGeometry(wr, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), lightCobbleMat);
        mound.scale.set(1, wh / wr, 1);
        mound.position.set(wx, 0.08, wz);
        mound.receiveShadow = true;
        mound.castShadow = true;
        df.add(mound);
      }

      // 7 thick brushed stainless-steel cylindrical columns with domed caps (matches real_fontana_daxnera.jpg)
      const pipes = [
        [0.0, 0.0, 0.30, 2.55],
        [-0.56, 0.30, 0.27, 2.35],
        [0.54, 0.24, 0.27, 2.22],
        [-0.22, -0.56, 0.26, 2.05],
        [0.44, -0.48, 0.25, 1.92],
        [-0.78, -0.26, 0.24, 1.72],
        [0.82, -0.14, 0.24, 1.58],
      ];
      for (const [pxp, pzp, pr, ph] of pipes) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, ph, 18), chromeMat);
        cyl.position.set(pxp, 0.35 + ph * 0.5, pzp);
        cyl.castShadow = true;
        df.add(cyl);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(pr, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), chromeMat);
        cap.position.set(pxp, 0.35 + ph, pzp);
        df.add(cap);
      }
      // Tall slender central misting water plume
      const mainJet = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.085, 2.8, 10), jetMat);
      mainJet.position.set(0, 0.35 + 2.55 + 1.35, 0);
      df.add(mainJet);
      animatedFountainJets.push({ mesh: mainJet, phase: 0 });
      root.add(df);
      colliders.push({ type: 'circle', x: dfx, z: dfz, r: 5.95 });
    }

    // 5E. NÁMESTIE MIHÁLYA TOMPU — Photo- & OSM-verified monuments
    //     (Both Sándor Petőfi (-2.5, -227.9) and Mihály Tompa (22.0, -227.3) stand on
    //      Námestie Mihálya Tompu; circular concrete fountain removed as it is not present.)
    {
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b493f, roughness: 0.34, metalness: 0.78, envMapIntensity: 1.3 });
      const bronzeGold = new THREE.MeshStandardMaterial({ color: 0x8b7346, roughness: 0.36, metalness: 0.72, envMapIntensity: 1.2 });
      const whitePedestal = new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.72, metalness: 0.04 });

      // 1) Pomník Sándora Petőfiho — exact OSM (-2.5, -227.9), white stepped pedestal + standing bronze poet
      const addPoetStatue = (sx, sz, rotY, isWhitePed = true) => {
        const sy = dem.heightAt(sx, sz) + 0.14;
        const mon = new THREE.Group();
        mon.position.set(sx, sy, sz);
        mon.rotation.y = rotY;
        const pedMat = isWhitePed ? whitePedestal : mats.modernTrav;
        addBox(mon, mats.plinthArch, 0, 0.14, 0, 2.15, 0.28, 2.15);
        addBox(mon, pedMat, 0, 0.40, 0, 1.68, 0.24, 1.68);
        addBox(mon, pedMat, 0, 1.24, 0, 1.05, 1.48, 1.05);
        addBox(mon, pedMat, 0, 2.04, 0, 1.26, 0.16, 1.26);
        addBox(mon, bronzeGold, 0, 1.26, 0.54, 0.62, 0.68, 0.04, false);
        const figPts = [
          new THREE.Vector2(0.36, 0.0), new THREE.Vector2(0.30, 0.12),
          new THREE.Vector2(0.25, 0.52), new THREE.Vector2(0.20, 0.88),
          new THREE.Vector2(0.27, 1.24), new THREE.Vector2(0.24, 1.38),
          new THREE.Vector2(0.09, 1.44), new THREE.Vector2(0.12, 1.54),
          new THREE.Vector2(0.13, 1.66), new THREE.Vector2(0.07, 1.76),
          new THREE.Vector2(0.0, 1.79),
        ];
        const figure = new THREE.Mesh(new THREE.LatheGeometry(figPts, 14), bronzeMat);
        figure.position.y = 2.12;
        figure.castShadow = true;
        mon.add(figure);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.58, 8), bronzeMat);
        arm.position.set(0.20, 3.24, 0.12);
        arm.rotation.z = -0.62;
        arm.rotation.x = 0.36;
        arm.castShadow = true;
        mon.add(arm);
        root.add(mon);
        colliders.push({ type: 'circle', x: sx, z: sz, r: 1.15 });
      };
      addPoetStatue(-2.5, -227.9, 2.35, true);  // Sándor Petőfi (exact OSM)
      addPoetStatue(22.0, -227.3, -2.35, false); // Mihály Tompa (exact OSM)

      // 2) Pamätník Červenej armády / Pamätník osloboditeľov — exact 2026 SRF1 (-26.27, -182.64)
      //    Stands dead-center in front of Gemersko-malohontské múzeum on Námestie Mihálya Tompu:
      //    stepped grey granite platform, tapered travertine plinth + bronze plaque, 9.6m white
      //    travertine obelisk crowned by gilt 5-pointed star & laurel wreath finial.
      {
        const mx = -26.27, mz = -182.64;
        const my = dem.heightAt(mx, mz) + 0.14;
        const mRot = 2.277; // +Z faces NE across Nám. M. Tompu away from museum facade
        const lib = new THREE.Group();
        lib.position.set(mx, my, mz);
        lib.rotation.y = mRot;

        const graniteMat = new THREE.MeshStandardMaterial({ color: 0x6f7276, roughness: 0.78, metalness: 0.08 });
        const travMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.66, metalness: 0.04 });
        const giltMat = new THREE.MeshStandardMaterial({ color: 0xc9a242, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.4 });
        const flowerMat = new THREE.MeshStandardMaterial({ color: 0x9e2f2f, roughness: 0.88, metalness: 0.0 });
        const boxwoodMat = mats.privetHedge
          ? mats.privetHedge
          : new THREE.MeshStandardMaterial({ color: 0x2f5a28, roughness: 0.90, metalness: 0.0 });

        // Stepped granite ceremonial platform (0.00 -> 0.86m)
        addBox(lib, graniteMat, 0, 0.14, 0, 4.70, 0.28, 4.70);
        addBox(lib, graniteMat, 0, 0.42, 0, 3.85, 0.28, 3.85);
        addBox(lib, graniteMat, 0, 0.71, 0, 3.05, 0.30, 3.05);
        // Front granite steps facing NE (+Z)
        addBox(lib, graniteMat, 0, 0.11, 2.55, 2.20, 0.22, 0.42);
        addBox(lib, graniteMat, 0, 0.31, 2.18, 2.20, 0.20, 0.42);
        // Ceremonial wreath / red floral border in front of plinth
        addBox(lib, boxwoodMat, 0, 0.92, 1.32, 2.20, 0.16, 0.46, false);
        addBox(lib, flowerMat, 0, 1.02, 1.32, 1.75, 0.10, 0.28, false);

        // Sculpted light travertine lower plinth + side shoulder piers (0.86 -> 3.48m)
        addBox(lib, travMat, 0, 1.56, 0, 2.24, 1.40, 2.24);
        addBox(lib, travMat, 0, 2.74, 0, 1.66, 1.10, 1.66);
        addBox(lib, travMat, 0, 3.38, 0, 1.84, 0.20, 1.84);
        // Twin stepped side shoulder piers
        addBox(lib, travMat, -1.24, 1.48, 0, 0.46, 1.24, 1.26);
        addBox(lib, travMat, 1.24, 1.48, 0, 0.46, 1.24, 1.26);
        // Bronze memorial inscription plaque facing NE (+Z)
        addBox(lib, bronzeGold, 0, 2.15, 1.13, 1.12, 0.92, 0.06, false);
        addBox(lib, bronzeMat, 0, 2.15, 1.17, 0.98, 0.78, 0.03, false);

        // Slender tapered white travertine obelisk shaft (3.48 -> 8.38m)
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.70, 4.90, 4), travMat);
        shaft.position.set(0, 3.48 + 2.45, 0);
        shaft.rotation.y = Math.PI * 0.25;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        lib.add(shaft);
        // Obelisk pyramidal cap + collar (8.38 -> 8.66m)
        addBox(lib, travMat, 0, 8.44, 0, 0.56, 0.14, 0.56);
        const capPyr = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 4), travMat);
        capPyr.position.set(0, 8.64, 0);
        capPyr.rotation.y = Math.PI * 0.25;
        lib.add(capPyr);

        // Sculpted gilt/bronze laurel wreath + 5-pointed star finial (8.66 -> 9.65m, matches SRF1 9.55-9.79m)
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 10), giltMat);
        stem.position.set(0, 8.92, 0);
        lib.add(stem);
        const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.055, 8, 18), giltMat);
        wreath.position.set(0, 9.26, 0);
        lib.add(wreath);
        // 5-pointed gilt star inside wreath
        const starShape = new THREE.Shape();
        for (let k = 0; k < 10; k++) {
          const ang = (k * Math.PI) / 5 + Math.PI / 2;
          const r = k % 2 === 0 ? 0.24 : 0.10;
          if (k === 0) starShape.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
          else starShape.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        starShape.closePath();
        const starMesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: false }),
          giltMat
        );
        starMesh.position.set(0, 9.26, -0.04);
        starMesh.castShadow = true;
        lib.add(starMesh);

        root.add(lib);
        colliders.push({ type: 'circle', x: mx, z: mz, r: 2.35 });

        // Twin clipped rectangular boxwood hedge parterres framing the museum forecourt
        // (verified inside walk[243] rectangular paver beds on 2026 SRF1 /tmp/srf_tompu_top.png)
        const addBoxwoodParterre = (px, pz, lenU, lenV) => {
          const py = dem.heightAt(px, pz) + 0.14;
          const g = new THREE.Group();
          g.position.set(px, py, pz);
          g.rotation.y = mRot;
          const hH = 0.56, t = 0.46;
          addBox(g, boxwoodMat, 0, hH * 0.5, lenV * 0.5 - t * 0.5, lenU, hH, t);
          addBox(g, boxwoodMat, 0, hH * 0.5, -lenV * 0.5 + t * 0.5, lenU, hH, t);
          addBox(g, boxwoodMat, -lenU * 0.5 + t * 0.5, hH * 0.5, 0, t, hH, lenV - t * 2);
          addBox(g, boxwoodMat, lenU * 0.5 - t * 0.5, hH * 0.5, 0, t, hH, lenV - t * 2);
          // Neat center ornamental rose/flower strip inside parterre
          addBox(g, flowerMat, 0, 0.14, 0, lenU * 0.46, 0.22, lenV * 0.32, false);
          root.add(g);
        };
        addBoxwoodParterre(-21.05, -177.70, 3.65, 9.20); // NE museum parterre
        addBoxwoodParterre(-29.25, -187.30, 3.65, 9.20); // SW museum parterre
      }
    }

    // 5F. RIVER RIMAVA HERO PEDESTRIAN BRIDGES (verified 1:1 on 2026 SRF1 scans!)
    //     1) "Hojdací most" suspension footbridge at walk[2] (-1244.7, 6.1) -> (-1262.4, 33.1)
    //     2) Sídlisko Západ / Rimava steel Warren-truss footbridge at walk[50] (-636.7, 321.3) -> (-627.3, 288.7)
    {
      const steelBlueMat = new THREE.MeshStandardMaterial({ color: 0x455869, roughness: 0.44, metalness: 0.76 });
      const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x383e45, roughness: 0.48, metalness: 0.72 });
      const cableMat = new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.36, metalness: 0.86 });
      const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8f8c84, roughness: 0.88, metalness: 0.04 });

      const addCylinderBetween = (grp, a, b, rad, mat, segs = 8) => {
        const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
        const dir = vb.clone().sub(va);
        const len = dir.length();
        if (len < 0.01) return;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, segs), mat);
        m.position.copy(va).add(vb).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        m.castShadow = true;
        grp.add(m);
      };

      // 1) "Hojdací most" Suspension Footbridge (walk[2]: [-1244.7, 6.1] -> [-1262.4, 33.1], L=32.3m)
      {
        const ax = -1244.7, az = 6.1, bx = -1262.4, bz = 33.1;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const L = Math.hypot(bx - ax, bz - az);
        const rotY = Math.atan2(bx - ax, bz - az);
        const yDeck = (dem.heightAt(ax, az) + dem.heightAt(bx, bz)) * 0.5 + 0.36;
        const grp = new THREE.Group();
        grp.position.set(mx, yDeck, mz);
        grp.rotation.y = rotY;

        const hw = 1.05; // deck half-width (2.1m clear)
        const pyZ = L * 0.41; // twin pylons standing at both riverbanks
        const pyH = 6.15;

        // Concrete bank abutments extending deep (-3.7m) beneath deck into the excavated Rimava banks
        for (const sgn of [-1, 1]) {
          const azLoc = sgn * (L * 0.46);
          addBox(grp, concreteMat, 0, -2.02, azLoc, hw * 2 + 0.85, 3.55, 2.20);
          // Twin steel H-pylon towers + horizontal crossbeams + diagonal X-brace
          const pz = sgn * pyZ;
          addBox(grp, steelBlueMat, -hw - 0.14, pyH * 0.5, pz, 0.24, pyH, 0.28);
          addBox(grp, steelBlueMat, hw + 0.14, pyH * 0.5, pz, 0.24, pyH, 0.28);
          addBox(grp, steelBlueMat, 0, pyH - 0.16, pz, hw * 2 + 0.52, 0.24, 0.26);
          addBox(grp, steelBlueMat, 0, pyH * 0.62, pz, hw * 2 + 0.36, 0.16, 0.20);
          addCylinderBetween(grp, [-hw - 0.14, pyH * 0.62, pz], [hw + 0.14, pyH - 0.16, pz], 0.045, steelBlueMat, 6);
          addCylinderBetween(grp, [hw + 0.14, pyH * 0.62, pz], [-hw - 0.14, pyH - 0.16, pz], 0.045, steelBlueMat, 6);
        }

        // Main parabolic catenary suspension cables + backstays + vertical suspender rods
        const segs = 20;
        const sagMin = 1.45; // mid-span cable height above deck
        const catY = z => sagMin + (pyH - 0.15 - sagMin) * Math.pow(z / pyZ, 2);
        for (const side of [-1, 1]) {
          const cx = side * (hw + 0.14);
          // Main span catenary
          for (let i = 0; i < segs; i++) {
            const z0 = -pyZ + (2 * pyZ * i) / segs;
            const z1 = -pyZ + (2 * pyZ * (i + 1)) / segs;
            addCylinderBetween(grp, [cx, catY(z0), z0], [cx, catY(z1), z1], 0.048, cableMat, 6);
          }
          // Backstays from pylon tops down to bank anchorages
          addCylinderBetween(grp, [cx, pyH - 0.15, -pyZ], [cx, 0.0, -L * 0.56], 0.048, cableMat, 6);
          addCylinderBetween(grp, [cx, pyH - 0.15, pyZ], [cx, 0.0, L * 0.56], 0.048, cableMat, 6);
          // Vertical steel suspender rods every ~2.2m
          for (let i = 1; i < segs; i++) {
            const zr = -pyZ + (2 * pyZ * i) / segs;
            if (i % 2 !== 0) continue;
            addCylinderBetween(grp, [cx, catY(zr), zr], [cx, 0.0, zr], 0.022, steelDarkMat, 6);
          }
          // Longitudinal steel stringers under deck + handrail chords
          addBox(grp, steelDarkMat, side * (hw + 0.06), -0.18, 0, 0.14, 0.30, L + 0.6);
          addBox(grp, steelBlueMat, side * (hw + 0.04), 1.08, 0, 0.07, 0.07, L + 0.4);
          addBox(grp, steelBlueMat, side * (hw + 0.04), 0.56, 0, 0.05, 0.05, L + 0.4);
        }
        // Under-deck transverse steel cross-beams
        for (let z = -L * 0.44; z <= L * 0.44; z += 2.4) {
          addBox(grp, steelDarkMat, 0, -0.24, z, hw * 2 + 0.30, 0.14, 0.14, false);
        }
        root.add(grp);
      }

      // 2) Sídlisko Západ / Rimava Steel Warren-Truss Footbridge (walk[50]: [-636.7, 321.3] -> [-627.3, 288.7], L=33.9m)
      {
        const ax = -636.7, az = 321.3, bx = -627.3, bz = 288.7;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const L = Math.hypot(bx - ax, bz - az);
        const rotY = Math.atan2(bx - ax, bz - az);
        const yDeck = (dem.heightAt(ax, az) + dem.heightAt(bx, bz)) * 0.5 + 0.36;
        const grp = new THREE.Group();
        grp.position.set(mx, yDeck, mz);
        grp.rotation.y = rotY;

        const hw = 1.02;
        const trussH = 1.38;
        const span = L * 0.92;
        const bays = 14;
        const bayL = span / bays;

        // Concrete abutments extending -3.7m beneath deck into the excavated green Rimava embankments
        for (const sgn of [-1, 1]) {
          addBox(grp, concreteMat, 0, -2.02, sgn * (L * 0.46), hw * 2 + 0.85, 3.55, 2.30);
        }
        // Twin Warren-truss steel side girders (lower chord, upper chord, verticals & diagonals)
        for (const side of [-1, 1]) {
          const sx = side * (hw + 0.08);
          addBox(grp, steelDarkMat, sx, -0.18, 0, 0.16, 0.32, span + 0.6);
          addBox(grp, steelBlueMat, sx, trussH, 0, 0.12, 0.12, span + 0.2);
          addBox(grp, steelBlueMat, sx, trussH * 0.52, 0, 0.06, 0.06, span + 0.2);
          for (let i = 0; i <= bays; i++) {
            const z0 = -span * 0.5 + i * bayL;
            addBox(grp, steelBlueMat, sx, trussH * 0.5, z0, 0.09, trussH + 0.20, 0.09);
            if (i < bays) {
              const z1 = z0 + bayL;
              const upDiag = i % 2 === 0;
              addCylinderBetween(
                grp,
                [sx, upDiag ? 0.0 : trussH, z0],
                [sx, upDiag ? trussH : 0.0, z1],
                0.042,
                steelBlueMat,
                6
              );
            }
          }
        }
        // Transverse steel deck floor beams
        for (let i = 0; i <= bays; i++) {
          const z0 = -span * 0.5 + i * bayL;
          addBox(grp, steelDarkMat, 0, -0.24, z0, hw * 2 + 0.32, 0.16, 0.14, false);
        }
        root.add(grp);
      }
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
      [-286, -92], [-301, -124], [-334, -128], [-360, -104],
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
  // 5F. SÍDLISKO RIMAVA — SRF1-VERIFIED CHILDREN'S PLAYGROUND (-357.2, 377.4)
  //     & ICE-CREAM PAVILION ("ZMRZLINA", -377.5, 190.5)
  // =========================================================================
  {
    // 1) Fenced Children's Playground on the lawn left of #2350 (SRF1: 13,646 pts at -357.2, 377.4)
    const px = -357.2, pz = 377.4;
    const py = dem.heightAt(px, pz) + 0.10;
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);
    pg.rotation.y = 0.62;
    const pgPadMat = new THREE.MeshStandardMaterial({ color: 0xb97b56, roughness: 0.90 });
    const pgSandMat = new THREE.MeshStandardMaterial({ color: 0xdcc592, roughness: 0.94 });
    const pgWood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.84 });
    const pgRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
    const pgBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.48 });
    const pgYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48 });
    const pgGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
    const pgSteel = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.65 });

    // Soft impact pad (16 x 13 m) + low perimeter wooden-post fence with open entry gap
    addBox(pg, pgPadMat, 0, 0.04, 0, 16.0, 0.08, 13.0, false);
    const fenceCols = [pgYellow, pgBlue, pgGreen, pgRed];
    for (let i = -7.5; i <= 7.51; i += 1.5) {
      addBox(pg, fenceCols[Math.abs(Math.round(i)) % 4], i, 0.46, -6.4, 0.14, 0.92, 0.08, false);
      if (Math.abs(i) > 1.6) addBox(pg, fenceCols[Math.abs(Math.round(i + 1)) % 4], i, 0.46, 6.4, 0.14, 0.92, 0.08, false);
    }
    for (let j = -6.0; j <= 6.01; j += 1.5) {
      addBox(pg, fenceCols[Math.abs(Math.round(j + 2)) % 4], -7.9, 0.46, j, 0.08, 0.92, 0.14, false);
      addBox(pg, fenceCols[Math.abs(Math.round(j + 3)) % 4],  7.9, 0.46, j, 0.08, 0.92, 0.14, false);
    }
    addBox(pg, pgWood, 0, 0.68, -6.4, 16.0, 0.07, 0.06, false);
    addBox(pg, pgWood, -4.8, 0.68, 6.4, 6.4, 0.07, 0.06, false);
    addBox(pg, pgWood,  4.8, 0.68, 6.4, 6.4, 0.07, 0.06, false);
    addBox(pg, pgWood, -7.9, 0.68, 0, 0.06, 0.07, 13.0, false);
    addBox(pg, pgWood,  7.9, 0.68, 0, 0.06, 0.07, 13.0, false);

    // Timber climbing tower + gable roof + red slide
    for (const [tx, tz] of [[-4.2, -2.5], [-2.2, -2.5], [-4.2, -0.5], [-2.2, -0.5]]) {
      addBox(pg, pgWood, tx, 1.55, tz, 0.14, 3.1, 0.14);
    }
    addBox(pg, pgWood, -3.2, 1.48, -1.5, 2.2, 0.12, 2.2);
    const roofPeak = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.95, 4), pgRed);
    roofPeak.position.set(-3.2, 3.55, -1.5);
    roofPeak.rotation.y = Math.PI * 0.25;
    roofPeak.castShadow = true;
    pg.add(roofPeak);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 2.85), pgRed);
    slide.position.set(-3.2, 0.82, 0.85);
    slide.rotation.x = 0.50;
    slide.castShadow = true;
    pg.add(slide);
    // Double A-frame swing set
    addBox(pg, pgSteel, 3.2, 2.55, -2.2, 4.2, 0.10, 0.10);
    for (const sx of [1.2, 5.2]) {
      for (const ang of [-0.28, 0.28]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 2.75, 8), pgSteel);
        leg.position.set(sx, 1.32, -2.2 + ang * 2.2);
        leg.rotation.x = ang;
        pg.add(leg);
      }
    }
    for (const seatX of [2.4, 4.0]) {
      addBox(pg, pgSteel, seatX - 0.22, 1.55, -2.2, 0.025, 1.9, 0.025, false);
      addBox(pg, pgSteel, seatX + 0.22, 1.55, -2.2, 0.025, 1.9, 0.025, false);
      addBox(pg, pgBlue, seatX, 0.62, -2.2, 0.52, 0.06, 0.24, false);
    }
    // Timber sandbox + spring seesaw + 2 park benches
    addBox(pg, pgSandMat, 3.2, 0.14, 2.8, 3.8, 0.20, 3.4, false);
    addBox(pg, pgWood, 3.2, 0.26, 1.05, 4.1, 0.28, 0.22, false);
    addBox(pg, pgWood, 3.2, 0.26, 4.55, 4.1, 0.28, 0.22, false);
    addBox(pg, pgWood, 1.25, 0.26, 2.8, 0.22, 0.28, 3.6, false);
    addBox(pg, pgWood, 5.15, 0.26, 2.8, 0.22, 0.28, 3.6, false);
    const seesaw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 0.26), pgYellow);
    seesaw.position.set(-2.6, 0.68, 3.4);
    seesaw.rotation.z = 0.14;
    pg.add(seesaw);
    addBox(pg, pgSteel, -2.6, 0.34, 3.4, 0.20, 0.64, 0.20, false);
    for (const bx of [-6.0, 6.0]) {
      addBox(pg, mats.benchWood, bx, 0.45, 5.3, 1.8, 0.08, 0.48, false);
      addBox(pg, mats.benchWood, bx, 0.78, 5.52, 1.8, 0.34, 0.07, false);
    }
    root.add(pg);
    colliders.push({ type: 'obox', cx: px, cz: pz, hw: 8.1, hd: 6.6, rotY: 0.62 });

    // 2) Ice-cream stand on Jánošíkova, next to garage row 2235. Place, size
    //    and roof come from the 2024 orthophoto and the airborne scan: a pair
    //    of white hipped roofs 9.2 x 5.0 m, 3.7 m high, and a paved terrace
    //    with two dark parasols on the south-west side.
    const zx = -589.1, zz = 86.4, zr = -0.764;
    const zy = dem.heightAt(zx, zz) + 0.06;
    const zm = new THREE.Group();
    zm.name = 'IceCreamStand';
    zm.position.set(zx, zy, zz);
    zm.rotation.y = zr;
    const zmWall = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.62 });
    const zmRoof = new THREE.MeshStandardMaterial({ color: 0xe9eef0, roughness: 0.5, side: THREE.DoubleSide, flatShading: true });
    const zmDark = new THREE.MeshStandardMaterial({ color: 0x2b2830, roughness: 0.8, side: THREE.DoubleSide, flatShading: true });
    const zmPave = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.9 });
    const zmCounter = new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.32, metalness: 0.45 });
    addBox(zm, zmPave, -0.6, -0.12, 2.6, 11.4, 0.30, 11.2, false);
    addBox(zm, zmWall, 0, 1.30, -0.35, 8.4, 2.50, 3.5);
    for (const sx of [-2.1, 2.1]) {
      addBox(zm, mats.glassCurtain, sx, 1.72, 1.42, 3.2, 1.15, 0.06, false);
      addBox(zm, zmCounter, sx, 1.08, 1.56, 3.4, 0.08, 0.40, false);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.05, 4, 1), zmRoof);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(sx * 1.1, 3.17, 0);
      cap.castShadow = true;
      zm.add(cap);
    }
    addBox(zm, zmWall, 0, 2.62, 0, 9.3, 0.10, 4.8);
    for (const ex of [-4.45, 0, 4.45]) addBox(zm, zmCounter, ex, 1.32, 2.25, 0.08, 2.55, 0.08, false);
    addBox(zm, zmWall, 3.4, 1.05, -3.3, 2.2, 2.1, 1.9);
    for (const [ux, uz] of [[-2.15, 5.9], [2.05, 5.85]]) {
      addBox(zm, zmCounter, ux, 1.25, uz, 0.06, 2.5, 0.06, false);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(2.55, 0.62, 4, 1, true), zmDark);
      shade.rotation.y = Math.PI / 4;
      shade.position.set(ux, 2.66, uz);
      shade.castShadow = true;
      zm.add(shade);
      for (const dx of [-0.95, 0.95]) {
        addBox(zm, mats.benchWood, ux + dx, 0.74, uz, 0.75, 0.05, 1.3, false);
        addBox(zm, zmCounter, ux + dx, 0.38, uz, 0.07, 0.70, 0.07, false);
        for (const dz of [-0.95, 0.95]) addBox(zm, mats.benchWood, ux + dx, 0.45, uz + dz, 0.42, 0.06, 0.38, false);
      }
    }
    const zmSign = makeSignboard('ZMRZLINA', '', '#ffffff', '#c62839', 4.0, 0.55, '#c62839');
    zmSign.position.set(0, 2.62, 2.46);
    zm.add(zmSign);
    root.add(zm);
    colliders.push({ type: 'obox', cx: zx, cz: zz, hw: 4.5, hd: 2.2, rotY: zr });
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
    for (const [px, pz, pw, pd, platRot] of terminal58.islands) {
      const py = dem.heightAt(px, pz) + 0.13;
      const pGrp = new THREE.Group();
      pGrp.position.set(px, py, pz);
      pGrp.rotation.y = platRot;
      addBox(pGrp, mats.sidewalk, 0, 0.08, 0, pw, 0.16, pd);
      addBox(pGrp, mats.stonePlinth, 0, -0.17, 0, pw + 0.1, 0.43, pd + 0.1, false);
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
    terminal58.buses.forEach(([x,z,rot],i)=>addSADBus(x,z,rot,i===2?mats.roofChurchTerra:sadBlue));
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
