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

function makeSignboard(text, subtext = '', bg = '#1e293b', fg = '#f8fafc', w = 7.2, h = 1.35) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 112;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 102);
  ctx.fillStyle = fg;
  ctx.font = 'bold 34px -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, subtext ? 42 : 56);
  if (subtext) {
    ctx.fillStyle = '#facc15';
    ctx.font = '600 20px -apple-system, sans-serif';
    ctx.fillText(subtext, 256, 80);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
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
  // 1. KOSTOL SV. JÁNA KRSTITEĽA — EXACT REAL OSM ORIENTATION (-61.3° SW -> NE!)
  //    Center: (-322.0, -104.5), Bell tower on SW facing Hlavné námestie, Apse on NE!
  // =========================================================================
  {
    const church = new THREE.Group();
    const kx = -322.0;
    const kz = -104.5;
    const ky = dem.heightAt(kx, kz);
    church.position.set(kx, ky, kz);
    // Exact real OSM axis vector (-21.6, +11.8) -> local +Z points SW (-X, +Z)!
    const churchRotY = Math.atan2(-21.6, 11.8);
    church.rotation.y = churchRotY;

    // Clean low limestone skirting (not a dark bunker wall!)
    addBox(church, mats.stonePlinth, 0, -0.4, 0, 15.6, 2.2, 29.5);
    addBox(church, mats.churchPlaster, 0, 7.0, 0, 15.2, 12.6, 29.0);
    addBox(church, mats.churchWhite, 0, 13.45, 0, 16.1, 0.55, 29.9);

    const roof = makeGableRoof(15.2, 29.0, 6.2, mats.roofChurchTerra, mats.churchPlaster, 0.75);
    roof.position.y = 13.65;
    church.add(roof);

    // Authentic baroque-classicist front gable (štítové priečelie) framing the bell tower on SW facade!
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-7.8, 0);
    gableShape.lineTo(7.8, 0);
    gableShape.lineTo(7.8, 1.0);
    gableShape.quadraticCurveTo(5.6, 3.8, 3.6, 5.6);
    gableShape.lineTo(-3.6, 5.6);
    gableShape.quadraticCurveTo(-5.6, 3.8, -7.8, 1.0);
    gableShape.closePath();
    const frontGable = new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.9, bevelEnabled: false }),
      mats.churchPlaster
    );
    frontGable.position.set(0, 13.4, 14.0);
    frontGable.castShadow = true;
    church.add(frontGable);
    for (const sx of [-7.3, 7.3]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mats.churchWhite);
      finial.position.set(sx, 14.8, 14.45);
      church.add(finial);
    }

    for (const side of [-1, 1]) {
      for (const dz of [-6.0, 5.5]) {
        const dormer = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.25, 4), mats.roofSlate);
        dormer.position.set(side * 4.2, 17.0, dz);
        dormer.rotation.y = Math.PI * 0.25;
        church.add(dormer);
      }
    }

    // Polygonal Sanctuary Apse at NE end (-Z)
    const apse = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.6, 11.2, 6), mats.churchPlaster);
    apse.position.set(0, 6.4, -16.2);
    apse.castShadow = true;
    apse.receiveShadow = true;
    church.add(apse);

    const apsePlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.8, 1.2, 6), mats.stonePlinth);
    apsePlinth.position.set(0, 0.3, -16.2);
    church.add(apsePlinth);

    const apseRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 4.5, 6), mats.roofChurchTerra);
    apseRoof.position.set(0, 13.8, -16.2);
    apseRoof.castShadow = true;
    church.add(apseRoof);

    // Classicist pilasters & tall arched windows along NW and SE sides
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const zOff = -11.0 + i * 4.4;
        addBox(church, mats.churchWhite, side * 7.82, 6.9, zOff, 0.56, 12.6, 0.72);
        addBox(church, mats.churchWhite, side * 7.90, 12.9, zOff, 0.68, 0.42, 0.88);
        if (i < 5) {
          const wz = zOff + 2.2;
          const win = makeArchedWindow(1.5, 5.1, 0.22, mats.churchWhite, mats.cathedralGlass);
          win.position.set(side * 7.52, 5.0, wz);
          win.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          church.add(win);
        }
      }
    }

    // Baroque-Classicist Bell Tower at SW front (+Z facing Hlavné námestie!)
    const tz = 14.8;
    addBox(church, mats.stonePlinth, 0, -0.2, tz, 7.6, 2.0, 7.6);
    addBox(church, mats.churchPlaster, 0, 15.2, tz, 7.2, 28.8, 7.2);
    // Authentic horizontal rusticated banding (horizontálne pásovanie) on lower half of tower!
    for (let bh = 2.4; bh <= 12.4; bh += 1.45) {
      addBox(church, mats.churchWhite, 0, bh, tz, 7.42, 0.16, 7.42, false);
    }
    for (const bh of [13.4, 21.6, 29.4]) {
      addBox(church, mats.churchWhite, 0, bh, tz, 8.0, 0.62, 8.0);
    }
    for (const sx of [-3.45, 3.45]) {
      for (const sz of [-3.45, 3.45]) {
        addBox(church, mats.churchWhite, sx, 21.4, tz + sz, 0.58, 16.0, 0.58, false);
      }
    }

    // 4 Real Tower Clock Dials + Curved Clock Cornice Pediments (korunná rímsa s terčíkom s hodinami!)
    const clockMat = new THREE.MeshStandardMaterial({ map: makeClockDialTexture(), roughness: 0.45 });
    const clockGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.16, 24);
    const crownArchGeo = new THREE.CylinderGeometry(1.55, 1.55, 0.35, 18, 1, false, 0, Math.PI);
    for (const [cx, cz, ry] of [
      [0, tz + 3.64, 0],
      [0, tz - 3.64, Math.PI],
      [3.64, tz, Math.PI * 0.5],
      [-3.64, tz, -Math.PI * 0.5],
    ]) {
      const clk = new THREE.Mesh(clockGeo, clockMat);
      clk.position.set(cx, 28.6, cz);
      clk.rotation.set(0, ry, 0);
      clk.rotateX(Math.PI * 0.5);
      church.add(clk);

      const arch = new THREE.Mesh(crownArchGeo, mats.churchWhite);
      arch.position.set(cx, 29.55, cz);
      arch.rotation.set(0, ry, 0);
      arch.rotateZ(Math.PI * 0.5);
      church.add(arch);
    }

    for (const [bx, bz, ry] of [
      [0, tz + 3.54, 0],
      [0, tz - 3.54, Math.PI],
      [3.54, tz, Math.PI * 0.5],
      [-3.54, tz, -Math.PI * 0.5],
    ]) {
      const bw = makeArchedWindow(1.7, 4.4, 0.24, mats.churchWhite, mats.cathedralGlass);
      bw.position.set(bx, 22.6, bz);
      bw.rotation.y = ry;
      church.add(bw);
    }

    // Grand Entrance Portal + Stone Steps + Flanking Classicist Windows
    addBox(church, mats.stonePlinth, 0, 0.25, tz + 4.25, 4.8, 0.5, 1.6);
    addBox(church, mats.stonePlinth, 0, 0.50, tz + 3.95, 4.1, 0.25, 1.0);
    const doorPortal = makeArchedWindow(2.4, 4.2, 0.34, mats.churchWhite, mats.darkOak);
    doorPortal.position.set(0, 0.70, tz + 3.55);
    church.add(doorPortal);
    addBox(church, mats.churchWhite, 0, 5.35, tz + 3.75, 3.4, 0.32, 0.52);
    for (const sx of [-5.5, 5.5]) {
      const niche = makeArchedWindow(1.3, 3.7, 0.2, mats.churchWhite, mats.cathedralGlass);
      niche.position.set(sx, 4.6, 14.45);
      church.add(niche);
    }

    // Smooth Baroque Copper Onion Dome (baroková helmica) + Lantern + Spire + Gold Cross
    const domePts = [
      new THREE.Vector2(3.8, 0.0),
      new THREE.Vector2(4.3, 1.3),
      new THREE.Vector2(4.4, 2.7),
      new THREE.Vector2(3.5, 4.3),
      new THREE.Vector2(2.0, 5.6),
      new THREE.Vector2(1.7, 6.2),
    ];
    const onionDome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 28), mats.copperPatina);
    onionDome.position.set(0, 29.8, tz);
    onionDome.castShadow = true;
    church.add(onionDome);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.5, 12), mats.churchWhite);
    lantern.position.set(0, 37.1, tz);
    lantern.castShadow = true;
    church.add(lantern);

    const spirePts = [
      new THREE.Vector2(2.0, 0.0),
      new THREE.Vector2(2.1, 0.9),
      new THREE.Vector2(1.2, 2.3),
      new THREE.Vector2(0.40, 4.4),
      new THREE.Vector2(0.08, 6.8),
    ];
    const spire = new THREE.Mesh(new THREE.LatheGeometry(spirePts, 20), mats.copperPatina);
    spire.position.set(0, 38.3, tz);
    spire.castShadow = true;
    church.add(spire);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), mats.goldCross);
    orb.position.set(0, 45.3, tz);
    church.add(orb);
    addBox(church, mats.goldCross, 0, 46.8, tz, 0.2, 2.6, 0.2);
    addBox(church, mats.goldCross, 0, 47.3, tz, 1.4, 0.2, 0.2);

    root.add(church);
    // Exact rotated polygon collider matching Kostol sv. Jána Krstiteľa's real SW->NE footprint!
    colliders.push({ type: 'obox', cx: kx, cz: kz, hw: 8.1, hd: 18.2, rotY: churchRotY });
  }

  // =========================================================================
  // 2. REFORMOVANÝ KOSTOL (1784) — EXACT REAL OSM ORIENTATION (-50.2°) + 4 CORNER TURRETS!
  // =========================================================================
  {
    const ref = new THREE.Group();
    const rx = -362.7;
    const rz = -14.8;
    const ry = dem.heightAt(rx, rz);
    ref.position.set(rx, ry, rz);
    const refRotY = Math.atan2(-16.8, 14.0);
    ref.rotation.y = refRotY;

    addBox(ref, mats.stonePlinth, 0, -0.3, 0, 14.4, 1.8, 24.4);
    addBox(ref, mats.churchWhite, 0, 6.8, 0, 14.0, 11.8, 24.0);
    const roof = makeGableRoof(14.0, 24.0, 5.2, mats.roofSlate, mats.churchWhite, 0.65);
    roof.position.y = 12.6;
    ref.add(roof);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const w = makeArchedWindow(1.4, 4.4, 0.20, mats.stonePlinth, mats.cathedralGlass);
        w.position.set(side * 6.96, 4.6, -7.5 + i * 5.0);
        w.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        ref.add(w);
      }
    }
    const rtz = -12.4;
    addBox(ref, mats.churchWhite, 0, 14.0, rtz, 6.2, 28.0, 6.2);
    for (const bh of [12.8, 20.5, 27.8]) {
      addBox(ref, mats.churchWhite, 0, bh, rtz, 6.8, 0.45, 6.8);
    }
    // Iconic 4 corner turrets/pinnacles (nárožné vežice) flanking the bell-shaped spire!
    for (const sx of [-2.8, 2.8]) {
      for (const sz of [-2.8, 2.8]) {
        const pinBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 2.6, 8), mats.churchWhite);
        pinBase.position.set(sx, 29.2, rtz + sz);
        ref.add(pinBase);
        const pinCap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.0, 8), mats.copperPatina);
        pinCap.position.set(sx, 32.0, rtz + sz);
        ref.add(pinCap);
      }
    }
    const rSpire = new THREE.Mesh(new THREE.ConeGeometry(3.35, 13.5, 8), mats.copperPatina);
    rSpire.position.set(0, 34.5, rtz);
    rSpire.castShadow = true;
    ref.add(rSpire);
    addBox(ref, mats.goldCross, 0, 42.0, rtz, 0.18, 2.1, 0.18);

    root.add(ref);
    // Exact rotated polygon collider leaving Svätoplukova street 100% open for driving!
    colliders.push({ type: 'obox', cx: rx, cz: rz, hw: 7.4, hd: 14.8, rotY: refRotY });
  }

  // =========================================================================
  // 3. GEMERSKO-MALOHONTSKÉ MÚZEUM (-255.0, 232.0)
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

    for (let i = 0; i < 4; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 9.4, 16), mats.churchWhite);
      col.position.set(-4.5 + i * 3.0, 5.8, -8.1);
      col.castShadow = true;
      gm.add(col);
    }
    const sign = makeSignboard('GEMERSKO-MALOHONTSKÉ MÚZEUM', 'Rimavská Sobota', '#1e293b', '#f8fafc', 9.0, 1.35);
    sign.position.set(0, 11.4, -8.2);
    sign.rotation.y = Math.PI;
    gm.add(sign);

    root.add(gm);
    colliders.push({ minX: mx - 18.5, maxX: mx + 18.5, minZ: mz - 8.6, maxZ: mz + 8.2 });
  }

  // =========================================================================
  // 4. DOM KULTÚRY (-165.3, 102.0)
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
    const sign = makeSignboard('DOM KULTÚRY', 'Rimavská Sobota', '#0f172a', '#f8fafc', 8.2, 1.35);
    sign.position.set(0, 7.6, -14.2);
    sign.rotation.y = Math.PI;
    dk.add(sign);

    root.add(dk);
    colliders.push({ minX: dx - 21.5, maxX: dx + 21.5, minZ: dz - 14.5, maxZ: dz + 14.5 });
  }

  // =========================================================================
  // 5. EXACT REAL BLUE CIRCULAR FOUNTAIN OF HLAVNÉ NÁMESTIE (-303.0, -84.0)
  //    Verified directly from satellite orthophoto right SE of Kostol sv. Jána Krstiteľa!
  // =========================================================================
  {
    const fx = -303.0;
    const fz = -84.0;
    const fy = dem.heightAt(fx, fz) + 0.14;
    const fGrp = new THREE.Group();
    fGrp.position.set(fx, fy, fz);

    const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.72, 28), mats.sidewalk);
    basinOuter.position.y = 0.36;
    basinOuter.castShadow = true;
    basinOuter.receiveShadow = true;
    fGrp.add(basinOuter);

    const basinWater = new THREE.Mesh(
      new THREE.CylinderGeometry(3.95, 3.95, 0.16, 28),
      new THREE.MeshPhysicalMaterial({ color: 0x1e88a8, roughness: 0.06, clearcoat: 1.0, envMapIntensity: 1.3 })
    );
    basinWater.position.y = 0.68;
    fGrp.add(basinWater);

    const pedestalPts = [
      new THREE.Vector2(1.2, 0.0),
      new THREE.Vector2(0.85, 0.6),
      new THREE.Vector2(0.55, 1.4),
      new THREE.Vector2(1.65, 1.85),
      new THREE.Vector2(1.55, 2.05),
      new THREE.Vector2(0.45, 2.2),
      new THREE.Vector2(0.32, 3.2),
      new THREE.Vector2(0.85, 3.45),
      new THREE.Vector2(0.18, 3.9),
    ];
    const pedestal = new THREE.Mesh(new THREE.LatheGeometry(pedestalPts, 20), mats.churchWhite);
    pedestal.position.y = 0.55;
    pedestal.castShadow = true;
    fGrp.add(pedestal);

    const jetMat = new THREE.MeshStandardMaterial({
      color: 0xd9f4ff,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.85, 8), jetMat);
      jet.position.set(Math.cos(a) * 0.8, 2.4, Math.sin(a) * 0.8);
      jet.rotation.z = -Math.cos(a) * 0.35;
      jet.rotation.x = Math.sin(a) * 0.35;
      fGrp.add(jet);
      animatedFountainJets.push({ mesh: jet, phase: i * 0.78 });
    }
    root.add(fGrp);
    colliders.push({ type: 'circle', x: fx, z: fz, r: 4.55 });

    // Pomník Sándora Petőfiho — classic granite pedestal & bronze monument on Hlavné námestie park lawn!
    {
      const px = -332.0, pz = -72.0;
      const py = dem.heightAt(px, pz) + 0.16;
      const mon = new THREE.Group();
      mon.position.set(px, py, pz);
      mon.rotation.y = 2.45;
      addBox(mon, mats.stonePlinth, 0, 0.25, 0, 2.2, 0.5, 2.2);
      addBox(mon, mats.churchWhite, 0, 1.4, 0, 1.35, 1.8, 1.35);
      addBox(mon, mats.churchWhite, 0, 2.4, 0, 1.55, 0.22, 1.55);
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b443c, roughness: 0.42, metalness: 0.65 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.45, 12), bronzeMat);
      torso.position.y = 3.25;
      torso.castShadow = true;
      mon.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bronzeMat);
      head.position.y = 4.18;
      mon.add(head);
      root.add(mon);
      colliders.push({ type: 'circle', x: px, z: pz, r: 1.25 });
    }

    // Authentic 3D Classicist Pediments, Balcony, Attic Urns & Flush Slovak Plaques
    // aligned to the EXACT OSM front walls facing Hlavné námestie!
    const makeCoatOfArms = () => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#f2ead4';
      ctx.fillRect(0, 0, 256, 128);
      // Silver shield with black eagle of Rimavská Sobota (erb mesta)
      ctx.fillStyle = '#e5e7eb';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(96, 18); ctx.lineTo(160, 18); ctx.lineTo(160, 74);
      ctx.quadraticCurveTo(128, 114, 96, 74); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(128, 30); ctx.lineTo(148, 52); ctx.lineTo(138, 66);
      ctx.lineTo(128, 86); ctx.lineTo(118, 66); ctx.lineTo(108, 52); ctx.closePath();
      ctx.fill();
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
    };

    const civicFacades = [
      // #1999/#2176 Mestský úrad / Radnica (1801) — triangular tympanum pediment with town coat-of-arms flush on NE square facade
      { text: 'MESTSKÝ ÚRAD • RADNICA', sub: 'Hlavné námestie • Rimavská Sobota', x: -290.7, z: -131.25, rot: -0.851, h: 7.9, style: 'pediment' },
      // #2178 Hotel Tatra — neoclassical 3-bay attic parapet
      { text: 'HOTEL TATRA', sub: 'Hlavné námestie • Rimavská Sobota', x: -251.7, z: -87.0, rot: -0.853, h: 9.4, style: 'attic' },
      // #2169 Knižnica Mateja Hrebendu (Župný dom Malohontu) — baroque-classicist attic with decorative stone urns
      { text: 'KNIŽNICA MATEJA HREBENDU', sub: 'Župný dom Malohontu • Hlavné námestie', x: -267.2, z: -45.3, rot: -2.461, h: 9.2, style: 'urns' },
      // #2189 Reduta / Čierny orol — classicist 4-bay risalit with wrought-iron central balcony
      { text: 'ČIERNY OROL • REDUTA', sub: 'Historický kultúrny dom', x: -378.5, z: -60.0, rot: 2.283, h: 9.2, style: 'balcony' },
      // #4497 Katolícka fara
      { text: 'RÍMSKOKATOLÍCKA FARA', sub: 'Hlavné námestie', x: -348.9, z: -148.8, rot: 0.706, h: 8.6, style: 'plaque' },
    ];
    const coatMat = makeCoatOfArms();
    for (const f of civicFacades) {
      const grp = new THREE.Group();
      const gy = dem.heightAt(f.x, f.z);
      // Offset +0.35m outward along wall normal so ornaments sit cleanly flush on the OSM facade
      grp.position.set(f.x + Math.sin(f.rot) * 0.35, gy, f.z + Math.cos(f.rot) * 0.35);
      grp.rotation.y = f.rot;

      // Flush Slovak civic signboard above ground-floor portal
      const sb = makeSignboard(f.text, f.sub, '#172030', '#ffffff', 6.8, 1.15);
      sb.position.set(0, 4.1, 0.12);
      grp.add(sb);

      if (f.style === 'pediment') {
        // Triangular tympanum pediment + pilasters + Rimavská Sobota coat-of-arms
        for (const px of [-3.8, -1.3, 1.3, 3.8]) addBox(grp, mats.churchWhite, px, f.h * 0.55, 0.0, 0.38, f.h * 0.85, 0.35, false);
        addBox(grp, mats.churchWhite, 0, f.h + 0.1, 0.1, 8.6, 0.35, 0.65, false);
        const tri = new THREE.Shape();
        tri.moveTo(-4.3, 0); tri.lineTo(4.3, 0); tri.lineTo(0, 2.2); tri.closePath();
        const pedMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.45, bevelEnabled: false }), mats.churchWhite);
        pedMesh.position.set(0, f.h + 0.25, -0.15);
        grp.add(pedMesh);
        const crest = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), coatMat);
        crest.position.set(0, f.h + 1.0, 0.33);
        grp.add(crest);
      } else if (f.style === 'urns') {
        // Župný dom baroque attic parapet with 4 classicist urns/vases
        addBox(grp, mats.churchWhite, 0, f.h + 0.65, 0.05, 8.0, 1.2, 0.45, false);
        for (const ux of [-3.4, -1.2, 1.2, 3.4]) {
          const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.72, 10), mats.churchWhite);
          urn.position.set(ux, f.h + 1.6, 0.05);
          grp.add(urn);
        }
      } else if (f.style === 'attic') {
        // Hotel Tatra neoclassical attic + pilasters
        for (const px of [-4.2, -1.4, 1.4, 4.2]) addBox(grp, mats.churchWhite, px, f.h * 0.55, 0.0, 0.40, f.h * 0.88, 0.35, false);
        addBox(grp, mats.churchWhite, 0, f.h + 0.75, 0.05, 9.2, 1.35, 0.45, false);
      } else if (f.style === 'balcony') {
        // Reduta / Čierny orol classicist balcony with wrought-iron balustrade
        addBox(grp, mats.churchWhite, 0, 4.85, 0.65, 5.2, 0.28, 1.25, false);
        addBox(grp, mats.streetPole, 0, 5.55, 1.22, 5.1, 0.08, 0.08, false);
        for (let bx = -2.4; bx <= 2.45; bx += 0.48) {
          addBox(grp, mats.streetPole, bx, 5.25, 1.22, 0.06, 0.65, 0.06, false);
        }
      }
      root.add(grp);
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

  scene.add(root);

  function update(elapsed) {
    for (const j of animatedFountainJets) {
      const s = 0.88 + 0.18 * Math.sin(elapsed * 5.2 + j.phase);
      j.mesh.scale.set(1, s, 1);
    }
  }

  return { root, colliders, update, lampLights };
}
