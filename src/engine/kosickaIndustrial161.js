import {CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// NW Košická cesta industrial & fuel landmarks (v43.04):
//   - #4219 + #4129: Čerpacia stanica SHELL Rimavská Sobota (Košická cesta 2223 / 2822)
//     Full Shell yellow/red canopy, Shell Pecten emblems, LED soffit, 4 clad columns,
//     3 fuel islands with 6 Shell V-Power/FuelSave dispensers, Shell Select glazed shop,
//     and illuminated 6.8 m Shell price totem at (-1723.0, -1034.5).
//   - #4215, #4214, #4216, #4217, #4218: RISO-R Konzerváreň výrobná hala (Košická cesta 2074)
//     Real ribbed industrial production halls with high clerestory window ribbons, loading bays,
//     2024 orthophoto-verified rooftop solar panel arrays, and 2-storey RISO-R east admin wing.
//   - #4144: 89.3 m industrial warehouse hall along Košická cesta in front of the grain silos.

const paint = hex => new Color('#' + hex).toArray();
const up = [0, 1, 0], down = [0, -1, 0];

function drawShellPecten(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  // Scalloped red outer border
  ctx.fillStyle = '#dd1d21';
  ctx.beginPath();
  ctx.moveTo(-r * 0.34, r * 0.84);
  ctx.lineTo(r * 0.34, r * 0.84);
  ctx.lineTo(r * 0.42, r * 0.62);
  ctx.arc(0, -r * 0.04, r * 0.96, 0.24 * Math.PI, 0.76 * Math.PI, true);
  ctx.lineTo(-r * 0.42, r * 0.62);
  ctx.closePath();
  ctx.fill();
  // Bright Shell yellow interior pecten
  ctx.fillStyle = '#fbce07';
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, r * 0.72);
  ctx.lineTo(r * 0.24, r * 0.72);
  ctx.lineTo(r * 0.30, r * 0.54);
  ctx.arc(0, -r * 0.04, r * 0.78, 0.26 * Math.PI, 0.74 * Math.PI, true);
  ctx.lineTo(-r * 0.30, r * 0.54);
  ctx.closePath();
  ctx.fill();
  // Radiating Shell red ribs
  ctx.strokeStyle = '#dd1d21';
  ctx.lineWidth = Math.max(3, r * 0.075);
  for (const ang of [-1.05, -0.70, -0.35, 0, 0.35, 0.70, 1.05]) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.52);
    ctx.lineTo(Math.sin(ang) * r * 0.72, -Math.cos(ang) * r * 0.74);
    ctx.stroke();
  }
  ctx.restore();
}

function ensureShellLogoMat(mats) {
  if (!mats) return null;
  const key = 'shellPecten161';
  if (Object.hasOwn(mats, key)) return mats[key] ? key : null;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#fbce07';
  ctx.fillRect(0, 0, 256, 256);
  drawShellPecten(ctx, 128, 126, 98);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({
    map,
    emissive: new Color(0xfbce07),
    emissiveMap: map,
    emissiveIntensity: 0.28,
    roughness: 0.32,
    metalness: 0.06,
  });
  return key;
}

function ensureShellSelectSignMat(mats) {
  if (!mats) return null;
  const key = 'shellSelectSign161';
  if (Object.hasOwn(mats, key)) return mats[key] ? key : null;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const ctx = cv.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#fbce07';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#dd1d21';
  ctx.fillRect(0, 96, 512, 32);
  drawShellPecten(ctx, 68, 48, 38);
  ctx.fillStyle = '#dd1d21';
  ctx.font = '900 54px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Shell', 124, 50);
  ctx.fillStyle = '#1e242b';
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText('Select', 274, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NONSTOP 24h  •  V-POWER  •  CAFÉ', 256, 113);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({
    map,
    emissive: new Color(0xfff0b0),
    emissiveMap: map,
    emissiveIntensity: 0.22,
    roughness: 0.36,
  });
  return key;
}

function ensureShellTotemMat(mats) {
  if (!mats) return null;
  const key = 'shellTotem161';
  if (Object.hasOwn(mats, key)) return mats[key] ? key : null;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 768;
  const ctx = cv.getContext?.('2d');
  if (!ctx) return null;
  // White/yellow Shell totem header
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, 256, 768);
  ctx.fillStyle = '#fbce07';
  ctx.fillRect(0, 0, 256, 210);
  ctx.fillStyle = '#dd1d21';
  ctx.fillRect(0, 210, 256, 18);
  drawShellPecten(ctx, 128, 102, 74);
  // Dark digital LED price panels
  const rows = [
    ['V-Power 100', '1.759', '#dd1d21'],
    ['FuelSave 95', '1.539', '#1e7b34'],
    ['FuelSave Diesel', '1.559', '#252a30'],
    ['V-Power Diesel', '1.749', '#b81d22'],
  ];
  rows.forEach(([label, price, badge], idx) => {
    const y0 = 246 + idx * 108;
    ctx.fillStyle = '#181c22';
    ctx.fillRect(16, y0, 224, 92);
    ctx.fillStyle = badge;
    ctx.fillRect(16, y0, 224, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, y0 + 15);
    ctx.fillStyle = '#ffdf4d';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(price, 128, y0 + 62);
  });
  ctx.fillStyle = '#dd1d21';
  ctx.fillRect(16, 686, 224, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OPEN 24h', 128, 718);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({
    map,
    emissive: new Color(0xffe9a8),
    emissiveMap: map,
    emissiveIntensity: 0.35,
    roughness: 0.30,
  });
  return key;
}

function ensureRisoSignMat(mats) {
  if (!mats) return null;
  const key = 'risoSign161';
  if (Object.hasOwn(mats, key)) return mats[key] ? key : null;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 160;
  const ctx = cv.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#c81e2b';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 144, 512, 16);
  ctx.fillStyle = '#c81e2b';
  ctx.font = '900 76px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RISO-R', 256, 68);
  ctx.fillStyle = '#2b323b';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('KONZERVÁREŇ • RIMAVSKÁ SOBOTA', 256, 122);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  mats[key] = new MeshStandardMaterial({map, roughness: 0.42});
  return key;
}

function addOrientedBox(builder, ox, oz, tx, tz, nx, nz, u0, u1, y0, y1, v0, v1, rgb, mat = 'plasterClean') {
  const p = (u, y, v) => [ox + tx * u + nx * v, y, oz + tz * u + nz * v];
  const uw = Math.max(0.2, (u1 - u0) / 3), vw = Math.max(0.2, (v1 - v0) / 3), hw = Math.max(0.2, (y1 - y0) / 3);
  builder.addQuad(mat, p(u0, y0, v1), p(u1, y0, v1), p(u1, y1, v1), p(u0, y1, v1), [0, 0], [uw, 0], [uw, hw], [0, hw], [nx, 0, nz], rgb);
  builder.addQuad(mat, p(u1, y0, v0), p(u0, y0, v0), p(u0, y1, v0), p(u1, y1, v0), [0, 0], [uw, 0], [uw, hw], [0, hw], [-nx, 0, -nz], rgb);
  builder.addQuad(mat, p(u0, y0, v0), p(u0, y0, v1), p(u0, y1, v1), p(u0, y1, v0), [0, 0], [vw, 0], [vw, hw], [0, hw], [-tx, 0, -tz], rgb);
  builder.addQuad(mat, p(u1, y0, v1), p(u1, y0, v0), p(u1, y1, v0), p(u1, y1, v1), [0, 0], [vw, 0], [vw, hw], [0, hw], [tx, 0, tz], rgb);
  builder.addQuad(mat, p(u0, y1, v1), p(u1, y1, v1), p(u1, y1, v0), p(u0, y1, v0), [0, 0], [uw, 0], [uw, vw], [0, vw], [0, 1, 0], rgb);
  builder.addQuad(mat, p(u0, y0, v0), p(u1, y0, v0), p(u1, y0, v1), p(u0, y0, v1), [0, 0], [uw, 0], [uw, vw], [0, vw], [0, -1, 0], rgb);
}

// #4219 — Čerpacia stanica SHELL Canopy + 3 Fuel Islands + 6 Dispensers + Illuminated Price Totem
export function renderShellCanopy161(b, builder, dem, mats, grid) {
  if (b.i !== 4219 || !b.p || b.p.length !== 4) return false;
  // Local canopy coordinate frame:
  // p[0] = (-1748.7, -998.5), p[1] = (-1730.6, -1003.9) -> U runs WSW -> ENE (L ~ 18.9 m)
  // p[1] -> p[2] (-1736.5, -1023.3) -> V runs SSE -> NNW toward Košická cesta (D ~ 20.3 m)
  const p0 = b.p[0], p1 = b.p[1], p3 = b.p[3];
  const U = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const tx = (p1[0] - p0[0]) / U, tz = (p1[1] - p0[1]) / U;
  const V = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
  const nx = (p3[0] - p0[0]) / V, nz = (p3[1] - p0[1]) / V;
  const ox = p0[0], oz = p0[1];

  const avgY = b.p.reduce((s, q) => s + dem.heightAt(q[0], q[1]), 0) / 4;
  const yFloor = avgY + 0.06;
  const ySoffit = yFloor + 4.75;
  const yTop = ySoffit + 1.05;

  const shellYellow = paint('fbce07');
  const shellRed = paint('dd1d21');
  const crispWhite = paint('f2f4f6');
  const soffitWhite = paint('eef0f2');
  const darkMetal = paint('262a32');
  const concrete = paint('9ba0a6');
  const curbYellow = paint('e8ba14');
  const screenDark = paint('182028');

  // 1. Shell Canopy Slab: crisp white soffit + red lower pinstripe + bold Shell yellow upper fascia + white lip
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -0.35, U + 0.35, ySoffit, ySoffit + 0.24, -0.35, V + 0.35, shellRed);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -0.38, U + 0.38, ySoffit + 0.24, ySoffit + 0.88, -0.38, V + 0.38, shellYellow);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -0.40, U + 0.40, ySoffit + 0.88, yTop, -0.40, V + 0.40, crispWhite);
  // White underside soffit
  const pt = (u, y, v) => [ox + tx * u + nx * v, y, oz + tz * u + nz * v];
  builder.addQuad('plasterClean', pt(-0.30, ySoffit - 0.01, -0.30), pt(U + 0.30, ySoffit - 0.01, -0.30),
    pt(U + 0.30, ySoffit - 0.01, V + 0.30), pt(-0.30, ySoffit - 0.01, V + 0.30),
    [0, 0], [4, 0], [4, 4], [0, 4], down, soffitWhite);
  // 12 recessed warm-white LED canopy downlight panels
  for (const lu of [3.5, 9.45, 15.4]) {
    for (const lv of [3.4, 7.8, 12.4, 16.8]) {
      builder.addQuad('warmInteriorGlow',
        pt(lu - 0.42, ySoffit - 0.025, lv - 0.42), pt(lu + 0.42, ySoffit - 0.025, lv - 0.42),
        pt(lu + 0.42, ySoffit - 0.025, lv + 0.42), pt(lu - 0.42, ySoffit - 0.025, lv + 0.42),
        [0, 0], [1, 0], [1, 1], [0, 1], down);
    }
  }

  // 2. Shell Pecten emblems on BOTH road-facing (NNW, v = V + 0.40) and approach-facing (ENE, u = U + 0.40) fascias!
  const logoMat = ensureShellLogoMat(mats);
  if (logoMat) {
    // NNW Košická cesta fascia (facing +n)
    const mu = U * 0.5, ly0 = ySoffit + 0.16, ly1 = yTop - 0.06;
    builder.addQuad(logoMat, pt(mu - 0.65, ly0, V + 0.41), pt(mu + 0.65, ly0, V + 0.41),
      pt(mu + 0.65, ly1, V + 0.41), pt(mu - 0.65, ly1, V + 0.41), [0, 0], [1, 0], [1, 1], [0, 1], [nx, 0, nz]);
    // ENE approach fascia (facing +t, directly visible in Ceco's Screenshot 3!)
    const mv = V * 0.5;
    builder.addQuad(logoMat, pt(U + 0.41, ly0, mv + 0.65), pt(U + 0.41, ly0, mv - 0.65),
      pt(U + 0.41, ly1, mv - 0.65), pt(U + 0.41, ly1, mv + 0.65), [0, 0], [1, 0], [1, 1], [0, 1], [tx, 0, tz]);
    // WSW opposite fascia (facing -t)
    builder.addQuad(logoMat, pt(-0.41, ly0, mv - 0.65), pt(-0.41, ly0, mv + 0.65),
      pt(-0.41, ly1, mv + 0.65), pt(-0.41, ly1, mv - 0.65), [0, 0], [1, 0], [1, 1], [0, 1], [-tx, 0, -tz]);
  }

  // 3. 3 Raised Concrete Fuel Pump Islands (parallel to U axis) + 4 Sturdy White-Clad Columns + 6 Shell Fuel Dispensers
  const islandVs = [V * 0.25, V * 0.52, V * 0.78];
  for (let idx = 0; idx < islandVs.length; idx++) {
    const iv = islandVs[idx];
    const iU0 = U * 0.18, iU1 = U * 0.82;
    const iY = dem.heightAt(ox + tx * U * 0.5 + nx * iv, oz + tz * U * 0.5 + nz * iv);
    // Raised concrete island pad + yellow safety ends
    addOrientedBox(builder, ox, oz, tx, tz, nx, nz, iU0, iU1, iY - 0.35, iY + 0.16, iv - 0.68, iv + 0.68, concrete);
    addOrientedBox(builder, ox, oz, tx, tz, nx, nz, iU0 - 0.25, iU0, iY - 0.35, iY + 0.16, iv - 0.62, iv + 0.62, curbYellow);
    addOrientedBox(builder, ox, oz, tx, tz, nx, nz, iU1, iU1 + 0.25, iY - 0.35, iY + 0.16, iv - 0.62, iv + 0.62, curbYellow);
    // Collider for fuel island (allows cars to drive cleanly through all 4 fuel lanes!)
    if (grid) {
      grid.addPolygon([
        [ox + tx * (iU0 - 0.2) + nx * (iv - 0.65), oz + tz * (iU0 - 0.2) + nz * (iv - 0.65)],
        [ox + tx * (iU1 + 0.2) + nx * (iv - 0.65), oz + tz * (iU1 + 0.2) + nz * (iv - 0.65)],
        [ox + tx * (iU1 + 0.2) + nx * (iv + 0.65), oz + tz * (iU1 + 0.2) + nz * (iv + 0.65)],
        [ox + tx * (iU0 - 0.2) + nx * (iv + 0.65), oz + tz * (iU0 - 0.2) + nz * (iv + 0.65)],
      ]);
    }
    // 2 modern Shell V-Power / FuelSave double-sided dispensers per island
    for (const du of [U * 0.32, U * 0.68]) {
      // Base + white dispenser body + dark LCD meter + Shell yellow/red top valance
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, du - 0.52, du + 0.52, iY + 0.16, iY + 1.38, iv - 0.28, iv + 0.28, crispWhite);
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, du - 0.46, du + 0.46, iY + 1.38, iY + 1.98, iv - 0.31, iv + 0.31, screenDark);
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, du - 0.54, du + 0.54, iY + 1.98, iY + 2.24, iv - 0.32, iv + 0.32, shellYellow);
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, du - 0.54, du + 0.54, iY + 2.24, iY + 2.38, iv - 0.32, iv + 0.32, shellRed);
      // Side hose brackets
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, du - 0.62, du - 0.52, iY + 0.55, iY + 1.85, iv - 0.14, iv + 0.14, darkMetal);
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, du + 0.52, du + 0.62, iY + 0.55, iY + 1.85, iv - 0.14, iv + 0.14, darkMetal);
    }
    // 2 structural canopy columns on outer islands (4 total, clear of dispensers)
    if (idx === 0 || idx === 2) {
      for (const cu of [U * 0.20, U * 0.80]) {
        addOrientedBox(builder, ox, oz, tx, tz, nx, nz, cu - 0.30, cu + 0.30, iY + 0.16, ySoffit + 0.05, iv - 0.30, iv + 0.30, crispWhite);
        addOrientedBox(builder, ox, oz, tx, tz, nx, nz, cu - 0.34, cu + 0.34, iY + 0.16, iY + 0.78, iv - 0.34, iv + 0.34, shellRed);
        addOrientedBox(builder, ox, oz, tx, tz, nx, nz, cu - 0.34, cu + 0.34, iY + 0.78, iY + 0.96, iv - 0.34, iv + 0.34, shellYellow);
      }
    }
  }

  // 4. Tall Illuminated Shell Price Totem at Košická cesta entry island (-1723.0, -1034.5)
  const txP = -1723.0, tzP = -1034.5;
  const ty0 = dem.heightAt(txP, tzP);
  const totemH = 6.8;
  // Orient totem perpendicular to Košická cesta so both driving directions see prices!
  const ttx = nx, ttz = nz, tnx = -tx, tnz = -tz;
  addOrientedBox(builder, txP, tzP, ttx, ttz, tnx, tnz, -0.95, 0.95, ty0 - 0.5, ty0 + 0.35, -0.32, 0.32, concrete);
  addOrientedBox(builder, txP, tzP, ttx, ttz, tnx, tnz, -0.88, 0.88, ty0 + 0.35, ty0 + totemH, -0.22, 0.22, darkMetal);
  const totemMat = ensureShellTotemMat(mats);
  const tp = (u, y, v) => [txP + ttx * u + tnx * v, y, tzP + ttz * u + tnz * v];
  if (totemMat) {
    // WSW face (+tnx): viewer stands West looking East -> left is +0.82 (NNW), right is -0.82 (SSE)
    builder.addQuad(totemMat, tp(0.82, ty0 + 0.45, 0.235), tp(-0.82, ty0 + 0.45, 0.235),
      tp(-0.82, ty0 + totemH - 0.08, 0.235), tp(0.82, ty0 + totemH - 0.08, 0.235), [0, 0], [1, 0], [1, 1], [0, 1], [tnx, 0, tnz]);
    // ENE face (-tnx): viewer stands East looking West -> left is -0.82 (SSE), right is +0.82 (NNW)
    builder.addQuad(totemMat, tp(-0.82, ty0 + 0.45, -0.235), tp(0.82, ty0 + 0.45, -0.235),
      tp(0.82, ty0 + totemH - 0.08, -0.235), tp(-0.82, ty0 + totemH - 0.08, -0.235), [0, 0], [1, 0], [1, 1], [0, 1], [-tnx, 0, -tnz]);
  }
  if (grid) {
    grid.addPolygon([
      [txP - 0.9, tzP - 0.9], [txP + 0.9, tzP - 0.9], [txP + 0.9, tzP + 0.9], [txP - 0.9, tzP + 0.9]
    ]);
  }
  return true;
}

// #4129 — Shell Select Convenience Shop (1-storey modern Alucobond + full glazed front + Shell Yellow/Red fascia)
function renderShellShop4129(b, i, builder, base, mats) {
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n, p} = f;
  const H = Math.max(4.4, b.h || 4.55);
  const alucobond = paint('e6eaee');
  const darkMetal = paint('242830');
  const shellYellow = paint('fbce07');
  const shellRed = paint('dd1d21');
  const crispWhite = paint('f4f6f8');
  const handleSteel = paint('c4cbd4');

  const fY0 = H - 0.95;
  // Wrap iconic Shell Yellow + Red fascia around all 4 elevations of Shell Select
  const drawShellFascia = () => {
    f.box(0, L, fY0, fY0 + 0.22, -0.02, 0.14, shellRed);
    f.box(0, L, fY0 + 0.22, H - 0.12, -0.02, 0.16, shellYellow);
    f.box(0, L, H - 0.12, H, -0.02, 0.18, crispWhite);
  };

  if (i === 0 && L > 14) {
    // Pump-facing NNW main entrance & full-height Shell Select shopfront!
    const winHole = {l: 2.0, r: L - 2.0, b: 0.06, t: 3.15};
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.50, fY0, [winHole], alucobond);
    f.face(0, 2.0, -0.50, 0.36, 0.015, darkMetal);
    f.face(L - 2.0, L, -0.50, 0.36, 0.015, darkMetal);
    drawShellFascia();
    // Recessed glazed curtain shopfront + automatic sliding entrance doors
    const d = -0.22;
    f.side(winHole.l, winHole.b, winHole.t, d, 0, 1, darkMetal);
    f.side(winHole.r, winHole.b, winHole.t, d, 0, -1, darkMetal);
    f.slab(winHole.l, winHole.r, winHole.t, d, 0, down, darkMetal);
    f.face(winHole.l, winHole.r, winHole.b, winHole.t, d, undefined, 'shopGlass');
    const nCols = 8;
    for (let k = 0; k <= nCols; k++) {
      const mx = winHole.l + (winHole.r - winHole.l) * k / nCols;
      f.box(mx - 0.032, mx + 0.032, winHole.b, winHole.t, d, d + 0.09, darkMetal);
    }
    f.box(winHole.l, winHole.r, 2.48, 2.55, d, d + 0.09, darkMetal);
    // Sliding door silver push-bars at center
    const mid = L * 0.5;
    f.box(mid - 0.12, mid - 0.08, 0.88, 1.48, d + 0.09, d + 0.14, handleSteel);
    f.box(mid + 0.08, mid + 0.12, 0.88, 1.48, d + 0.09, d + 0.14, handleSteel);
    // Slim cantilevered entrance rain canopy + Shell Select fascia sign
    f.box(mid - 2.8, mid + 2.8, 3.16, 3.30, 0, 1.10, darkMetal);
    const signMat = ensureShellSelectSignMat(mats);
    if (signMat) {
      builder.addQuad(signMat, p(mid - 2.45, fY0 + 0.04, 0.18), p(mid + 2.45, fY0 + 0.04, 0.18),
        p(mid + 2.45, H - 0.14, 0.18), p(mid - 2.45, H - 0.14, 0.18), [0, 0], [1, 0], [1, 1], [0, 1], n);
    }
    return true;
  }

  if (i === 3 && L > 7) {
    // ENE approach elevation (directly facing Ceco's Screenshot 3!)
    const winHole = {l: 1.3, r: L - 1.3, b: 0.55, t: 3.05};
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.50, fY0, [winHole], alucobond);
    f.face(0, L, -0.50, 0.36, 0.015, darkMetal);
    drawShellFascia();
    const d = -0.18;
    f.side(winHole.l, winHole.b, winHole.t, d, 0, 1, darkMetal);
    f.side(winHole.r, winHole.b, winHole.t, d, 0, -1, darkMetal);
    f.slab(winHole.l, winHole.r, winHole.t, d, 0, down, darkMetal);
    f.slab(winHole.l, winHole.r, winHole.b, d, 0, up, darkMetal);
    f.face(winHole.l, winHole.r, winHole.b, winHole.t, d, undefined, 'shopGlass');
    for (let k = 0; k <= 4; k++) {
      const mx = winHole.l + (winHole.r - winHole.l) * k / 4;
      f.box(mx - 0.03, mx + 0.03, winHole.b, winHole.t, d, d + 0.08, darkMetal);
    }
    const signMat = ensureShellSelectSignMat(mats);
    if (signMat) {
      const mid = L * 0.5;
      builder.addQuad(signMat, p(mid - 2.1, fY0 + 0.04, 0.18), p(mid + 2.1, fY0 + 0.04, 0.18),
        p(mid + 2.1, H - 0.14, 0.18), p(mid - 2.1, H - 0.14, 0.18), [0, 0], [1, 0], [1, 1], [0, 1], n);
    }
    return true;
  }

  // Remaining Shell Select walls (e1 WSW & e2 SSE rear): clean Alucobond + steel delivery door + Shell fascia
  f.face(0, L, -0.50, 0.36, 0.015, darkMetal);
  f.face(0, L, 0.36, fY0, 0, alucobond);
  drawShellFascia();
  if (i === 2 && L > 10) {
    f.box(L * 0.5 - 0.85, L * 0.5 + 0.85, 0.04, 2.30, -0.02, 0.08, darkMetal);
  }
  return true;
}

// Ribbed Industrial Production Hall helper (#4215, #4214, #4216, #4217 RISO-R & #4144 Mlyn Warehouse)
function renderFactoryHallWall(b, i, builder, base, opts) {
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n} = f;
  const H = Math.max(5.5, b.h || 7.2);
  const cladding = paint(opts.wallHex || 'c8cdd2');
  const pilaster = paint(opts.ribHex || '9ba2ab');
  const plinth = paint('7b8088');
  const darkMetal = paint('2a3038');
  const doorGrey = paint('444c56');

  const yPlinth = opts.plinthH ?? 1.05;
  const cB = opts.clereB ?? (H - 2.75);
  const cT = opts.clereT ?? (H - 1.35);
  const hasClerestory = opts.clerestory && L >= 8.0 && cT < H - 0.45 && cB > yPlinth + 0.6;
  const gates = opts.gates || [];

  const holes = [];
  if (hasClerestory) {
    // Segmented factory clerestory window ribbons between structural steel pilasters
    const bays = Math.max(1, Math.round((L - 1.6) / 6.0));
    const step = (L - 1.6) / bays;
    for (let k = 0; k < bays; k++) {
      const l = 0.8 + k * step + 0.22, r = 0.8 + (k + 1) * step - 0.22;
      if (r - l > 1.2) holes.push({l, r, b: cB, t: cT, kind: 'clere'});
    }
  }
  for (const gu of gates) {
    if (gu - 2.1 > 0.6 && gu + 2.1 < L - 0.6) {
      holes.push({l: gu - 1.95, r: gu + 1.95, b: 0.04, t: Math.min(4.05, cB - 0.25), kind: 'gate'});
    }
  }

  if (holes.length) {
    perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.55, H, holes, cladding);
  } else {
    f.face(0, L, -0.55, H, 0, cladding);
  }

  // Heavy industrial concrete plinth (broken cleanly at loading bay gates)
  let cur = 0;
  for (const h of holes.filter(q => q.kind === 'gate').sort((x, y) => x.l - y.l)) {
    if (h.l > cur) f.face(cur, h.l, -0.55, yPlinth, 0.018, plinth);
    cur = h.r;
  }
  if (L > cur) f.face(cur, L, -0.55, yPlinth, 0.018, plinth);

  // Structural vertical steel pilasters every ~6.0 m + crisp horizontal sandwich-panel joint seams + dark coping
  if (L >= 6.0) {
    const bays = Math.max(1, Math.round((L - 1.6) / 6.0));
    const step = (L - 1.6) / bays;
    for (let k = 0; k <= bays; k++) {
      const pu = 0.8 + k * step;
      f.box(pu - 0.14, pu + 0.14, yPlinth, H - 0.32, 0, 0.07, pilaster);
    }
  }
  for (let sy = yPlinth + 1.1; sy < H - 0.5; sy += 1.15) {
    if (!hasClerestory || sy < cB - 0.08 || sy > cT + 0.08) {
      f.face(0, L, sy - 0.015, sy + 0.015, 0.010, pilaster);
    }
  }
  f.box(0, L, H - 0.32, H, -0.02, 0.14, darkMetal);

  // Render clerestory glass ribbons & sectional loading bay gates
  for (const q of holes) {
    if (q.kind === 'clere') {
      const d = -0.18;
      f.side(q.l, q.b, q.t, d, 0, 1, darkMetal);
      f.side(q.r, q.b, q.t, d, 0, -1, darkMetal);
      f.slab(q.l, q.r, q.t, d, 0, down, darkMetal);
      f.slab(q.l, q.r, q.b, d, 0, up, darkMetal);
      f.face(q.l, q.r, q.b, q.t, d, undefined, 'shopGlass');
      const cols = Math.max(2, Math.round((q.r - q.l) / 1.55));
      for (let m = 0; m <= cols; m++) {
        const mx = q.l + (q.r - q.l) * m / cols;
        f.box(mx - 0.03, mx + 0.03, q.b, q.t, d, d + 0.07, darkMetal);
      }
      f.box(q.l, q.r, q.b - 0.03, q.b + 0.03, d, 0.06, darkMetal);
    } else if (q.kind === 'gate') {
      const d = -0.18;
      f.side(q.l, q.b, q.t, d, 0, 1, darkMetal);
      f.side(q.r, q.b, q.t, d, 0, -1, darkMetal);
      f.slab(q.l, q.r, q.t, d, 0, down, darkMetal);
      f.face(q.l, q.r, q.b, q.t, d, doorGrey);
      // Sectional steel gate horizontal ribs + vision strip
      for (let gy = q.b + 0.65; gy < q.t - 0.25; gy += 0.65) {
        f.box(q.l + 0.05, q.r - 0.05, gy - 0.02, gy + 0.02, d, d + 0.05, darkMetal);
      }
      f.face(q.l + 0.25, q.r - 0.25, q.t - 1.10, q.t - 0.65, d + 0.03, undefined, 'shopGlass');
      // Steel loading dock hood
      f.box(q.l - 0.25, q.r + 0.25, q.t, q.t + 0.14, 0, 0.85, darkMetal);
    }
  }
  return true;
}

// #4218 — RISO-R 2-Storey Industrial Admin Wing (ribbon office windows + RISO-R signboard)
function renderRisoAdmin4218(b, i, builder, base, mats) {
  const f = localFacade47(b, i, builder, base);
  const {L, a, c, n, p} = f;
  const H = Math.max(7.2, b.h || 7.5);
  const cladding = paint('d6dade');
  const accentBand = paint('b82630');
  const darkMetal = paint('2a3038');
  const plinth = paint('6e737b');

  if (L < 3.4) {
    f.face(0, L, -0.55, 0.65, 0.012, plinth);
    f.face(0, L, 0.65, H, 0, cladding);
    f.box(0, L, H - 0.28, H, -0.02, 0.10, darkMetal);
    return true;
  }

  // Continuous horizontal office ribbon windows on floors 1 & 2 (no residential apartment grids!)
  const holes = [
    {l: 0.75, r: L - 0.75, b: 1.25, t: 2.80},
    {l: 0.75, r: L - 0.75, b: 4.35, t: 5.90},
  ];
  perforatedWall(builder, f.at(0, 0), [a, c], n, L, base, -0.55, H, holes, cladding);
  f.face(0, L, -0.55, 0.65, 0.015, plinth);
  f.box(0, L, 3.25, 3.65, 0, 0.06, accentBand);
  f.box(0, L, H - 0.28, H, -0.02, 0.12, darkMetal);
  for (const q of holes) {
    const d = -0.18;
    f.side(q.l, q.b, q.t, d, 0, 1, darkMetal);
    f.side(q.r, q.b, q.t, d, 0, -1, darkMetal);
    f.slab(q.l, q.r, q.t, d, 0, down, darkMetal);
    f.slab(q.l, q.r, q.b, d, 0, up, darkMetal);
    f.face(q.l, q.r, q.b, q.t, d, undefined, 'shopGlass');
    const cols = Math.max(2, Math.round((q.r - q.l) / 1.65));
    for (let m = 0; m <= cols; m++) {
      const mx = q.l + (q.r - q.l) * m / cols;
      f.box(mx - 0.03, mx + 0.03, q.b, q.t, d, d + 0.08, darkMetal);
    }
  }
  // RISO-R signboard on north-facing Košická cesta facade (e22 / e26)
  if (i === 22 && L >= 5.0) {
    const rMat = ensureRisoSignMat(mats);
    if (rMat) {
      f.box(0.45, L - 0.45, 5.95, 7.12, 0, 0.14, darkMetal);
      builder.addQuad(rMat, p(0.52, 6.00, 0.15), p(L - 0.52, 6.00, 0.15),
        p(L - 0.52, 7.07, 0.15), p(0.52, 7.07, 0.15), [0, 0], [1, 0], [1, 1], [0, 1], n);
    }
  }
  return true;
}

// 2024 orthophoto-verified rooftop solar panel arrays on RISO-R production halls #4215 & #4214
export function renderRisoSolarRoof161(b, builder, yTop) {
  if (b.i !== 4215 && b.i !== 4214) return;
  const pvDark = paint('1e2c40');
  const frameAl = paint('9ba4ae');
  const rows = b.i === 4215
    ? {x0: -1683, x1: -1637, z0: -1007, z1: -981}
    : {x0: -1629, x1: -1599, z0: -1005, z1: -975};
  for (let z = rows.z0; z < rows.z1 - 2.0; z += 3.1) {
    const zA = z, zB = z + 1.85;
    const y0 = yTop + 0.16, y1 = yTop + 0.58;
    // South-tilted PV panel row + aluminum support rails
    builder.addQuad('plasterClean',
      [rows.x0, y0, zB], [rows.x1, y0, zB], [rows.x1, y1, zA], [rows.x0, y1, zA],
      [0, 0], [12, 0], [12, 1], [0, 1], [0, 0.96, 0.28], pvDark);
    builder.addQuad('plasterClean',
      [rows.x0, yTop + 0.10, zA], [rows.x1, yTop + 0.10, zA], [rows.x1, y1, zA], [rows.x0, y1, zA],
      [0, 0], [12, 0], [12, 1], [0, 1], [0, 0, -1], frameAl);
  }
}

export function renderKosickaIndustrial161(b, i, builder, base, dem, mats) {
  if (b.i === 4129) return renderShellShop4129(b, i, builder, base, mats);
  if (b.i === 4218) return renderRisoAdmin4218(b, i, builder, base, mats);
  if (b.i === 4215) {
    return renderFactoryHallWall(b, i, builder, base, {
      wallHex: 'c8cdd2', ribHex: '969ea8',
      clerestory: [3, 4, 10, 11].includes(i),
      gates: i === 4 ? [6.5] : i === 11 ? [8.5, 18.0, 27.5] : [],
    });
  }
  if (b.i === 4214) {
    return renderFactoryHallWall(b, i, builder, base, {
      wallHex: 'c4c9cf', ribHex: '949ca6',
      clerestory: [3, 7].includes(i),
      gates: i === 3 ? [10.0, 22.0] : [],
    });
  }
  if (b.i === 4216 || b.i === 4217) {
    return renderFactoryHallWall(b, i, builder, base, {
      wallHex: 'bfc5cb', ribHex: '9098a2',
      clerestory: true,
      gates: [],
    });
  }
  if (b.i === 4144) {
    // 89.3 m industrial warehouse hall directly along Košická cesta in front of #4137 grain silo
    return renderFactoryHallWall(b, i, builder, base, {
      wallHex: 'bcc3ca', ribHex: '8b949e',
      plinthH: 0.90, clereB: 3.85, clereT: 5.05,
      clerestory: [0, 1, 5, 6, 7].includes(i),
      gates: i === 5 ? [14.0, 30.0, 46.0] : i === 1 ? [11.5] : [],
    });
  }
  return false;
}
