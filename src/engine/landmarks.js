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

    // Classicist 4-column portico on the NE plaza facade (+X local)
    for (let i = 0; i < 4; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 9.2, 14), mats.churchWhite);
      col.position.set(9.1, 5.4, -4.5 + i * 3.0);
      col.castShadow = true;
      gm.add(col);
    }
    const sign = makeSignboard('GEMERSKO-MALOHONTSKÉ MÚZEUM', 'Námestie M. Tompu • Rimavská Sobota', '#1e293b', '#f8fafc', 10.0, 1.35);
    sign.position.set(9.2, 10.9, 0);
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
  // 4D. ČIERNY OROL / REDUTA MISSING U-SHAPED COURTYARD PALACE (Drone Photo!)
  //     Exact flush alignment SW of #2191/#2189 matching satellite & drone photo!
  // =========================================================================
  {
    const co = new THREE.Group();
    const cox = -418.0;
    const coz = -75.0;
    const coy = dem.heightAt(cox, coz);
    const coRotY = 2.244; // Exact alignment with SW Hlavné námestie facade!
    co.position.set(cox, coy, coz);
    co.rotation.y = coRotY;

    // Missing NW front continuation of Čierny orol facing Hlavné námestie (+X local -> NE)
    addBox(co, mats.histWhite, 15.0, 4.4, -14.0, 11.2, 8.8, 20.0);
    const frontRoof = makeGableRoof(11.2, 20.0, 3.7, mats.roofChurchTerra, mats.histWhite, 0.40);
    frontRoof.position.set(15.0, 8.8, -14.0);
    co.add(frontRoof);

    // Iconic wide white triangular pediment on Čierny orol front facade facing Hlavné námestie!
    const pedTri = new THREE.Shape();
    pedTri.moveTo(-7.2, 0); pedTri.lineTo(7.2, 0); pedTri.lineTo(0, 3.1); pedTri.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedTri, { depth: 0.65, bevelEnabled: false });
    const ped = new THREE.Mesh(pedGeo, mats.churchWhite);
    ped.position.set(20.9, 8.75, -8.5);
    ped.rotation.y = Math.PI * 0.5;
    co.add(ped);

    // NW side wing running SW back from Hlavné námestie (yellow courtyard wall + orange terracotta roof!)
    addBox(co, mats.hist1, -3.0, 4.3, -18.5, 36.0, 8.6, 11.0);
    const nwRoof = makeGableRoof(11.0, 36.0, 3.5, mats.roofChurchTerra, mats.hist1, 0.40);
    nwRoof.position.set(-3.0, 8.6, -18.5);
    nwRoof.rotation.y = Math.PI * 0.5;
    co.add(nwRoof);

    // Rear SW wing closing the U-courtyard (visible right behind Čierny orol in Ceco's drone photo!)
    addBox(co, mats.hist1, -17.5, 4.3, 1.0, 11.0, 8.6, 40.0);
    const rearRoof = makeGableRoof(11.0, 40.0, 3.5, mats.roofChurchTerra, mats.hist1, 0.40);
    rearRoof.position.set(-17.5, 8.6, 1.0);
    co.add(rearRoof);

    // Light-grey flat-roofed hall nestled inside the Čierny orol courtyard (visible in drone photo!)
    addBox(co, mats.commercialWhite, -1.5, 3.6, 4.0, 21.0, 7.2, 23.0);
    addBox(co, mats.roofFlatWhite, -1.5, 7.35, 4.0, 21.4, 0.35, 23.4);

    root.add(co);
    colliders.push({ type: 'obox', cx: cox, cz: coz, hw: 22.0, hd: 22.0, rotY: coRotY });
  }

  // =========================================================================
  // 4E. DRONE-PHOTO ARCHITECTURAL SIGNATURES ON HLAVNÉ NÁMESTIE SW & NW CORNERS
  //     1) #3124 Hekschov roh — Iconic Round Corner Turret + Red Onion Dome + Telekom Banner!
  //     2) #2020 KVETY • VIRÁG green awning & shop sign
  //     3) #2188 Six classicist pitched attic dormers (6 vikierov)
  //     4) Central conical green spruce tree (smrek) & stone bollards along SW street!
  // =========================================================================
  {
    // 1) #3124 Iconic Red-Dome Corner Turret at EXACT street corner (-395.2, -113.4)
    const tx = -395.2;
    const tz = -113.4;
    const ty = dem.heightAt(tx, tz);
    const tur = new THREE.Group();
    tur.position.set(tx, ty, tz);

    const teleBand = new THREE.Mesh(new THREE.CylinderGeometry(2.22, 2.22, 0.62, 16), mats.telekomMagenta);
    teleBand.position.y = 3.55;
    tur.add(teleBand);
    const bay = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.92, 5.1, 16), mats.churchPlaster);
    bay.position.y = 6.35;
    bay.castShadow = true;
    tur.add(bay);
    for (let k = 0; k < 5; k++) {
      const ang = -0.7 + k * 0.52;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.45, 0.14), mats.cathedralGlass);
      win.position.set(Math.cos(ang) * 2.02, 6.4, Math.sin(ang) * 2.02);
      win.rotation.y = -ang + Math.PI * 0.5;
      tur.add(win);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.30, 2.12, 0.42, 16), mats.churchWhite);
    collar.position.y = 9.05;
    tur.add(collar);
    const domePts = [
      new THREE.Vector2(2.22, 0.0), new THREE.Vector2(2.38, 0.75),
      new THREE.Vector2(2.05, 1.65), new THREE.Vector2(1.25, 2.45),
      new THREE.Vector2(0.55, 3.2), new THREE.Vector2(0.18, 4.1),
      new THREE.Vector2(0.05, 5.1),
    ];
    const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 16), mats.burgundyRoof);
    dome.position.y = 9.2;
    dome.castShadow = true;
    tur.add(dome);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), mats.goldCross);
    orb.position.y = 14.3;
    tur.add(orb);
    root.add(tur);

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

    // 3) #2188 Six pitched attic dormers (6 vikierov) on the SW row townhouse!
    const dormGrp = new THREE.Group();
    const dmx = -373.4, dmz = -51.6;
    dormGrp.position.set(dmx, dem.heightAt(dmx, dmz), dmz);
    dormGrp.rotation.y = 0.68;
    for (let i = 0; i < 6; i++) {
      const lx = -6.25 + i * 2.5;
      addBox(dormGrp, mats.churchWhite, lx, 8.9, -0.5, 1.35, 1.5, 1.6, false);
      addBox(dormGrp, mats.cathedralGlass, lx, 8.85, 0.32, 0.88, 1.05, 0.08, false);
      const dRoof = makeGableRoof(1.55, 1.9, 0.85, mats.roofBrownTile, mats.churchWhite, 0.12);
      dRoof.position.set(lx, 9.65, -0.5);
      dormGrp.add(dRoof);
    }
    root.add(dormGrp);

    // 4) Iconic tall conical green spruce tree (smrek) built from layered alpha-cutout branch cards (organic, not smooth cones!)
    {
      const spx = -327.0, spz = -62.5;
      const spy = dem.heightAt(spx, spz) + 0.14;
      const spruce = new THREE.Group();
      spruce.position.set(spx, spy, spz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 8.6, 8), mats.treeBark);
      trunk.position.y = 4.3;
      spruce.add(trunk);
      const spruceMat = mats.treeLeafCard.clone();
      spruceMat.color = new THREE.Color(0x527c48);
      const cardGeo = new THREE.PlaneGeometry(1, 1);
      for (let tier = 0; tier < 9; tier++) {
        const f = tier / 8;
        const yT = 2.0 + f * 7.8;
        const rad = 2.4 * (1 - f * 0.78);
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
      colliders.push({ type: 'circle', x: spx, z: spz, r: 1.1 });
    }

    // 5) Granite stone bollards (kamenné stĺpiky) lining the SW striped granite street!
    const bollardGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.82, 8);
    for (let k = 0; k < 14; k++) {
      const t = k / 13;
      const bx = -352.0 + t * (-388.0 - (-352.0));
      const bz = -36.0 + t * (-76.0 - (-36.0));
      const by = dem.heightAt(bx, bz) + 0.52;
      const bol = new THREE.Mesh(bollardGeo, mats.sidewalk);
      bol.position.set(bx, by, bz);
      root.add(bol);
    }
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
      { text: 'ČIERNY OROL • REDUTA', sub: 'Historický kultúrny dom', x: -378.5, z: -60.0, rot: 2.283, h: 9.2, style: 'balcony' },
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
