import * as THREE from 'three';
import { createPlateMaterial } from './pbr-materials.js';

export const VEHICLE_SPECS = [
  {
    id: 'skoda120',
    name: 'Škoda 120 GLS',
    shortName: 'Škoda 120',
    year: 1980,
    plate: 'RS-120GL',
    engine: '1.2 OHV (motor vzadu)',
    color: '#d99e26',
    swatch: '#d99e26',
    length: 4.2,
    width: 1.66,
    maxSpeed: 38,
    accel: 19.5,
    brake: 30,
    turnSpeed: 2.55,
    driftGrip: 0.93,
    pitchBase: 78,
    pitchRange: 145,
    hornFreq: [420, 525],
  },
  {
    id: 'tatra603',
    name: 'Tatra 603',
    shortName: 'Tatra 603',
    year: 1968,
    plate: 'RS-603V8',
    engine: '2.5 V8 vzduchom chladený',
    color: '#191d26',
    swatch: '#191d26',
    length: 5.05,
    width: 1.9,
    maxSpeed: 46,
    accel: 22.5,
    brake: 28,
    turnSpeed: 2.2,
    driftGrip: 0.91,
    pitchBase: 48,
    pitchRange: 96,
    hornFreq: [310, 390],
  },
  {
    id: 'taz1203',
    name: 'Škoda TAZ 1203',
    shortName: 'TAZ 1203',
    year: 1982,
    plate: 'RS-1203A',
    engine: '1.4 Trnava Van',
    color: '#2e6ea6',
    swatch: '#2e6ea6',
    length: 4.55,
    width: 1.84,
    maxSpeed: 32,
    accel: 15.0,
    brake: 25,
    turnSpeed: 2.05,
    driftGrip: 0.94,
    pitchBase: 64,
    pitchRange: 105,
    hornFreq: [350, 440],
  },
  {
    id: 'lada1200',
    name: 'Lada 1200 (VAZ 2101)',
    shortName: 'Lada 1200',
    year: 1976,
    plate: 'RS-2101L',
    engine: '1.2 Žiguli (RWD)',
    color: '#ba242b',
    swatch: '#ba242b',
    length: 4.12,
    width: 1.65,
    maxSpeed: 40,
    accel: 21.0,
    brake: 29,
    turnSpeed: 2.68,
    driftGrip: 0.9,
    pitchBase: 72,
    pitchRange: 138,
    hornFreq: [460, 560],
  },
];

// Shared glossy vehicle materials
const chromeMat = new THREE.MeshStandardMaterial({ color: '#e6ecf2', metalness: 0.92, roughness: 0.14 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: '#1b1e24', metalness: 0.2, roughness: 0.65 });
const glassMat = new THREE.MeshPhysicalMaterial({
  color: '#111a26',
  metalness: 0.15,
  roughness: 0.06,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  reflectivity: 1.0,
});
const headlightMat = new THREE.MeshStandardMaterial({
  color: '#fff9e6',
  emissive: '#ffe9a8',
  emissiveIntensity: 1.3,
  roughness: 0.1,
});
const taillightMat = new THREE.MeshStandardMaterial({
  color: '#d91c1c',
  emissive: '#ff1f1f',
  emissiveIntensity: 1.1,
  roughness: 0.2,
});
const tireMat = new THREE.MeshStandardMaterial({ color: '#1a1c20', roughness: 0.85, metalness: 0.05 });
const rimMat = new THREE.MeshStandardMaterial({ color: '#cfd6df', metalness: 0.85, roughness: 0.22 });

function createWheel(radius = 0.34, width = 0.24) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;
  spin.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 16), rimMat);
  rim.rotation.z = Math.PI * 0.5;
  spin.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, width + 0.04, 12), chromeMat);
  hub.rotation.z = Math.PI * 0.5;
  spin.add(hub);

  // Subtle lug-nut spokes so wheel rotation is clearly visible!
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, radius * 0.95, 0.045), darkTrimMat);
    sp.rotation.x = (i * Math.PI) / 4;
    spin.add(sp);
  }

  return { pivot, spin };
}

// Extrude a smooth 2D side-view silhouette (Z = forward, Y = up) along car width X with smooth bevels!
function extrudeSideProfile(pointsZY, width, material, bevel = 0.09) {
  const shape = new THREE.Shape();
  shape.moveTo(pointsZY[0][0], pointsZY[0][1]);
  for (let i = 1; i < pointsZY.length; i++) {
    shape.lineTo(pointsZY[i][0], pointsZY[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.72,
    bevelSegments: 3,
    curveSegments: 12,
  });
  // ExtrudeGeometry builds in XY and extrudes along +Z.
  // Rotate Y by -PI/2 so shape X -> +Z (forward), shape Y -> +Y (up), extrude Z -> -X!
  geo.translate(0, 0, -(width - bevel * 2) * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createDetailedCarMesh(spec, paintOverride = null, isVB = false) {
  const root = new THREE.Group();
  const bodyColor = isVB ? '#efc018' : (paintOverride || spec.color);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    metalness: 0.22,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });
  const whitePaintMat = new THREE.MeshPhysicalMaterial({
    color: '#f2f1e8',
    metalness: 0.14,
    roughness: 0.2,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });

  const body = new THREE.Group();
  root.add(body);

  let wheelbaseF = 1.32, wheelbaseR = -1.28, halfTrack = 0.78;
  const plateMat = createPlateMaterial(isVB ? 'VB-158RS' : spec.plate);

  if (spec.id === 'skoda120') {
    // ŠKODA 120 GLS — smooth beveled Czechoslovak wedge sedan with crisp reflective windshields!
    const lowerProfile = [
      [-2.06, 0.34], [2.08, 0.34], [2.1, 0.72], [1.96, 0.88],
      [-2.02, 0.88], [-2.08, 0.72],
    ];
    body.add(extrudeSideProfile(lowerProfile, 1.56, paintMat, 0.08));

    // Sloped glossy reflective greenhouse glass (clearly visible front, rear, and sides!)
    const glassProfile = [
      [0.92, 0.86], [0.56, 1.38], [-0.82, 1.39], [-1.22, 0.86],
    ];
    body.add(extrudeSideProfile(glassProfile, 1.44, glassMat, 0.03));

    // Roof cap & crisp A/C pillars
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.09, 1.4), isVB ? whitePaintMat : paintMat);
    roof.position.set(0, 1.4, -0.13);
    roof.castShadow = true;
    body.add(roof);
    for (const sx of [-0.69, 0.69]) {
      const pA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.09), paintMat);
      pA.position.set(sx, 1.12, 0.7); pA.rotation.x = -0.52; body.add(pA);
      const pC = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.14), paintMat);
      pC.position.set(sx, 1.12, -0.98); pC.rotation.x = 0.52; body.add(pC);
    }

    // Black GLS quad-lamp grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 0.08), darkTrimMat);
    grille.position.set(0, 0.62, 2.09);
    body.add(grille);
    for (const hx of [-0.56, -0.34, 0.34, 0.56]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14), headlightMat);
      hl.rotation.x = Math.PI * 0.5;
      hl.position.set(hx, 0.62, 2.12);
      body.add(hl);
    }

    // Rear engine cooling louvers on back deck!
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.03, 0.36), darkTrimMat);
    louver.position.set(0, 0.93, -1.62);
    body.add(louver);

    // Chrome bumpers + Škoda horizontal taillights + SK plate
    for (const bz of [2.19, -2.18]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.12), chromeMat);
      b.position.set(0, 0.38, bz);
      body.add(b);
    }
    for (const tx of [-0.54, 0.54]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), taillightMat);
      tl.position.set(tx, 0.64, -2.15);
      body.add(tl);
    }
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
    rPlate.position.set(0, 0.58, -2.17);
    rPlate.rotation.y = Math.PI;
    body.add(rPlate);

  } else if (spec.id === 'tatra603') {
    // TATRA 603 — aerodynamic teardrop fastback V8 + TRIPLE HEADLIGHTS + DORSAL FIN!
    wheelbaseF = 1.52; wheelbaseR = -1.48; halfTrack = 0.86;
    paintMat.color.set('#282e3b');
    paintMat.metalness = 0.38;
    paintMat.roughness = 0.16;
    const lowerProfile = [
      [-2.48, 0.34], [2.46, 0.34], [2.56, 0.62], [2.32, 0.92],
      [-2.28, 0.88], [-2.52, 0.64],
    ];
    body.add(extrudeSideProfile(lowerProfile, 1.78, paintMat, 0.14));

    const glassProfile = [
      [1.16, 0.88], [0.58, 1.46], [-0.45, 1.48], [-1.35, 1.22], [-1.82, 0.88],
    ];
    body.add(extrudeSideProfile(glassProfile, 1.58, glassMat, 0.04));

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 1.12), paintMat);
    roof.position.set(0, 1.49, 0.06);
    roof.castShadow = true;
    body.add(roof);

    // Signature central dorsal fin on rear fastback!
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 1.15), chromeMat);
    fin.position.set(0, 1.22, -1.42);
    fin.rotation.x = 0.34;
    body.add(fin);

    // Sweeping chrome side beltline trim
    for (const sx of [-0.9, 0.9]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 4.4), chromeMat);
      trim.position.set(sx, 0.72, 0);
      body.add(trim);
    }

    // LEGENDARY TRIPLE CENTRAL HEADLIGHTS ("Trojoká Tatra 603")!
    const mask = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.08), chromeMat);
    mask.position.set(0, 0.62, 2.63);
    body.add(mask);
    for (const hx of [-0.34, 0, 0.34]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 14), headlightMat);
      hl.rotation.x = Math.PI * 0.5;
      hl.position.set(hx, 0.62, 2.66);
      body.add(hl);
    }

    // Heavy chrome bumpers + teardrop vertical taillights + plate
    for (const bz of [2.68, -2.65]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.15, 0.14), chromeMat);
      b.position.set(0, 0.38, bz);
      body.add(b);
    }
    for (const tx of [-0.66, 0.66]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.08), taillightMat);
      tl.position.set(tx, 0.66, -2.6);
      body.add(tl);
    }
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.14), plateMat);
    rPlate.position.set(0, 0.56, -2.63);
    rPlate.rotation.y = Math.PI;
    body.add(rPlate);

  } else if (spec.id === 'taz1203') {
    // ŠKODA TAZ 1203 — iconic rounded two-tone Trnava cab-over van + roof rack!
    wheelbaseF = 1.38; wheelbaseR = -1.32; halfTrack = 0.84;
    const lowerProfile = [
      [-2.24, 0.36], [2.24, 0.36], [2.28, 1.08], [-2.26, 1.08],
    ];
    body.add(extrudeSideProfile(lowerProfile, 1.74, paintMat, 0.09));

    // Panoramic van windows belt (clearly visible front, back, sides!)
    const vanGlass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, 4.32), glassMat);
    vanGlass.position.set(0, 1.4, 0);
    vanGlass.castShadow = true;
    body.add(vanGlass);

    // Ivory roof cap & corner pillars
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.2, 4.36), whitePaintMat);
    roof.position.set(0, 1.8, 0);
    roof.castShadow = true;
    body.add(roof);
    for (const sx of [-0.82, 0.82]) {
      for (const pz of [-2.12, -0.7, 0.7, 2.12]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.14), whitePaintMat);
        pil.position.set(sx, 1.4, pz);
        body.add(pil);
      }
    }

    // Tubular chrome roof rack ("záhradka") + wooden cargo crate
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 2.75), chromeMat);
    rack.position.set(0, 1.96, -0.35);
    body.add(rack);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.34, 1.15),
      new THREE.MeshStandardMaterial({ color: '#9c7143', roughness: 0.85 })
    );
    crate.position.set(-0.22, 2.14, -0.45);
    crate.castShadow = true;
    body.add(crate);

    // Classic flat-nose round headlights & chrome bumpers
    for (const hx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), headlightMat);
      hl.rotation.x = Math.PI * 0.5;
      hl.position.set(hx, 0.76, 2.28);
      body.add(hl);
    }
    for (const bz of [2.32, -2.3]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 0.12), chromeMat);
      b.position.set(0, 0.4, bz);
      body.add(b);
    }
    for (const tx of [-0.68, 0.68]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.05), taillightMat);
      tl.position.set(tx, 0.72, -2.27);
      body.add(tl);
    }
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.14), plateMat);
    rPlate.position.set(0, 0.6, -2.29);
    rPlate.rotation.y = Math.PI;
    body.add(rPlate);

  } else {
    // LADA 1200 (VAZ 2101 Žiguli) — crisp Italian-derived 3-box sedan + visible glass + chrome overriders!
    const lowerProfile = [
      [-2.04, 0.34], [2.04, 0.34], [2.06, 0.86], [-2.02, 0.86],
    ];
    body.add(extrudeSideProfile(lowerProfile, 1.56, paintMat, 0.07));

    const glassProfile = [
      [0.86, 0.85], [0.54, 1.42], [-0.84, 1.42], [-1.14, 0.85],
    ];
    body.add(extrudeSideProfile(glassProfile, 1.44, glassMat, 0.02));

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.09, 1.42), isVB ? whitePaintMat : paintMat);
    roof.position.set(0, 1.45, -0.14);
    roof.castShadow = true;
    body.add(roof);
    for (const sx of [-0.69, 0.69]) {
      const pA = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.08), paintMat);
      pA.position.set(sx, 1.14, 0.68); pA.rotation.x = -0.45; body.add(pA);
      const pC = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.14), paintMat);
      pC.position.set(sx, 1.14, -0.96); pC.rotation.x = 0.45; body.add(pC);
    }

    // Full-width chrome Lada grille + twin round lamps
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.06), chromeMat);
    grille.position.set(0, 0.62, 2.06);
    body.add(grille);
    for (const hx of [-0.58, 0.58]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), headlightMat);
      hl.rotation.x = Math.PI * 0.5;
      hl.position.set(hx, 0.62, 2.09);
      body.add(hl);
    }

    // Chrome bumpers + SIGNATURE VERTICAL OVERRIDERS ("kly" VAZ 2101!)
    for (const bz of [2.12, -2.1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.12), chromeMat);
      b.position.set(0, 0.38, bz);
      body.add(b);
      for (const kx of [-0.46, 0.46]) {
        const k = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.1), chromeMat);
        k.position.set(kx, 0.42, bz + (bz > 0 ? 0.04 : -0.04));
        body.add(k);
      }
    }
    for (const tx of [-0.56, 0.56]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.05), taillightMat);
      tl.position.set(tx, 0.62, -2.06);
      body.add(tl);
    }
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
    rPlate.position.set(0, 0.56, -2.08);
    rPlate.rotation.y = Math.PI;
    body.add(rPlate);
  }

  // VB (Verejná bezpečnosť) white doors + flashing blue lightbar
  let beaconMesh = null;
  if (isVB) {
    const doors = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.44, 1.72), whitePaintMat);
    doors.position.set(0, 0.62, -0.05);
    body.add(doors);
    beaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: '#1d75ff', emissive: '#1d75ff', emissiveIntensity: 2.2 })
    );
    beaconMesh.position.set(0, 1.6, -0.1);
    body.add(beaconMesh);
  }

  // 4 Animated High-Detail 3D Wheels
  const wheels = [
    { pos: [-halfTrack, 0.34, wheelbaseF], front: true },
    { pos: [halfTrack, 0.34, wheelbaseF], front: true },
    { pos: [-halfTrack, 0.34, wheelbaseR], front: false },
    { pos: [halfTrack, 0.34, wheelbaseR], front: false },
  ].map((w) => {
    const obj = createWheel(0.34, 0.24);
    obj.pivot.position.set(...w.pos);
    root.add(obj.pivot);
    return { ...obj, front: w.front };
  });

  // Real dynamic Three.js headlight SpotLight (illuminates real asphalt at sunset/night!)
  const headLight = new THREE.SpotLight('#fff3d1', 0, 58, Math.PI * 0.26, 0.55, 1.3);
  headLight.position.set(0, 0.85, spec.length * 0.48);
  const headTarget = new THREE.Object3D();
  headTarget.position.set(0, 0.1, spec.length * 0.48 + 24);
  root.add(headLight);
  root.add(headTarget);
  headLight.target = headTarget;

  return { root, body, wheels, headLight, beaconMesh };
}

// Articulated 3D On-Foot Runner (matching red shirt + shorts + realistic cast shadow!)
export function createOnFootCharacter() {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: '#e6b89c', roughness: 0.7 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#c4242b', roughness: 0.8 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: '#262b33', roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.75 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), shirtMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), skinMat);
  head.position.y = 1.64;
  head.castShadow = true;
  g.add(head);

  const mkLimb = (w, h, d, mat, px, py) => {
    const piv = new THREE.Group();
    piv.position.set(px, py, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.y = -h * 0.5;
    m.castShadow = true;
    piv.add(m);
    g.add(piv);
    return piv;
  };

  const legL = mkLimb(0.16, 0.78, 0.18, shortsMat, -0.13, 0.86);
  const legR = mkLimb(0.16, 0.78, 0.18, shortsMat, 0.13, 0.86);
  const armL = mkLimb(0.12, 0.56, 0.12, skinMat, -0.31, 1.42);
  const armR = mkLimb(0.12, 0.56, 0.12, skinMat, 0.31, 1.42);

  return { group: g, legL, legR, armL, armR };
}
