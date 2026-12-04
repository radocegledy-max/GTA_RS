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
  cv.width = 768;
  cv.height = 160;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 160);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 8;
  ctx.strokeRect(7, 7, 754, 146);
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

    // Grand Entrance Portal + Deeply Anchored Stone Steps (zero floating on sloping square!) + Flanking Classicist Windows
    addBox(church, mats.stonePlinth, 0, -0.45, tz + 4.25, 5.0, 1.9, 1.8);
    addBox(church, mats.stonePlinth, 0, 0.28, tz + 3.95, 4.2, 0.72, 1.1);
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
  // 2. REFORMOVANÝ KOSTOL (1784) — MATCHED 1:1 TO CECO'S DRONE PHOTO!
  //    Bright terracotta roof, peach-cream plaster w/ white trim, BLACK neo-Gothic spire + 4 black corner pinnacles + Ferenczy Mausoleum!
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
    addBox(ref, mats.churchPlaster, 0, 6.8, 0, 14.0, 11.8, 24.0);
    addBox(ref, mats.churchWhite, 0, 12.6, 0, 14.6, 0.45, 24.6);
    // Bright orange-red terracotta pitched roof (exact match to drone photo!)
    const roof = makeGableRoof(14.0, 24.0, 6.2, mats.roofChurchTerra, mats.churchPlaster, 0.65);
    roof.position.y = 12.7;
    ref.add(roof);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const w = makeArchedWindow(1.4, 4.4, 0.20, mats.churchWhite, mats.cathedralGlass);
        w.position.set(side * 6.96, 4.6, -7.5 + i * 5.0);
        w.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        ref.add(w);
      }
    }

    // Tall slender tower facing NE onto Hlavné námestie
    const rtz = -12.4;
    addBox(ref, mats.churchPlaster, 0, 14.2, rtz, 6.4, 28.4, 6.4);
    // Crisp white corner trim pilasters & horizontal cornices
    for (const sx of [-3.1, 3.1]) {
      for (const sz of [-3.1, 3.1]) {
        addBox(ref, mats.churchWhite, sx, 14.2, rtz + sz, 0.52, 28.4, 0.52, false);
      }
    }
    for (const bh of [8.2, 16.5, 27.9]) {
      addBox(ref, mats.churchWhite, 0, bh, rtz, 7.0, 0.52, 7.0);
    }
    // Twin arched belfry windows + entrance portal facing NE (-Z)
    const refPortal = makeArchedWindow(2.0, 3.6, 0.28, mats.churchWhite, mats.darkOak);
    refPortal.position.set(0, 0.6, rtz - 3.25);
    refPortal.rotation.y = Math.PI;
    ref.add(refPortal);
    for (const wx of [-0.9, 0.9]) {
      const bw = makeArchedWindow(0.85, 3.2, 0.22, mats.churchWhite, mats.cathedralGlass);
      bw.position.set(wx, 17.6, rtz - 3.22);
      bw.rotation.y = Math.PI;
      ref.add(bw);
    }

    // Iconic 4 BLACK neo-Gothic corner pinnacles (4 čierne nárožné vežičky) + white parapet!
    for (const sx of [-2.95, 2.95]) {
      for (const sz of [-2.95, 2.95]) {
        const pinBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.8, 8), mats.churchWhite);
        pinBase.position.set(sx, 29.0, rtz + sz);
        ref.add(pinBase);
        const pinCap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 2.8, 8), mats.darkSpireMetal);
        pinCap.position.set(sx, 31.3, rtz + sz);
        ref.add(pinCap);
      }
    }
    // Tall slender CHARCOAL-BLACK bell-shaped spire (exact drone photo silhouette!)
    const refSpirePts = [
      new THREE.Vector2(3.15, 0.0),
      new THREE.Vector2(2.65, 2.2),
      new THREE.Vector2(1.95, 4.6),
      new THREE.Vector2(1.85, 6.2),
      new THREE.Vector2(1.15, 9.2),
      new THREE.Vector2(0.35, 13.8),
      new THREE.Vector2(0.08, 17.5),
    ];
    const rSpire = new THREE.Mesh(new THREE.LatheGeometry(refSpirePts, 8), mats.darkSpireMetal);
    rSpire.position.set(0, 28.2, rtz);
    rSpire.rotation.y = Math.PI * 0.125;
    rSpire.castShadow = true;
    ref.add(rSpire);
    const rOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.goldCross);
    rOrb.position.set(0, 46.0, rtz);
    ref.add(rOrb);

    // Small octagonal Ferenczy Mausoleum (Mauzóleum Istvána Ferenczyho) tucked right against SE side of tower!
    const maus = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 5.2, 6), mats.churchPlaster);
    maus.position.set(-5.0, 2.6, rtz + 0.5);
    maus.castShadow = true;
    ref.add(maus);
    const mausRoof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 3.4, 6), mats.roofSlate);
    mausRoof.position.set(-5.0, 6.9, rtz + 0.5);
    mausRoof.castShadow = true;
    ref.add(mausRoof);

    root.add(ref);
    // Exact rotated polygon collider leaving Svätoplukova street 100% open for driving!
    colliders.push({ type: 'obox', cx: rx, cz: rz, hw: 7.4, hd: 14.8, rotY: refRotY });
  }

  // =========================================================================
  // 3. GEMERSKO-MALOHONTSKÉ MÚZEUM — EXACT REAL OSM LOCATION #2046 (-39.9, -166.0)
  //    Námestie Mihálya Tompu, rotated to exact OSM angle (-2.442 rad)!
  // =========================================================================
  {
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

    root.add(gm);
    colliders.push({ type: 'obox', cx: mx, cz: mz, hw: 9.0, hd: 27.2, rotY: gmRotY });
  }

  // =========================================================================
  // 4. DOM KULTÚRY — EXACT REAL OSM ORIENTATION #2166 (-165.3, 102.0, 40 deg!)
  // =========================================================================
  {
    const dk = new THREE.Group();
    const dx = -165.3;
    const dz = 102.0;
    const dy = dem.heightAt(dx, dz);
    const dkRotY = 0.693;
    dk.position.set(dx, dy, dz);
    dk.rotation.y = dkRotY;

    // Bright white modernist travertine base complex matching satellite footprint (~54x46m)
    addBox(dk, mats.commercialWhite, 0, 4.2, 0, 54.0, 9.6, 46.0);
    addBox(dk, mats.roofFlatWhite, 0, 9.15, 0, 54.8, 0.45, 46.8);
    // Panoramic dark glass entrance lobby facing NW promenade (-Z local)
    addBox(dk, mats.glassCurtain, 0, 4.4, -23.05, 38.0, 6.4, 0.45);
    for (let mx = -18; mx <= 18; mx += 3.6) {
      addBox(dk, mats.anthraciteMetal, mx, 4.4, -23.15, 0.16, 6.6, 0.35, false);
    }
    // Raised theatre fly-tower block
    addBox(dk, mats.commercialWhite, 4.0, 12.2, 4.0, 26.0, 8.2, 22.0);
    addBox(dk, mats.roofFlatWhite, 4.0, 16.45, 4.0, 26.6, 0.4, 22.6);
    const sign = makeSignboard('DOM KULTÚRY', 'Rimavská Sobota', '#0f172a', '#f8fafc', 9.0, 1.4);
    sign.position.set(0, 8.2, -23.3);
    sign.rotation.y = Math.PI;
    dk.add(sign);

    root.add(dk);
    colliders.push({ type: 'obox', cx: dx, cz: dz, hw: 27.5, hd: 23.5, rotY: dkRotY });
  }

  // =========================================================================
  // 4B. MODERN GLASS PAVILION ("SKLENENÁ STAVBA") ON HLAVNÉ NÁMESTIE (#2168!)
  //     Exact OSM footprint (-325.1, -40.4): sleek N-S glass wing + WSW glazed
  //     terrace/conservatory with cantilevered white flat roof & outdoor cafe!
  // =========================================================================
  {
    const pav = new THREE.Group();
    const px = -317.8;
    const pz = -44.2;
    const py = dem.heightAt(px, pz) + 0.12;
    pav.position.set(px, py, pz);
    pav.rotation.y = 0.12; // Exact N-S alignment from #2168 OSM vertices

    // Clean low dark-granite base platform
    addBox(pav, mats.anthraciteMetal, 0, 0.14, 0, 7.6, 0.28, 21.6);
    // Warm lit interior cafe/pastry counter core visible through transparent glass walls!
    addBox(pav, mats.warmInteriorGlow, 0, 1.9, 0, 5.4, 3.2, 18.0, false);
    addBox(pav, mats.benchWood, 0, 0.72, 1.5, 2.2, 1.15, 9.0, false);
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
    // Sleek cantilevered bright silver-white modern flat roof + anthracite fascia trim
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

    root.add(pav);
    colliders.push({ type: 'obox', cx: px, cz: pz, hw: 4.1, hd: 11.2, rotY: 0.12 });
    colliders.push({ type: 'obox', cx: -327.6, cz: -41.0, hw: 5.0, hd: 5.4, rotY: 0.40 });
  }

  // =========================================================================
  // 4C. EVANJELICKÝ A. V. KOSTOL (#4049, -658.3, -350.1, rotY = 0.767)
  //     Classicist tolerančný nave w/ rounded NW apse + octagonal bell tower!
  // =========================================================================
  {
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

    root.add(ev);
    colliders.push({ type: 'obox', cx: ex, cz: ez, hw: 7.4, hd: 16.5, rotY: evRotY });
  }

  // =========================================================================
  // 4D. ČIERNY OROL / FEKETE SAS — UNIFIED 3-SIDED SILVER-GREY NEOCLASSICAL PALACE
  //     Rebuilt 1:1 from Google Street View 4/2024 (19-20 Hlavné námestie, 2 & 12 Jánošíkova):
  //     - Cool silver-grey arched-window palace on ALL 3 outer sides (Hlavné námestie,
  //       Jánošíkova, and SW parking lot!)
  //     - Wide low triangular pediment w/ black eagle emblem + 6 Corinthian pilasters on Hlavné námestie
  //     - Grand 6-column Corinthian portico + triangular pediment on Jánošíkova (Photo 5!)
  //     - Yellow inner courtyard + grey courtyard hall + bright orange-red terracotta hipped roof!
  // =========================================================================
  {
    const co = new THREE.Group();
    const cox = -409.5;
    const coz = -67.8;
    const coy = dem.heightAt(cox, coz);
    const coRotY = 0.6909; // +X local = NE (Hlavné námestie), -Z local = NW (Jánošíkova), -X local = SW (Pošta parking lot)
    co.position.set(cox, coy, coz);
    co.rotation.y = coRotY;

    // 1) Main Front Wing facing Hlavné námestie (+X local — 38m wide, 11.2m deep, 9.8m tall, REAL PHOTO front facade!)
    const frontMat = mats.ciernyOrolWall.clone();
    frontMat.map = mats.ciernyOrolWall.map.clone();
    frontMat.map.repeat.set(3.2, 1.0);
    frontMat.map.needsUpdate = true;
    addBox(co, frontMat, 14.2, 4.9, -2.5, 11.2, 9.8, 38.0);
    // Real April 2024 photographed Čierny orol front elevation panel on +X face (exact Corinthian capitals, rustication & lettering!)
    const coPhotoFront = new THREE.Mesh(new THREE.PlaneGeometry(37.6, 9.6), mats.heroCiernyOrolFront);
    coPhotoFront.position.set(19.86, 4.9, -2.5);
    coPhotoFront.rotation.y = Math.PI * 0.5;
    co.add(coPhotoFront);
    addBox(co, mats.churchWhite, 14.2, 9.95, -2.5, 11.8, 0.45, 38.6);
    const frontRoof = makeGableRoof(11.4, 38.2, 3.8, mats.roofChurchTerra, mats.churchWhite, 0.45);
    frontRoof.position.set(14.2, 10.1, -2.5);
    co.add(frontRoof);

    // Wide low triangular pediment w/ black eagle emblem on Hlavné námestie (+X local, Photo 2!)
    const pedTri = new THREE.Shape();
    pedTri.moveTo(-9.4, 0); pedTri.lineTo(9.4, 0); pedTri.lineTo(0, 2.35); pedTri.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedTri, { depth: 0.65, bevelEnabled: false });
    const ped = new THREE.Mesh(pedGeo, mats.churchWhite);
    ped.position.set(19.65, 10.05, -2.5);
    ped.rotation.y = Math.PI * 0.5;
    co.add(ped);
    addBox(co, mats.anthraciteMetal, 20.32, 10.95, -2.5, 0.14, 0.72, 1.85, false);

    // 2) NW Wing along Jánošíkova street (-Z local, Photo 5 — recessed 0.25m inside front/rear wings for zero z-fighting!)
    const janoMat = mats.ciernyOrolWall.clone();
    janoMat.map = mats.ciernyOrolWall.map.clone();
    janoMat.map.repeat.set(3.2, 1.0);
    janoMat.map.needsUpdate = true;
    addBox(co, janoMat, 0.0, 4.9, -16.0, 39.0, 9.8, 11.0);
    addBox(co, mats.churchWhite, 0.0, 9.95, -16.0, 39.4, 0.45, 11.6);
    const nwRoof = makeGableRoof(11.2, 39.2, 3.8, mats.roofChurchTerra, mats.churchWhite, 0.45);
    nwRoof.position.set(0.0, 10.1, -16.0);
    nwRoof.rotation.y = Math.PI * 0.5;
    co.add(nwRoof);

    // Monumental 6-column Corinthian portico + solid supporting balustrade & rusticated piers on Jánošíkova (-Z local, exact Photo 5!)
    addBox(co, mats.churchWhite, -2.0, 9.8, -22.0, 16.5, 0.65, 1.35, false);
    addBox(co, mats.churchWhite, -2.0, 4.42, -21.95, 16.5, 0.42, 1.45, false);
    for (let i = 0; i < 6; i++) {
      const cxCol = -9.0 + i * 2.8;
      // Rusticated lower ground-floor pier supporting each upper Corinthian column (zero floating columns!)
      addBox(co, mats.stonePlinth, cxCol, 2.15, -22.0, 0.88, 4.3, 0.95);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.0, 12), mats.churchWhite);
      col.position.set(cxCol, 7.1, -22.0);
      col.castShadow = true;
      co.add(col);
    }
    const janoPed = new THREE.Mesh(pedGeo, mats.churchWhite);
    janoPed.position.set(-2.0, 10.05, -22.0);
    janoPed.rotation.y = Math.PI;
    co.add(janoPed);

    // 3) Rear SW Wing facing Pošta parking lot (-X local, Photo 7 — silver-grey 2-story arched facade + bright terracotta hipped roof!)
    addBox(co, frontMat, -14.2, 4.9, -2.5, 11.2, 9.8, 38.0);
    addBox(co, mats.churchWhite, -14.2, 9.95, -2.5, 11.8, 0.45, 38.6);
    const rearRoof = makeGableRoof(11.4, 38.2, 3.8, mats.roofChurchTerra, mats.churchWhite, 0.45);
    rearRoof.position.set(-14.2, 10.1, -2.5);
    co.add(rearRoof);

    // 4) SE closing wing + Inner Courtyard yellow plaster wall tucked cleanly INSIDE the silver-grey wings!
    addBox(co, mats.ciernyOrolWall, 0.0, 4.9, 11.2, 22.0, 9.6, 10.4);
    addBox(co, mats.churchWhite, 0.0, 9.85, 11.2, 22.6, 0.45, 10.8);
    const seRoof = makeGableRoof(10.6, 22.2, 3.4, mats.roofChurchTerra, mats.churchWhite, 0.45);
    seRoof.position.set(0.0, 10.0, 11.2);
    seRoof.rotation.y = Math.PI * 0.5;
    co.add(seRoof);
    addBox(co, mats.hist1, 0.0, 4.0, -2.0, 17.0, 8.0, 16.0);
    addBox(co, mats.roofFlatWhite, 0.0, 8.15, -2.0, 17.4, 0.35, 16.4);
    // Warm stone-paved inner courtyard ground so courtyard never shows raw grass!
    addBox(co, mats.sidewalk, 0.0, 0.14, -2.2, 26.0, 0.24, 24.0, false);

    root.add(co);
    // Exact rotated collider aligned with centered U-block, keeping BOTH Hlavné námestie & Jánošíkova 100% drivable!
    const ccx = cox + (-2.5) * Math.sin(coRotY);
    const ccz = coz + (-2.5) * Math.cos(coRotY);
    colliders.push({ type: 'obox', cx: ccx, cz: ccz, hw: 19.6, hd: 19.0, rotY: coRotY });
  }

  // =========================================================================
  // 4D-B. SLOVENSKÁ SPORITEĽŇA + BUSINESS CENTER RS + RED PACKETA Z-BOX (#3055!)
  //       Exact Google Street View 4/2024 match (Photos 1, 3 & 4 — Jánošíkova corner!)
  // =========================================================================
  {
    const sb = new THREE.Group();
    const sbx = -431.8;
    const sbz = -106.8;
    const sby = dem.heightAt(sbx, sbz);
    const sbRotY = 0.6909; // +Z local points SE (facing Jánošíkova!), +X local points NE (SLSP corner closest to Hlavné námestie!)
    sb.position.set(sbx, sby, sbz);
    sb.rotation.y = sbRotY;

    // Right / NE half: SLOVENSKÁ SPORITEĽŇA — warm terracotta-beige stone tiles (3 stories, 10.6m)
    addBox(sb, mats.slspStone, 5.2, 5.3, 0, 10.4, 10.6, 15.6);
    // Recessed 2-story dark-bronze corner glass bay window cleanly ABOVE fascia (y=4.6..9.6m — ZERO sign overlap!)
    addBox(sb, mats.anthraciteMetal, 5.6, 7.2, 8.02, 4.6, 5.0, 0.72);
    addBox(sb, mats.glassCurtain, 5.6, 7.2, 8.18, 4.1, 4.5, 0.52, false);
    // Ground-floor glass bank entrance + crisp blue/white SLOVENSKÁ SPORITEĽŇA sign centered cleanly on fascia band!
    addBox(sb, mats.anthraciteMetal, 6.6, 1.75, 7.86, 6.2, 3.1, 0.18, false);
    addBox(sb, mats.glassCurtain, 6.6, 1.75, 7.92, 5.8, 2.8, 0.12, false);
    const slspSign = makeSignboard('SLOVENSKÁ SPORITEĽŇA', '', '#f8fafc', '#1d4ed8', 5.2, 0.86);
    slspSign.position.set(6.5, 3.92, 8.04);
    sb.add(slspSign);

    // Left / SW half: BUSINESS CENTER RS — light-grey plaster piers + dark-taupe window bays (Photo 4!)
    const bcMat = mats.businessCenterWall.clone();
    bcMat.map = mats.businessCenterWall.map.clone();
    bcMat.map.repeat.set(2.0, 1.0);
    bcMat.map.needsUpdate = true;
    addBox(sb, bcMat, -5.0, 5.3, 0, 10.2, 10.6, 15.6);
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

    root.add(sb);
    colliders.push({ type: 'obox', cx: sbx, cz: sbz, hw: 10.6, hd: 8.2, rotY: sbRotY });
  }

  // =========================================================================
  // 4E. CECO'S BUILDING — #2182 HEKSCHOV ROH (EXACT OSM CORNER -404.6, -106.7!)
  //     Unified 1:1 Neoclassical Corner Palace directly opposite Čierny orol:
  //     - Real high-res photographed Hlavné námestie front (Telekom + 4 fluted Corinthian columns + 3 arched windows)
  //     - Flush integrated rounded SW corner turret (recessed corner door, curved black wrought-iron balcony,
  //       ONE tall white balcony door, continuous wide white cornice, attic drum w/ circular oculus, copper-red onion dome & tall spire!)
  //     - Straight neoclassical yellow-cream side wing running 39m NW down I. Hatvaniho + projecting "T" sign!
  //     - Right next door at #3124: La Cubana caffe & cocktail bar w/ outdoor wooden terrace & cream canopy!
  // =========================================================================
  {
    const hek = new THREE.Group();
    const hkx = -404.6;
    const hkz = -106.7;
    const hky = dem.heightAt(hkx, hkz);
    const hkRotY = 0.619; // +X = NE toward La Cubana (#3124 at -395.2,-113.4), +Z = SE into Hlavné námestie, -Z = NW down I. Hatvaniho!
    hek.position.set(hkx, hky, hkz);
    hek.rotation.y = hkRotY;

    const yellowBayMat = new THREE.MeshStandardMaterial({ color: 0xe6d48e, roughness: 0.78 });
    const creamGroundMat = new THREE.MeshStandardMaterial({ color: 0xebe8df, roughness: 0.82 });
    const brownPlinthMat = new THREE.MeshStandardMaterial({ color: 0x5c3c31, roughness: 0.86 });

    // 1) Main Building Body matching exact OSM #2182 footprint (11.6m wide on Hlavné námestie x 38.5m deep down I. Hatvaniho!)
    //    Straight neoclassical yellow-cream facade on I. Hatvaniho side (zero tilted street-view photo skew!)
    const sideMat = mats.hist1.clone();
    sideMat.map = mats.hist1.map.clone();
    sideMat.map.repeat.set(3.6, 1.0);
    sideMat.map.needsUpdate = true;
    addBox(hek, sideMat, 5.8, 4.3, -19.2, 11.5, 8.6, 38.4);

    // Exact REAL PHOTOGRAPHED Hlavné námestie front facade (Telekom T·· + 4 Corinthian columns + 3 arched pediment windows!)
    const frontPhoto = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 8.55), mats.heroHekschovFront);
    frontPhoto.position.set(6.95, 4.28, 0.06);
    hek.add(frontPhoto);

    // Wide continuous neoclassical white cornice & frieze wrapping both Hlavné námestie front AND I. Hatvaniho side
    addBox(hek, mats.churchWhite, 5.8, 8.72, -19.2, 12.1, 0.44, 38.9);
    // Solid continuous hipped/mansard terracotta roof seated FLUSH inside the white cornice (y=8.66 — ZERO sky gap!)
    const mansardBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.0, 1.0, 4), mats.roofChurchTerra);
    mansardBody.rotation.y = Math.PI * 0.25;
    mansardBody.scale.set(8.2, 2.25, 27.2);
    mansardBody.position.set(5.8, 9.78, -19.2);
    mansardBody.castShadow = true;
    hek.add(mansardBody);
    const wingRoof = makeGableRoof(11.5, 36.4, 2.35, mats.roofChurchTerra, mats.roofChurchTerra, 0.15);
    wingRoof.position.set(5.8, 8.68, -19.4);
    hek.add(wingRoof);

    // Projecting square magenta Telekom "T" blade sign on I. Hatvaniho corner (Photo 1 & 3!)
    const tSign = makeSignboard('T', '', '#d8006c', '#ffffff', 0.72, 0.72);
    tSign.position.set(-0.38, 3.65, -2.6);
    tSign.rotation.y = -Math.PI * 0.5;
    hek.add(tSign);

    // 2) FLUSH INTEGRATED ROUND CORNER TURRET fused into SW corner (local x=1.45, z=-1.45 — ZERO gap, ZERO pink ring!)
    const tur = new THREE.Group();
    tur.position.set(1.45, 0, -1.45);
    // Ground floor: dark-brown plinth + cream-white cylinder + recessed dark corner entrance doorway under balcony!
    const gPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 2.12, 0.65, 22), brownPlinthMat);
    gPlinth.position.y = 0.32;
    tur.add(gPlinth);
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 2.06, 3.65, 22), creamGroundMat);
    baseCyl.position.y = 2.45;
    tur.add(baseCyl);
    // Recessed corner doorway facing Hlavné námestie / intersection under balcony (Photo 1!)
    const doorBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.85, 0.65), mats.darkOak);
    doorBox.position.set(-0.45, 1.55, 1.72);
    doorBox.rotation.y = -0.28;
    tur.add(doorBox);

    // Curved black wrought-iron corner balcony at y=4.32m (EXACT Photo 1 & 3!)
    const balcFloor = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.42, 0.24, 24), mats.churchWhite);
    balcFloor.position.y = 4.32;
    tur.add(balcFloor);
    const balcRail = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.048, 8, 26), mats.anthraciteMetal);
    balcRail.rotation.x = Math.PI * 0.5;
    balcRail.position.y = 5.18;
    tur.add(balcRail);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.84, 6), mats.anthraciteMetal);
      post.position.set(Math.cos(a) * 2.52, 4.76, Math.sin(a) * 2.52);
      tur.add(post);
    }

    // 2nd floor butter-yellow turret bay (y=4.4..8.45m) with ONE tall white-framed balcony door (EXACT Photo 1!)
    const bay = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.98, 4.1, 22), yellowBayMat);
    bay.position.y = 6.45;
    bay.castShadow = true;
    tur.add(bay);
    // Single tall white-framed balcony door facing SE toward Hlavné námestie (+Z / slight -X)
    const bDoor = new THREE.Group();
    bDoor.rotation.y = -0.30;
    addBox(bDoor, mats.churchWhite, 0, 6.25, 1.96, 1.22, 2.85, 0.14, false);
    addBox(bDoor, mats.cathedralGlass, 0, 6.25, 2.02, 0.92, 2.48, 0.08, false);
    addBox(bDoor, mats.churchWhite, 0, 6.25, 2.06, 0.07, 2.48, 0.06, false);
    addBox(bDoor, mats.churchWhite, 0, 6.90, 2.06, 0.94, 0.07, 0.06, false);
    tur.add(bDoor);

    // Wide projecting circular white cornice continuously aligned with the main facade cornice (y=8.55..9.0m!)
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.12, 0.48, 24), mats.churchWhite);
    collar.position.y = 8.72;
    tur.add(collar);
    // Short butter-yellow attic drum (y=8.95..10.55m) with ONE crisp circular oculus window facing Hlavné námestie!
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.80, 1.62, 22), yellowBayMat);
    drum.position.y = 9.75;
    drum.castShadow = true;
    tur.add(drum);
    const ocGrp = new THREE.Group();
    ocGrp.rotation.y = -0.25;
    const oculusFrame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.085, 8, 18), mats.churchWhite);
    oculusFrame.position.set(0, 9.78, 1.78);
    ocGrp.add(oculusFrame);
    const oculusGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.12, 16), mats.cathedralGlass);
    oculusGlass.position.set(0, 9.78, 1.74);
    oculusGlass.rotation.x = Math.PI * 0.5;
    ocGrp.add(oculusGlass);
    tur.add(ocGrp);
    const drumCap = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 1.80, 0.24, 22), mats.churchWhite);
    drumCap.position.y = 10.62;
    tur.add(drumCap);

    // Authentic copper-red onion dome cupola + tall slender metal needle finial spire (Photo 1 & 3!)
    const domePts = [
      new THREE.Vector2(1.88, 0.0), new THREE.Vector2(2.02, 0.55),
      new THREE.Vector2(1.76, 1.35), new THREE.Vector2(1.05, 2.05),
      new THREE.Vector2(0.42, 2.75), new THREE.Vector2(0.12, 3.65),
      new THREE.Vector2(0.035, 5.75),
    ];
    const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 22), mats.burgundyRoof);
    dome.position.y = 10.72;
    dome.castShadow = true;
    tur.add(dome);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.goldCross);
    orb.position.y = 14.35;
    tur.add(orb);
    hek.add(tur);

    root.add(hek);
    // Exact rotated collider matching #2182 OSM footprint (keeps Hlavné námestie & I. Hatvaniho 100% open!)
    const hccx = hkx + 5.8 * Math.cos(hkRotY) + (-19.2) * Math.sin(hkRotY);
    const hccz = hkz - 5.8 * Math.sin(hkRotY) + (-19.2) * Math.cos(hkRotY);
    colliders.push({ type: 'obox', cx: hccx, cz: hccz, hw: 5.8, hd: 19.2, rotY: hkRotY });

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

    // 2) #2020 KVETY • VIRÁG shopfront green awning & sign (exact drone photo spot!)
    const kv = new THREE.Group();
    const kvx = -355.8, kvz = -35.4;
    kv.position.set(kvx, dem.heightAt(kvx, kvz), kvz);
    kv.rotation.y = 0.69;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 1.65), mats.cafeGreenAwning);
    awning.position.set(0, 3.15, 0.85);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    kv.add(awning);
    const kvSign = makeSignboard('KVETY • VIRÁG', 'Hlavné námestie', '#f8fafc', '#14532d', 6.4, 0.88);
    kvSign.position.set(0, 3.95, 0.22);
    kv.add(kvSign);
    root.add(kv);

    // 3) #2188 now uses its real April 2024 Google Street View photographic facade (Family Café & Záložňa)!

    // 4) Iconic tall organic spruce tree (smrek) on Hlavné námestie + tall spruces lining 4 Jánošíkova (Photo 4 & 6!)
    const spruceMat = mats.treeLeafCard.clone();
    spruceMat.color = new THREE.Color(0x4a7042);
    const cardGeo = new THREE.PlaneGeometry(1, 1);
    const addOrganicSpruce = (spx, spz, scale = 1.0) => {
      const spy = dem.heightAt(spx, spz) + 0.12;
      const spruce = new THREE.Group();
      spruce.position.set(spx, spy, spz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.30 * scale, 8.6 * scale, 8), mats.treeBark);
      trunk.position.y = 4.3 * scale;
      spruce.add(trunk);
      for (let tier = 0; tier < 9; tier++) {
        const f = tier / 8;
        const yT = (1.8 + f * 7.8) * scale;
        const rad = 2.3 * scale * (1 - f * 0.78);
        const nCards = tier < 6 ? 6 : 4;
        for (let c = 0; c < nCards; c++) {
          const ang = (c / nCards) * Math.PI * 2 + tier * 0.55;
          const card = new THREE.Mesh(cardGeo, spruceMat);
          card.scale.set(rad * 1.35, rad * 1.15, 1);
          card.position.set(Math.cos(ang) * rad * 0.38, yT, Math.sin(ang) * rad * 0.38);
          card.rotation.y = -ang + Math.PI * 0.5;
          card.rotation.x = 0.25;
          spruce.add(card);
        }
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

    // 7) Iconic City-Wide Brand & Civic Fascia Signboards (Pošta 1, Kaufland, Lidl Západ/East, Billa, Tesco — exact OSM outward normals!)
    const brandSigns = [
      { text: 'SLOVENSKÁ POŠTA', sub: 'Rimavská Sobota 1 • 979 01', x: -451.5, z: -11.9, rot: -2.428, y: 6.2, bg: '#facc15', fg: '#1e3a8a', w: 9.6, h: 1.45 },
      { text: 'KAUFLAND', sub: 'Rimavská Sobota', x: -101.4, z: -7.3, rot: -2.399, y: 6.4, bg: '#dc2626', fg: '#ffffff', w: 12.0, h: 2.1 },
      { text: 'LIDL', sub: 'Sídlisko Západ', x: -803.2, z: -268.9, rot: 2.536, y: 5.8, bg: '#1d4ed8', fg: '#facc15', w: 7.4, h: 2.0 },
      { text: 'LIDL', sub: 'Rimavská Sobota', x: 40.5, z: 342.1, rot: 2.624, y: 4.8, bg: '#1d4ed8', fg: '#facc15', w: 7.4, h: 2.0 },
      { text: 'BILLA', sub: 'Supermarket', x: 105.6, z: 324.5, rot: -0.519, y: 5.8, bg: '#facc15', fg: '#dc2626', w: 8.6, h: 1.9 },
      { text: 'TESCO', sub: 'Hypermarket Rimavská Sobota', x: -1419.9, z: -363.6, rot: -0.467, y: 5.2, bg: '#f8fafc', fg: '#1d4ed8', w: 11.5, h: 2.0 },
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
      { text: 'MESTSKÝ ÚRAD • RADNICA', sub: 'Hlavné námestie • Rimavská Sobota', x: -290.7, z: -131.25, rot: -0.851, h: 7.9, style: 'pediment' },
      { text: 'HOTEL TATRA', sub: 'Hlavné námestie • Rimavská Sobota', x: -251.7, z: -87.0, rot: -0.853, h: 9.4, style: 'attic' },
      { text: 'KNIŽNICA MATEJA HREBENDU', sub: 'Župný dom Malohontu • Hlavné námestie', x: -267.2, z: -45.3, rot: -2.461, h: 9.2, style: 'urns' },
      { text: 'RÍMSKOKATOLÍCKA FARA', sub: 'Hlavné námestie', x: -348.9, z: -148.8, rot: 0.706, h: 8.6, style: 'plaque' },
    ];
    const coatMat = makeCoatOfArms();
    for (const f of civicFacades) {
      const grp = new THREE.Group();
      const gy = dem.heightAt(f.x, f.z);
      grp.position.set(f.x + Math.sin(f.rot) * 0.35, gy, f.z + Math.cos(f.rot) * 0.35);
      grp.rotation.y = f.rot;

      const sb = makeSignboard(f.text, f.sub, '#172030', '#ffffff', 6.8, 1.15);
      sb.position.set(0, 4.1, 0.12);
      grp.add(sb);

      if (f.style === 'pediment') {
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
        addBox(grp, mats.churchWhite, 0, f.h + 0.65, 0.05, 8.0, 1.2, 0.45, false);
        for (const ux of [-3.4, -1.2, 1.2, 3.4]) {
          const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.72, 10), mats.churchWhite);
          urn.position.set(ux, f.h + 1.6, 0.05);
          grp.add(urn);
        }
      } else if (f.style === 'attic') {
        for (const px of [-4.2, -1.4, 1.4, 4.2]) addBox(grp, mats.churchWhite, px, f.h * 0.55, 0.0, 0.40, f.h * 0.88, 0.35, false);
        addBox(grp, mats.churchWhite, 0, f.h + 0.75, 0.05, 9.2, 1.35, 0.45, false);
      } else if (f.style === 'balcony') {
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
