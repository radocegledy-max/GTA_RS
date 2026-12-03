/**
 * Hand-crafted architectural Rimavská Sobota hero landmarks (Humenné Simulator standard):
 *  - Kostol sv. Jána Krstiteľa (smooth baroque plaster, polygonal apse, arched cathedral windows,
 *    buttresses with terracotta caps, pitched roof with dormers, clock dials, Lathe copper onion dome)
 *  - Hlavné námestie park lawns, granite curbs, animated stone fountain, benches, globe lamps
 *  - Reformovaný kostol, Čierny orol (with arched arcade), Gemersko-malohontské múzeum (with columns), Dom Kultúry
 */
import * as THREE from 'three';

function makeArchedWindow(width, height, depth, frameMat, glassMat) {
  const grp = new THREE.Group();
  const r = width * 0.5;
  const straightH = Math.max(0.2, height - r);

  // Outer white arch surround
  const outer = new THREE.Shape();
  const ow = r + 0.22;
  outer.moveTo(-ow, 0);
  outer.lineTo(ow, 0);
  outer.lineTo(ow, straightH);
  outer.absarc(0, straightH, ow, 0, Math.PI, false);
  outer.closePath();

  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth: depth, bevelEnabled: false, curveSegments: 14 });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  grp.add(frameMesh);

  // Recessed arched glass pane
  const inner = new THREE.Shape();
  inner.moveTo(-r, 0.14);
  inner.lineTo(r, 0.14);
  inner.lineTo(r, straightH);
  inner.absarc(0, straightH, r, 0, Math.PI, false);
  inner.closePath();

  const glassGeo = new THREE.ExtrudeGeometry(inner, { depth: depth + 0.05, bevelEnabled: false, curveSegments: 14 });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  grp.add(glassMesh);

  // Thin vertical & horizontal window mullions
  const vMul = new THREE.Mesh(new THREE.BoxGeometry(0.08, height - 0.16, depth + 0.08), frameMat);
  vMul.position.set(0, height * 0.5, (depth + 0.08) * 0.5);
  grp.add(vMul);
  const hMul = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, depth + 0.08), frameMat);
  hMul.position.set(0, straightH, (depth + 0.08) * 0.5);
  grp.add(hMul);

  // Stone sill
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

  // 12 hour marks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#1e2228';
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
  // Golden clock hands (14:15)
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

  // Gable triangle walls (+Z & -Z)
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

export function buildRimavskaSobotaLandmarks(scene, dem, mats) {
  const root = new THREE.Group();
  root.name = 'RS_Landmarks_Root';
  const colliders = [];
  const animatedFountainJets = [];
  const lampLights = [];

  const addBox = (parent, mat, x, y, z, sx, sy, sz, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // =========================================================================
  // 1. KOSTOL SV. JÁNA KRSTITEĽA (Hlavné námestie: -327.6, -100.8)
  // =========================================================================
  {
    const church = new THREE.Group();
    const kx = -327.6;
    const kz = -100.8;
    const ky = dem.heightAt(kx, kz);
    church.position.set(kx, ky, kz);
    church.rotation.y = 0.08;

    // Grey stone plinth + smooth pale yellow baroque nave
    addBox(church, mats.stonePlinth, 0, -0.6, 0, 16.6, 4.0, 30.6);
    addBox(church, mats.churchPlaster, 0, 7.2, 0, 16.0, 11.8, 30.0);
    addBox(church, mats.churchWhite, 0, 13.25, 0, 16.9, 0.55, 30.9);

    // Pitched terracotta gable roof + 4 charming roof dormers (Humenné Simulator detail!)
    const roof = makeGableRoof(16.0, 30.0, 6.4, mats.roofChurchTerra, mats.churchPlaster, 0.75);
    roof.position.y = 13.45;
    church.add(roof);

    for (const side of [-1, 1]) {
      for (const dz of [-6.5, 5.5]) {
        const dormer = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.3, 4), mats.roofSlate);
        dormer.position.set(side * 4.4, 16.9, dz);
        dormer.rotation.y = Math.PI * 0.25;
        church.add(dormer);
        addBox(church, mats.cathedralGlass, side * 4.9, 16.5, dz, 0.2, 0.65, 0.75, false);
      }
    }

    // Polygonal 5-sided Sanctuary Apse at North end (-Z)
    const apseGeo = new THREE.CylinderGeometry(5.6, 5.8, 10.6, 6);
    const apse = new THREE.Mesh(apseGeo, mats.churchPlaster);
    apse.position.set(0, 6.1, -16.8);
    apse.castShadow = true;
    apse.receiveShadow = true;
    church.add(apse);

    const apsePlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.95, 6.1, 2.2, 6), mats.stonePlinth);
    apsePlinth.position.set(0, 0.3, -16.8);
    church.add(apsePlinth);

    const apseRoof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 4.6, 6), mats.roofChurchTerra);
    apseRoof.position.set(0, 13.7, -16.8);
    apseRoof.castShadow = true;
    church.add(apseRoof);

    // Stepped white buttresses with terracotta caps + recessed arched cathedral windows!
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const zOff = -11.5 + i * 4.6;
        // Lower thick buttress base + upper tapered buttress + red terracotta cap
        addBox(church, mats.churchWhite, side * 8.35, 3.0, zOff, 0.95, 4.2, 0.95);
        addBox(church, mats.roofChurchTerra, side * 8.5, 5.2, zOff, 0.72, 0.3, 0.98);
        addBox(church, mats.churchWhite, side * 8.18, 8.9, zOff, 0.62, 7.2, 0.80);
        addBox(church, mats.roofChurchTerra, side * 8.22, 12.6, zOff, 0.76, 0.35, 0.92);

        if (i < 5) {
          const wz = zOff + 2.3;
          const win = makeArchedWindow(1.55, 5.2, 0.22, mats.churchWhite, mats.cathedralGlass);
          win.position.set(side * 7.92, 5.0, wz);
          win.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          church.add(win);
        }
      }
    }
    // Apse rear arched windows
    for (const ang of [-0.95, 0, 0.95]) {
      const win = makeArchedWindow(1.35, 4.5, 0.22, mats.churchWhite, mats.cathedralGlass);
      win.position.set(Math.sin(ang) * 5.3, 4.8, -16.8 - Math.cos(ang) * 5.3);
      win.rotation.y = Math.PI - ang;
      church.add(win);
    }

    // Baroque Bell Tower at South Front (+Z facing Hlavné námestie!)
    const tz = 15.2;
    addBox(church, mats.stonePlinth, 0, -0.3, tz, 8.0, 4.6, 8.0);
    addBox(church, mats.churchPlaster, 0, 15.4, tz, 7.4, 28.4, 7.4);
    for (const bh of [13.2, 21.6, 29.4]) {
      addBox(church, mats.churchWhite, 0, bh, tz, 8.15, 0.62, 8.15);
    }
    // Corner tower pilasters
    for (const sx of [-3.55, 3.55]) {
      for (const sz of [-3.55, 3.55]) {
        addBox(church, mats.churchWhite, sx, 15.4, tz + sz, 0.6, 28.2, 0.6, false);
      }
    }
    // 4 Real Tower Clock Dials!
    const clockMat = new THREE.MeshStandardMaterial({ map: makeClockDialTexture(), roughness: 0.45 });
    const clockGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.16, 24);
    for (const [cx, cz, ry, rx] of [
      [0, tz + 3.74, 0, Math.PI * 0.5],
      [0, tz - 3.74, Math.PI, Math.PI * 0.5],
      [3.74, tz, Math.PI * 0.5, Math.PI * 0.5],
      [-3.74, tz, -Math.PI * 0.5, Math.PI * 0.5],
    ]) {
      const clk = new THREE.Mesh(clockGeo, clockMat);
      clk.position.set(cx, 20.0, cz);
      clk.rotation.set(rx, 0, 0);
      if (ry !== 0) {
        clk.rotation.set(0, ry, 0);
        clk.rotateX(Math.PI * 0.5);
      }
      church.add(clk);
    }

    // 4 Arched Belfry Windows
    for (const [bx, bz, ry] of [
      [0, tz + 3.64, 0],
      [0, tz - 3.64, Math.PI],
      [3.64, tz, Math.PI * 0.5],
      [-3.64, tz, -Math.PI * 0.5],
    ]) {
      const bw = makeArchedWindow(1.75, 4.2, 0.24, mats.churchWhite, mats.cathedralGlass);
      bw.position.set(bx, 23.8, bz);
      bw.rotation.y = ry;
      church.add(bw);
    }

    // Grand South Entrance Portal + Stone Steps + Arched Oak Doors + Baroque Flanking Niches
    addBox(church, mats.stonePlinth, 0, 0.35, tz + 4.45, 5.2, 0.7, 1.9);
    addBox(church, mats.stonePlinth, 0, 0.65, tz + 4.10, 4.5, 0.35, 1.2);
    const doorPortal = makeArchedWindow(2.5, 4.3, 0.35, mats.churchWhite, mats.darkOak);
    doorPortal.position.set(0, 0.85, tz + 3.65);
    church.add(doorPortal);
    addBox(church, mats.churchWhite, 0, 5.55, tz + 3.85, 3.4, 0.32, 0.55);
    for (const sx of [-5.8, 5.8]) {
      const niche = makeArchedWindow(1.35, 3.8, 0.20, mats.churchWhite, mats.cathedralGlass);
      niche.position.set(sx, 4.8, 14.95);
      church.add(niche);
    }

    // Smooth Lathe-Sculpted Baroque Verdigris Copper Onion Dome + Lantern + Spire + Gold Cross!
    const domePts = [
      new THREE.Vector2(3.9, 0.0),
      new THREE.Vector2(4.4, 1.3),
      new THREE.Vector2(4.5, 2.7),
      new THREE.Vector2(3.6, 4.3),
      new THREE.Vector2(2.1, 5.6),
      new THREE.Vector2(1.75, 6.2),
    ];
    const onionDome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 28), mats.copperPatina);
    onionDome.position.set(0, 29.7, tz);
    onionDome.castShadow = true;
    church.add(onionDome);

    // White octagonal lantern cupola
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.6, 12), mats.churchWhite);
    lantern.position.set(0, 37.1, tz);
    lantern.castShadow = true;
    church.add(lantern);

    // Upper copper helmet + slender spire
    const spirePts = [
      new THREE.Vector2(2.05, 0.0),
      new THREE.Vector2(2.15, 0.9),
      new THREE.Vector2(1.25, 2.3),
      new THREE.Vector2(0.42, 4.4),
      new THREE.Vector2(0.08, 6.8),
    ];
    const spire = new THREE.Mesh(new THREE.LatheGeometry(spirePts, 20), mats.copperPatina);
    spire.position.set(0, 38.4, tz);
    spire.castShadow = true;
    church.add(spire);

    // Golden orb & baroque cross
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mats.goldCross);
    orb.position.set(0, 45.4, tz);
    church.add(orb);
    addBox(church, mats.goldCross, 0, 46.9, tz, 0.20, 2.7, 0.20);
    addBox(church, mats.goldCross, 0, 47.4, tz, 1.45, 0.20, 0.20);

    root.add(church);
    colliders.push({ minX: kx - 9.5, maxX: kx + 9.5, minZ: kz - 22.0, maxZ: kz + 20.5 });
  }

  // =========================================================================
  // 2. REFORMOVANÝ KOSTOL (-362.7, -14.8)
  // =========================================================================
  {
    const ref = new THREE.Group();
    const rx = -362.7;
    const rz = -14.8;
    const ry = dem.heightAt(rx, rz);
    ref.position.set(rx, ry, rz);
    ref.rotation.y = -0.06;

    addBox(ref, mats.stonePlinth, 0, -0.5, 0, 14.5, 3.6, 24.5);
    addBox(ref, mats.churchWhite, 0, 6.8, 0, 14.0, 11.4, 24.0);
    const roof = makeGableRoof(14.0, 24.0, 5.2, mats.roofSlate, mats.churchWhite, 0.65);
    roof.position.y = 12.5;
    ref.add(roof);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const w = makeArchedWindow(1.4, 4.4, 0.20, mats.stonePlinth, mats.cathedralGlass);
        w.position.set(side * 6.96, 4.6, -7.5 + i * 5.0);
        w.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        ref.add(w);
      }
    }
    addBox(ref, mats.churchWhite, 0, 13.8, -12.4, 6.2, 27.6, 6.2);
    const rSpire = new THREE.Mesh(new THREE.ConeGeometry(3.45, 13.5, 8), mats.copperPatina);
    rSpire.position.set(0, 34.3, -12.4);
    rSpire.castShadow = true;
    ref.add(rSpire);
    addBox(ref, mats.goldCross, 0, 41.8, -12.4, 0.18, 2.1, 0.18);

    root.add(ref);
    colliders.push({ minX: rx - 8.0, maxX: rx + 8.0, minZ: rz - 16.0, maxZ: rz + 13.0 });
  }

  // =========================================================================
  // 3. ČIERNY OROL (-400.4, -74.8) — Classicist Hlavné námestie Cultural House
  // =========================================================================
  {
    const co = new THREE.Group();
    const cx = -400.4;
    const cz = -74.8;
    const cy = dem.heightAt(cx, cz);
    co.position.set(cx, cy, cz);

    addBox(co, mats.stonePlinth, 0, -0.5, 0, 24.5, 3.6, 15.5);
    addBox(co, mats.museumOchre, 0, 5.8, 0, 24.0, 9.4, 15.0);
    addBox(co, mats.churchWhite, 0, 5.2, 0, 24.4, 0.35, 15.4);
    addBox(co, mats.churchWhite, 0, 10.65, 0, 24.8, 0.55, 15.8);

    const roof = makeGableRoof(15.0, 24.0, 4.4, mats.roofTerra, mats.museumOchre, 0.65);
    roof.position.y = 10.9;
    roof.rotation.y = Math.PI * 0.5;
    co.add(roof);

    // Arched windows & ground-floor arcade bays on East facade facing Hlavné námestie
    for (let i = 0; i < 4; i++) {
      const pz = -5.1 + i * 3.4;
      const arch = makeArchedWindow(1.9, 3.6, 0.24, mats.churchWhite, mats.cathedralGlass);
      arch.position.set(11.95, 1.0, pz);
      arch.rotation.y = Math.PI * 0.5;
      co.add(arch);

      const uw = makeArchedWindow(1.35, 2.5, 0.20, mats.churchWhite, mats.cathedralGlass);
      uw.position.set(11.95, 6.4, pz);
      uw.rotation.y = Math.PI * 0.5;
      co.add(uw);
    }
    for (let i = 0; i < 6; i++) {
      const px = -9.0 + i * 3.6;
      for (const sz of [-7.46, 7.46]) {
        const uw = makeArchedWindow(1.3, 2.5, 0.20, mats.churchWhite, mats.cathedralGlass);
        uw.position.set(px, 6.4, sz);
        uw.rotation.y = sz > 0 ? 0 : Math.PI;
        co.add(uw);
        const lw = makeArchedWindow(1.4, 2.7, 0.20, mats.churchWhite, mats.cathedralGlass);
        lw.position.set(px, 1.5, sz);
        lw.rotation.y = sz > 0 ? 0 : Math.PI;
        co.add(lw);
      }
    }

    root.add(co);
    colliders.push({ minX: cx - 12.6, maxX: cx + 12.6, minZ: cz - 8.2, maxZ: cz + 8.2 });
  }

  // =========================================================================
  // 4. GEMERSKO-MALOHONTSKÉ MÚZEUM (-255.0, 232.0)
  // =========================================================================
  {
    const gm = new THREE.Group();
    const mx = -255.0;
    const mz = 232.0;
    const my = dem.heightAt(mx, mz);
    gm.position.set(mx, my, mz);

    addBox(gm, mats.stonePlinth, 0, -0.6, 0, 36.6, 3.6, 15.6);
    addBox(gm, mats.museumOchre, 0, 5.8, 0, 36.0, 9.6, 15.0);
    addBox(gm, mats.churchWhite, 0, 10.75, 0, 36.9, 0.55, 15.9);
    const roof = makeGableRoof(15.0, 36.0, 4.5, mats.roofTerra, mats.museumOchre, 0.65);
    roof.position.y = 11.0;
    roof.rotation.y = Math.PI * 0.5;
    gm.add(roof);

    // 4 Fluted Classicist Front Portico Columns + Pediment
    for (let i = 0; i < 4; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 9.4, 16), mats.churchWhite);
      col.position.set(-4.5 + i * 3.0, 5.8, -8.1);
      col.castShadow = true;
      gm.add(col);
    }
    for (let i = 0; i < 8; i++) {
      const wx = -14.0 + i * 4.0;
      const w = makeArchedWindow(1.35, 2.7, 0.2, mats.churchWhite, mats.cathedralGlass);
      w.position.set(wx, 6.2, -7.45);
      w.rotation.y = Math.PI;
      gm.add(w);
    }

    root.add(gm);
    colliders.push({ minX: mx - 18.5, maxX: mx + 18.5, minZ: mz - 8.6, maxZ: mz + 8.2 });
  }

  // =========================================================================
  // 5. DOM KULTÚRY (-165.3, 102.0)
  // =========================================================================
  {
    const dk = new THREE.Group();
    const dx = -165.3;
    const dz = 102.0;
    const dy = dem.heightAt(dx, dz);
    dk.position.set(dx, dy, dz);

    addBox(dk, mats.modernTrav, 0, 3.6, 0, 42.0, 9.2, 28.0);
    addBox(dk, mats.cathedralGlass, 0, 3.8, -13.9, 36.0, 6.2, 0.5);
    addBox(dk, mats.modernTrav, 4.0, 11.2, 2.0, 24.0, 8.2, 20.0);
    addBox(dk, mats.roofSlate, 4.0, 15.5, 2.0, 24.8, 0.6, 20.8);

    root.add(dk);
    colliders.push({ minX: dx - 21.5, maxX: dx + 21.5, minZ: dz - 14.5, maxZ: dz + 14.5 });
  }

  // =========================================================================
  // 6. HLAVNÉ NÁMESTIE PARK LAWNS, HISTORIC FOUNTAIN, BENCHES & GLOBE LAMPS!
  // =========================================================================
  {
    // Two manicured green park lawn islands flanking Kostol sv. Jána Krstiteľa with granite edging
    const lawns = [
      { x: -356, z: -102, w: 18, d: 34 },
      { x: -305, z: -96,  w: 14, d: 36 },
      { x: -355, z: -48,  w: 16, d: 16 },
    ];
    for (const ln of lawns) {
      const ly = dem.heightAt(ln.x, ln.z) + 0.24;
      addBox(root, mats.sidewalk, ln.x, ly - 0.04, ln.z, ln.w + 0.7, 0.22, ln.d + 0.7, false);
      addBox(root, mats.parkLawn, ln.x, ly + 0.04, ln.z, ln.w, 0.14, ln.d, false);
    }

    // Historic Tiered Stone Fountain with Animated Water Jets at (-352, -73)
    const fx = -352.0;
    const fz = -73.0;
    const fy = dem.heightAt(fx, fz) + 0.14;
    const fGrp = new THREE.Group();
    fGrp.position.set(fx, fy, fz);

    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.0, 0.72, 24), mats.sidewalk);
    basinOuter.position.y = 0.36;
    basinOuter.castShadow = true;
    basinOuter.receiveShadow = true;
    fGrp.add(basinOuter);

    const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 0.15, 24), mats.waterRimava);
    basinWater.position.y = 0.66;
    fGrp.add(basinWater);

    const pedestalPts = [
      new THREE.Vector2(1.15, 0.0),
      new THREE.Vector2(0.85, 0.6),
      new THREE.Vector2(0.55, 1.4),
      new THREE.Vector2(1.55, 1.85),
      new THREE.Vector2(1.45, 2.05),
      new THREE.Vector2(0.45, 2.2),
      new THREE.Vector2(0.32, 3.2),
      new THREE.Vector2(0.85, 3.45),
      new THREE.Vector2(0.18, 3.9),
    ];
    const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedestalPts, 20), mats.churchWhite);
    pedestal.position.y = 0.55;
    pedestal.castShadow = true;
    fGrp.add(pedestal);

    // Sparkling water jets (fast glossy transparent — avoids double-scene transmission pass!)
    const jetMat = new THREE.MeshStandardMaterial({
      color: 0xd9f4ff,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.8, 8), jetMat);
      jet.position.set(Math.cos(a) * 0.75, 2.4, Math.sin(a) * 0.75);
      jet.rotation.z = -Math.cos(a) * 0.35;
      jet.rotation.x = Math.sin(a) * 0.35;
      fGrp.add(jet);
      animatedFountainJets.push({ mesh: jet, phase: i * 0.78 });
    }
    root.add(fGrp);
    colliders.push({ minX: fx - 4.0, maxX: fx + 4.0, minZ: fz - 4.0, maxZ: fz + 4.0 });

    // Slovak Wooden & Cast-Iron Park Benches on Hlavné námestie
    const benchSpots = [
      [-344, -77, 0.3], [-344, -69, 0.1], [-314, -78, -Math.PI * 0.5],
      [-314, -68, -Math.PI * 0.5], [-348, -56, 0.0], [-320, -56, 0.0],
      [-345, -92, Math.PI * 0.5], [-313, -92, -Math.PI * 0.5],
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

    // Ornate Historic Globe Lamps around Hlavné námestie (glow warmly at Golden Hour / Night!)
    const lampSpots = [
      [-344, -84], [-312, -84], [-344, -56], [-312, -56],
      [-362, -74], [-302, -74], [-344, -112], [-312, -112],
      [-328, -46], [-364, -96], [-302, -112],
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

  scene.add(root);

  function update(elapsed) {
    for (const j of animatedFountainJets) {
      const s = 0.88 + 0.18 * Math.sin(elapsed * 5.2 + j.phase);
      j.mesh.scale.set(1, s, 1);
    }
  }

  return { root, colliders, update, lampLights };
}
