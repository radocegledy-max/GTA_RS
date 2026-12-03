/**
 * High-detail Smooth Curved Classic Czechoslovak Vehicles + Articulated Animated Pedestrian + Ambient AI Traffic:
 *  - Škoda 120 GLS (1978, Rallye Red, 4 round GLS headlights, sloped fastback rear, clearcoat paint)
 *  - Tatra 603 V8 (1968, Jet Black aerodynamic teardrop limousine, 4 oval nose lamps, chrome spears)
 *  - Škoda TAZ 1203 (1975, Sky Blue / Cream two-tone Slovak microbus van)
 *  - Lada 1200 / Žiguli (1973, Cream Beige classic 3-box sedan)
 *  - Articulated 3D Runner Character with smooth walking/sprinting limb animation!
 *  - 12 Living Ambient AI Traffic Cars cruising along Rimavská Sobota's real streets!
 */
import * as THREE from 'three';

function makeContactShadowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  const t = new THREE.CanvasTexture(cv);
  return t;
}

const CONTACT_SHADOW_TEX = makeContactShadowTexture();

function makeWheelMesh(radius = 0.31, width = 0.21) {
  const grp = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.88, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.28, metalness: 0.84 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.12, metalness: 0.96 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;
  grp.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.014, 18), rimMat);
  rim.rotation.z = Math.PI * 0.5;
  grp.add(rim);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, width + 0.028, 16), capMat);
  cap.rotation.z = Math.PI * 0.5;
  grp.add(cap);

  return grp;
}

function extrudeCarProfile(points2D, width, mat, bevel = 0.07) {
  const shape = new THREE.Shape();
  shape.moveTo(points2D[0][0], points2D[0][1]);
  for (let i = 1; i < points2D.length; i++) shape.lineTo(points2D[i][0], points2D[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  // Center along Z, then rotate so profile X (rear->front) maps to local +Z (forward)!
  geo.translate(0, 0, -(width - bevel * 2) * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makePlateTexture(text) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f8f8f5';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('SK', 5, 48);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 38px monospace';
  ctx.fillText(text, 44, 46);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const VEHICLE_SPECS = [
  {
    id: 'skoda120',
    name: 'Škoda 120 GLS',
    year: 1978,
    plate: 'RS-120GL',
    paint: 0xc92519,
    topKmh: 152,
    accel: 13.5,
    baseHz: 56,
    isV8: false,
    wheelbase: 2.40,
    track: 1.50,
    length: 4.18,
    width: 1.62,
  },
  {
    id: 'tatra603',
    name: 'Tatra 603 V8',
    year: 1968,
    plate: 'RS-603V8',
    paint: 0x101318,
    topKmh: 178,
    accel: 15.8,
    baseHz: 42,
    isV8: true,
    wheelbase: 2.74,
    track: 1.68,
    length: 4.94,
    width: 1.84,
  },
  {
    id: 'taz1203',
    name: 'Škoda TAZ 1203',
    year: 1975,
    plate: 'RS-1203B',
    paint: 0x3b7eb0,
    topKmh: 118,
    accel: 9.8,
    baseHz: 48,
    isV8: false,
    wheelbase: 2.32,
    track: 1.60,
    length: 4.46,
    width: 1.78,
  },
  {
    id: 'lada1200',
    name: 'Lada 1200 (Žiguli)',
    year: 1973,
    plate: 'RS-2101L',
    paint: 0xdccaa0,
    topKmh: 144,
    accel: 12.6,
    baseHz: 54,
    isV8: false,
    wheelbase: 2.42,
    track: 1.50,
    length: 4.08,
    width: 1.61,
  },
];

export function buildVehicleModel(spec) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.paint,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x142230,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.7,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xebeff4,
    roughness: 0.10,
    metalness: 0.96,
    envMapIntensity: 1.5,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.78 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.85 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfffce8,
    emissive: new THREE.Color(0xfff1c4),
    emissiveIntensity: 0.45,
    roughness: 0.08,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xc81612,
    emissive: new THREE.Color(0xff1e16),
    emissiveIntensity: 0.22,
    roughness: 0.16,
  });
  const plateMat = new THREE.MeshStandardMaterial({ map: makePlateTexture(spec.plate), roughness: 0.5 });

  // Ground contact shadow plane right beneath tires
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.48, spec.length * 1.18),
    new THREE.MeshBasicMaterial({ map: CONTACT_SHADOW_TEX, transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  if (spec.id === 'skoda120') {
    // Smooth beveled lower body
    body.add(extrudeCarProfile([
      [-2.06, 0.34], [2.04, 0.34], [2.08, 0.62], [1.96, 0.82],
      [0.98, 0.88], [-1.20, 0.88], [-2.02, 0.80], [-2.08, 0.54],
    ], 1.58, paintMat, 0.07));
    // Greenhouse cabin + roof
    body.add(extrudeCarProfile([
      [-1.24, 0.84], [1.00, 0.84], [0.56, 1.38], [-0.82, 1.38],
    ], 1.34, glassMat, 0.04));
    body.add(extrudeCarProfile([
      [-0.86, 1.34], [0.58, 1.34], [0.52, 1.42], [-0.80, 1.42],
    ], 1.30, paintMat, 0.03));
    // Visible seats inside cabin
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.42, 0.9), interiorMat);
    seat.position.set(0, 0.96, -0.15);
    body.add(seat);
    // Front black GLS grille + 4 round chrome headlights
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 0.08), trimMat);
    grille.position.set(0, 0.64, 2.08);
    body.add(grille);
    for (const hx of [-0.54, -0.34, 0.34, 0.54]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 16), chromeMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(hx, 0.65, 2.11);
      body.add(ring);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.07, 16), headMat);
      lens.rotation.x = Math.PI * 0.5;
      lens.position.set(hx, 0.65, 2.12);
      body.add(lens);
    }
    // Chrome bumpers & side spears & mirrors
    for (const bz of [2.14, -2.14]) {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.11, 0.12), chromeMat);
      bmp.position.set(0, 0.44, bz);
      body.add(bmp);
    }
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.05), tailMat);
      tl.position.set(s * 0.52, 0.66, -2.09);
      body.add(tl);
      const spear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 3.6), chromeMat);
      spear.position.set(s * 0.80, 0.68, 0);
      body.add(spear);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), chromeMat);
      mir.position.set(s * 0.86, 0.96, 0.66);
      body.add(mir);
    }
  } else if (spec.id === 'tatra603') {
    // Sleek teardrop aerodynamic fastback body!
    body.add(extrudeCarProfile([
      [-2.44, 0.38], [2.42, 0.38], [2.48, 0.62], [2.22, 0.86],
      [1.15, 0.95], [-1.35, 0.95], [-2.22, 0.82], [-2.46, 0.56],
    ], 1.80, paintMat, 0.10));
    body.add(extrudeCarProfile([
      [-1.78, 0.88], [1.22, 0.88], [0.64, 1.44], [-0.94, 1.44],
    ], 1.48, glassMat, 0.06));
    body.add(extrudeCarProfile([
      [-1.08, 1.38], [0.66, 1.38], [0.54, 1.48], [-0.88, 1.48],
    ], 1.42, paintMat, 0.04));
    // Iconic Tatra 603 oval chrome nose + 4 recessed lamps!
    const oval = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.08), chromeMat);
    oval.position.set(0, 0.65, 2.47);
    body.add(oval);
    const ovalIn = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.18, 0.09), trimMat);
    ovalIn.position.set(0, 0.65, 2.48);
    body.add(ovalIn);
    for (const hx of [-0.36, -0.14, 0.14, 0.36]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16), headMat);
      l.rotation.x = Math.PI * 0.5;
      l.position.set(hx, 0.65, 2.52);
      body.add(l);
    }
    for (const bz of [2.52, -2.52]) {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.13, 0.14), chromeMat);
      bmp.position.set(0, 0.45, bz);
      body.add(bmp);
    }
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.07), tailMat);
      tl.position.set(s * 0.62, 0.72, -2.47);
      body.add(tl);
      const spear = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 4.15), chromeMat);
      spear.position.set(s * 0.91, 0.70, 0);
      body.add(spear);
    }
  } else if (spec.id === 'taz1203') {
    const roofWhite = new THREE.MeshPhysicalMaterial({ color: 0xf4f2eb, roughness: 0.28, clearcoat: 0.7 });
    body.add(extrudeCarProfile([
      [-2.20, 0.34], [2.18, 0.34], [2.24, 0.62], [2.22, 1.08], [-2.20, 1.08],
    ], 1.74, paintMat, 0.08));
    body.add(extrudeCarProfile([
      [-2.14, 1.06], [2.16, 1.06], [2.04, 1.66], [-2.08, 1.66],
    ], 1.62, glassMat, 0.05));
    body.add(extrudeCarProfile([
      [-2.12, 1.62], [2.06, 1.62], [1.96, 1.88], [-2.02, 1.88],
    ], 1.60, roofWhite, 0.06));
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.08), chromeMat);
    grille.position.set(0, 0.74, 2.24);
    body.add(grille);
    for (const hx of [-0.58, 0.58]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 16), chromeMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(hx, 0.74, 2.25);
      body.add(ring);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 16), headMat);
      l.rotation.x = Math.PI * 0.5;
      l.position.set(hx, 0.74, 2.26);
      body.add(l);
    }
    for (const bz of [2.28, -2.28]) {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 0.12), chromeMat);
      bmp.position.set(0, 0.44, bz);
      body.add(bmp);
    }
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.06), tailMat);
      tl.position.set(s * 0.68, 0.74, -2.22);
      body.add(tl);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 4.30), chromeMat);
      strip.position.set(s * 0.88, 1.04, 0);
      body.add(strip);
    }
  } else {
    // Lada 1200 / VAZ 2101 Žiguli
    body.add(extrudeCarProfile([
      [-2.02, 0.34], [2.02, 0.34], [2.06, 0.66], [1.98, 0.88],
      [0.94, 0.90], [-1.18, 0.90], [-2.00, 0.84], [-2.04, 0.56],
    ], 1.58, paintMat, 0.06));
    body.add(extrudeCarProfile([
      [-1.18, 0.86], [0.94, 0.86], [0.58, 1.42], [-0.84, 1.42],
    ], 1.36, glassMat, 0.04));
    body.add(extrudeCarProfile([
      [-0.86, 1.38], [0.60, 1.38], [0.56, 1.46], [-0.82, 1.46],
    ], 1.34, paintMat, 0.03));
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.26, 0.08), chromeMat);
    grille.position.set(0, 0.68, 2.05);
    body.add(grille);
    for (const hx of [-0.54, 0.54]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 16), headMat);
      l.rotation.x = Math.PI * 0.5;
      l.position.set(hx, 0.68, 2.09);
      body.add(l);
    }
    for (const bz of [2.11, -2.11]) {
      const bmp = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.11, 0.12), chromeMat);
      bmp.position.set(0, 0.44, bz);
      body.add(bmp);
    }
    for (const s of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), tailMat);
      tl.position.set(s * 0.54, 0.68, -2.05);
      body.add(tl);
    }
  }

  // Front & rear SK license plates
  const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.11), plateMat);
  fPlate.position.set(0, 0.34, spec.length * 0.5 + 0.07);
  body.add(fPlate);
  const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.11), plateMat);
  rPlate.position.set(0, 0.58, -spec.length * 0.5 - 0.06);
  rPlate.rotation.y = Math.PI;
  body.add(rPlate);

  // 4 Independent Spinning & Steering Wheels
  const wbHalf = spec.wheelbase * 0.5;
  const trHalf = spec.track * 0.5;
  const wheelPivots = [];
  const wheelMeshes = [];
  for (const [sx, sz, isFront] of [
    [-trHalf,  wbHalf, true],
    [ trHalf,  wbHalf, true],
    [-trHalf, -wbHalf, false],
    [ trHalf, -wbHalf, false],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.31, sz);
    const wm = makeWheelMesh(0.31, 0.21);
    pivot.add(wm);
    root.add(pivot);
    wheelPivots.push({ pivot, isFront });
    wheelMeshes.push(wm);
  }

  // Real Headlight SpotLight Beams (toggled with L / auto on at Night)
  const beamLight = new THREE.SpotLight(0xfff4d6, 0, 55, Math.PI * 0.28, 0.45, 1.5);
  beamLight.position.set(0, 0.78, spec.length * 0.48);
  const beamTarget = new THREE.Object3D();
  beamTarget.position.set(0, 0.1, spec.length * 0.5 + 22);
  root.add(beamLight);
  root.add(beamTarget);
  beamLight.target = beamTarget;

  return {
    spec,
    root,
    body,
    wheelPivots,
    wheelMeshes,
    headMat,
    tailMat,
    beamLight,
    // Dynamic driving state
    pos: new THREE.Vector3(),
    heading: 0,
    speed: 0, // m/s
    steerAngle: 0,
    wheelSpin: 0,
    headlightsOn: false,
    pitch: 0,
    roll: 0,
    setHeadlights(on) {
      this.headlightsOn = !!on;
      this.beamLight.intensity = on ? 65 : 0;
      this.headMat.emissiveIntensity = on ? 2.4 : 0.45;
    },
  };
}

/**
 * Articulated 3D Pedestrian Runner Character (Humenné Simulator style: red athletic tee, navy shorts, sneakers)
 * with smooth procedural arm/leg walking & sprinting swing animation!
 */
export function buildPedestrianCharacter() {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfb292, roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xcc2626, roughness: 0.80 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x1c2538, roughness: 0.84 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x261b12, roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.5 });

  // Ground contact shadow
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.85),
    new THREE.MeshBasicMaterial({ map: CONTACT_SHADOW_TEX, transparent: true, depthWrite: false })
  );
  sh.rotation.x = -Math.PI * 0.5;
  sh.position.y = 0.03;
  root.add(sh);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.88;
  root.add(pelvis);

  // Torso (red t-shirt)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), shirtMat);
  torso.position.y = 0.30;
  torso.castShadow = true;
  pelvis.add(torso);

  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.22), shortsMat);
  waist.position.y = 0.0;
  pelvis.add(waist);

  // Head + Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.1, 10), skinMat);
  neck.position.y = 0.60;
  pelvis.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), skinMat);
  head.position.y = 0.74;
  head.castShadow = true;
  pelvis.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 0.76, -0.015);
  pelvis.add(hair);

  // Articulated Arms
  const makeArm = (sx) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.27, 0.50, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.20, 10), shirtMat);
    sleeve.position.y = -0.10;
    sleeve.castShadow = true;
    piv.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.36, 10), skinMat);
    forearm.position.y = -0.36;
    forearm.castShadow = true;
    piv.add(forearm);
    pelvis.add(piv);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Articulated Legs
  const makeLeg = (sx) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.115, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.34, 10), shortsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    piv.add(thigh);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.052, 0.40, 10), skinMat);
    calf.position.y = -0.54;
    calf.castShadow = true;
    piv.add(calf);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.25), shoeMat);
    shoe.position.set(0, -0.78, 0.04);
    shoe.castShadow = true;
    piv.add(shoe);
    pelvis.add(piv);
    return piv;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  let phase = 0;

  return {
    root,
    pos: new THREE.Vector3(),
    heading: 0,
    vy: 0,
    jumpOffset: 0,
    animate(speed, dt) {
      if (speed > 0.2) {
        const freq = speed > 4.5 ? 11.5 : 7.8;
        phase += dt * freq;
        const amp = Math.min(0.75, speed * 0.12);
        legL.rotation.x = Math.sin(phase) * amp;
        legR.rotation.x = -Math.sin(phase) * amp;
        armL.rotation.x = -Math.sin(phase) * amp * 0.85;
        armR.rotation.x = Math.sin(phase) * amp * 0.85;
        pelvis.position.y = 0.88 + Math.abs(Math.sin(phase)) * 0.05;
      } else {
        legL.rotation.x *= 0.82;
        legR.rotation.x *= 0.82;
        armL.rotation.x *= 0.82;
        armR.rotation.x *= 0.82;
        pelvis.position.y = 0.88;
      }
    },
  };
}

/**
 * Spawns 12 ambient classic AI traffic cars cruising smoothly along Rimavská Sobota's main streets!
 */
export function createAmbientTraffic(scene, dem, trafficPaths) {
  const group = new THREE.Group();
  const colors = [0x3b6998, 0xb8382c, 0x2c6b4f, 0xd8c89c, 0x4b5563, 0xc77d2b];
  const agents = [];

  const usable = trafficPaths.filter((p) => p.length >= 6);
  const count = Math.min(12, usable.length);

  for (let i = 0; i < count; i++) {
    const path = usable[(i * 3) % usable.length];
    const baseSpec = VEHICLE_SPECS[i % VEHICLE_SPECS.length];
    const car = buildVehicleModel({
      ...baseSpec,
      paint: colors[i % colors.length],
      plate: `RS-${100 + i * 17}A`,
    });
    // Lighten AI shadow cost slightly
    car.beamLight.intensity = 0;
    group.add(car.root);
    agents.push({
      car,
      path,
      segIdx: Math.floor((i / Math.max(1, count)) * (path.length - 2)),
      t: 0,
      dir: i % 2 === 0 ? 1 : -1,
      speed: 7.5 + (i % 4) * 1.4,
    });
  }
  scene.add(group);

  function update(dt, playerPos, isNight) {
    for (const a of agents) {
      a.car.headMat.emissiveIntensity = isNight ? 2.2 : 0.4;
      a.car.tailMat.emissiveIntensity = isNight ? 1.4 : 0.22;

      const p0 = a.path[a.segIdx];
      const nextIdx = a.segIdx + a.dir;
      if (nextIdx < 0 || nextIdx >= a.path.length) {
        a.dir = -a.dir;
        continue;
      }
      const p1 = a.path[nextIdx];
      const segLen = Math.max(0.5, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]));
      const px = p0[0] + (p1[0] - p0[0]) * a.t;
      const pz = p0[1] + (p1[1] - p0[1]) * a.t;

      // Politely slow down if player is right in front
      const distPlayer = Math.hypot(px - playerPos.x, pz - playerPos.z);
      const effSpeed = distPlayer < 9.0 ? 0.0 : a.speed;
      a.t += (effSpeed * dt) / segLen;
      if (a.t >= 1.0) {
        a.t -= 1.0;
        a.segIdx = nextIdx;
      }

      // Offset slightly to right-hand Slovak driving lane (+1.9m right of centerline)
      const dx = (p1[0] - p0[0]) / segLen;
      const dz = (p1[1] - p0[1]) / segLen;
      const rx = -dz;
      const rz = dx;
      const wx = px + rx * 1.8;
      const wz = pz + rz * 1.8;
      const wy = dem.surfaceAt(wx, wz);

      a.car.root.position.set(wx, wy, wz);
      a.car.root.rotation.y = Math.atan2(dx, dz);
      a.car.wheelSpin += effSpeed * dt * 3.2;
      for (const wm of a.car.wheelMeshes) wm.rotation.x = a.car.wheelSpin;
    }
  }

  return { group, agents, update };
}
