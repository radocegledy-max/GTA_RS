import { Color } from 'three';

// Košická cesta missing commercial/industrial halls & fuel station (measured 1:1 from
// 2024 GKÚ Ortofotomapa + 271,103 SRF1 laser returns on x=220..385, z=-850..-725):
//  1) Hall A (North logistics/commercial hall along Košická cesta): 62 m × 18 m, H = 8.48 m, #636f89
//  2) Hall B (West industrial hall perpendicular to Hall A):        50 m × 20 m, H = 7.04 m, #4b5368
//  3) Fuel Station (Pumpa) beside the Košická cesta roundabout:     illuminated canopy + shop + 3 fuel islands + price totem

const col = hex => new Color(hex).toArray();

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

function buildHall(builder, dem, grid, p0, p1, depth, H, wallHex, trimHex, roofHex, hasSkylights, numDoors) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
  const L = Math.hypot(dx, dz);
  const tx = dx / L, tz = dz / L;
  // Inward perpendicular toward the yard (+v goes from front p0->p1 to rear)
  const nx = -tz, nz = tx;
  const corners = [
    p0,
    p1,
    [p1[0] + nx * depth, p1[1] + nz * depth],
    [p0[0] + nx * depth, p0[1] + nz * depth],
  ];
  grid.addPolygon(corners);
  const hs = corners.map(([x, z]) => dem.heightAt(x, z));
  const yBase = hs.reduce((a, b) => a + b, 0) / 4 + 0.08;
  const yMin = Math.min(...hs) - 0.85;
  const yTop = yBase + H;

  const WALL = col(wallHex);
  const TRIM = col(trimHex);
  const ROOF = col(roofHex);
  const PLINTH = col('#6c7178');
  const DOOR = col('#38404a');
  const SKY = col('#9bb8cf');

  // Concrete plinth + main insulated steel-panel hall shell + roof coping
  addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, 0, L, yMin, yBase + 0.45, 0, depth, PLINTH);
  addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, 0, L, yBase + 0.45, yTop - 0.35, 0, depth, WALL);
  addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, -0.12, L + 0.12, yTop - 0.35, yTop + 0.08, -0.12, depth + 0.12, TRIM);
  addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, 0.15, L - 0.15, yTop, yTop + 0.12, 0.15, depth - 0.15, ROOF, 'roofBitumen');

  // Continuous horizontal accent band & ribbon office windows along road-facing front (v = 0)
  addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, 0.4, L - 0.4, yTop - 1.55, yTop - 1.25, -0.06, 0.02, TRIM);
  const nWins = Math.max(4, Math.floor((L - 4) / 4.8));
  const wStep = (L - 3.6) / nWins;
  for (let k = 0; k < nWins; k++) {
    const u = 1.8 + (k + 0.5) * wStep;
    const hw = Math.min(1.55, wStep * 0.36);
    const p = (uu, y, d) => [p0[0] + tx * uu + nx * d, y, p0[1] + tz * uu + nz * d];
    builder.addQuad('shopGlass', p(u + hw, yTop - 3.1, -0.05), p(u - hw, yTop - 3.1, -0.05), p(u - hw, yTop - 1.7, -0.05), p(u + hw, yTop - 1.7, -0.05), [0, 0], [1, 0], [1, 1], [0, 1], [-nx, 0, -nz]);
  }

  // Sectional industrial loading bay doors along yard-facing side (v = depth)
  for (let k = 0; k < numDoors; k++) {
    const u = 4.5 + ((L - 9.0) * (k + 0.5)) / numDoors;
    addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, u - 2.1, u + 2.1, yBase, yBase + 4.1, depth - 0.04, depth + 0.08, DOOR);
    // Horizontal door slats
    for (let s = 1; s <= 4; s++) {
      const sy = yBase + s * 0.82;
      addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, u - 2.05, u + 2.05, sy - 0.02, sy + 0.02, depth + 0.06, depth + 0.11, TRIM);
    }
  }

  // Rooftop skylight strip matching 2024 GKÚ orthophoto on Hall A
  if (hasSkylights) {
    for (let k = 0; k < 6; k++) {
      const u0 = 4.0 + k * ((L - 8.0) / 6);
      const u1 = u0 + ((L - 8.0) / 6) - 1.6;
      addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, u0, u1, yTop + 0.10, yTop + 0.65, depth * 0.34, depth * 0.66, SKY);
    }
  }

  // End-gable facade detailing (east gable facing roundabout fuel station + west gable):
  // horizontal accent trim, vertical steel pilaster ribs, upper office windows & staff entrance canopy
  for (const endU of [0, L]) {
    const isEast = endU === L;
    const sgn = isEast ? 1 : -1;
    const outX = tx * sgn, outZ = tz * sgn;
    const uOut = endU + sgn * 0.05;
    const uTrim0 = isEast ? L - 0.02 : -0.08;
    const uTrim1 = isEast ? L + 0.08 : 0.02;
    addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, uTrim0, uTrim1, yTop - 1.55, yTop - 1.25, 0.3, depth - 0.3, TRIM);
    // Vertical steel cladding ribs across gable width
    const uRib0 = isEast ? L - 0.02 : -0.06;
    const uRib1 = isEast ? L + 0.06 : 0.02;
    for (let rv = 2.8; rv < depth - 2.0; rv += 3.6) {
      addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, uRib0, uRib1, yBase + 0.45, yTop - 0.35, rv - 0.07, rv + 0.07, TRIM);
    }
    // 2 upper gable office windows
    for (const wv of [depth * 0.28, depth * 0.72]) {
      const gp = (uu, y, v) => [p0[0] + tx * uu + nx * v, y, p0[1] + tz * uu + nz * v];
      const hw = 1.65;
      if (isEast) {
        builder.addQuad('shopGlass', gp(uOut, yTop - 3.05, wv + hw), gp(uOut, yTop - 3.05, wv - hw), gp(uOut, yTop - 1.7, wv - hw), gp(uOut, yTop - 1.7, wv + hw), [0, 0], [1, 0], [1, 1], [0, 1], [outX, 0, outZ]);
      } else {
        builder.addQuad('shopGlass', gp(uOut, yTop - 3.05, wv - hw), gp(uOut, yTop - 3.05, wv + hw), gp(uOut, yTop - 1.7, wv + hw), gp(uOut, yTop - 1.7, wv - hw), [0, 0], [1, 0], [1, 1], [0, 1], [outX, 0, outZ]);
      }
    }
    // Staff entrance door + anthracite canopy on the roundabout-facing east gable of Hall A
    if (isEast && hasSkylights) {
      const dv = depth * 0.28;
      addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, L - 0.02, L + 0.10, yBase, yBase + 2.35, dv - 0.95, dv + 0.95, DOOR);
      addOrientedBox(builder, p0[0], p0[1], tx, tz, nx, nz, L, L + 1.15, yBase + 2.40, yBase + 2.58, dv - 1.35, dv + 1.35, TRIM);
    }
  }
}

export function buildKosickaHalls90(builder, dem, grid) {
  // 1) Hall A: North logistics/commercial hall right beside Košická cesta (SRF1: 5,469 pts, H=8.48 m, #636f89)
  buildHall(builder, dem, grid, [281.5, -838.0], [337.5, -810.0], 17.5, 8.48, '#6c7991', '#384354', '#a5abb3', true, 4);

  // 2) Hall B: West industrial hall perpendicular to Hall A (SRF1: 1,699 pts, H=7.04 m, #4b5368)
  buildHall(builder, dem, grid, [250.0, -826.0], [228.0, -781.0], 19.5, 7.04, '#545d72', '#313744', '#b0b5bc', false, 3);

  // 3) Košická cesta Roundabout Fuel Station (Pumpa): canopy + convenience shop + 3 pump islands + price totem
  const ox = 351.0, oz = -790.5;
  const ang = 0.46; // aligned parallel to Košická cesta roundabout approach
  const tx = Math.cos(ang), tz = Math.sin(ang);
  const nx = -tz, nz = tx;
  const gP = dem.heightAt(ox, oz) + 0.06;
  const gMin = gP - 0.85;

  const CANOPY_RED = col('#c82028');
  const CANOPY_WHITE = col('#f1f3f5');
  const CANOPY_DARK = col('#2b313a');
  const CANOPY_SOFFIT = col('#d8dce2');
  const SHOP_WALL = col('#e5e8ec');
  const ISLAND_CONC = col('#9b9fa6');
  const PUMP_BODY = col('#d42d2d');
  const PUMP_SCREEN = col('#1e2630');

  // Paved fuel forecourt slab
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -12.5, 12.5, gMin, gP + 0.04, -8.5, 11.5, col('#8c9096'), 'sidewalk');

  // Cantilevered fuel canopy (20 m × 10 m, clear height 4.65 m, fascia 4.65..5.65 m)
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -10.0, 10.0, gP + 4.65, gP + 4.82, -5.0, 5.0, CANOPY_SOFFIT);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -10.1, 10.1, gP + 4.82, gP + 5.26, -5.1, 5.1, CANOPY_WHITE);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -10.15, 10.15, gP + 5.26, gP + 5.62, -5.15, 5.15, CANOPY_RED);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -10.05, 10.05, gP + 5.62, gP + 5.72, -5.05, 5.05, CANOPY_DARK);

  // 4 steel support columns + 3 raised fuel pump islands with dispensers
  for (const cu of [-5.8, 5.8]) {
    for (const cv of [-2.0, 2.0]) {
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, cu - 0.22, cu + 0.22, gP, gP + 4.68, cv - 0.22, cv + 0.22, CANOPY_DARK);
    }
  }
  for (const iu of [-5.8, 0.0, 5.8]) {
    addOrientedBox(builder, ox, oz, tx, tz, nx, nz, iu - 0.65, iu + 0.65, gP, gP + 0.18, -3.2, 3.2, ISLAND_CONC);
    for (const dv of [-1.2, 1.2]) {
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, iu - 0.42, iu + 0.42, gP + 0.18, gP + 1.95, dv - 0.28, dv + 0.28, PUMP_BODY);
      addOrientedBox(builder, ox, oz, tx, tz, nx, nz, iu - 0.34, iu + 0.34, gP + 1.12, gP + 1.75, dv - 0.31, dv + 0.31, PUMP_SCREEN);
    }
  }
  grid.addPolygon([
    [ox + tx * (-6.5) + nx * (-3.2), oz + tz * (-6.5) + nz * (-3.2)],
    [ox + tx * (6.5) + nx * (-3.2), oz + tz * (6.5) + nz * (-3.2)],
    [ox + tx * (6.5) + nx * (3.2), oz + tz * (6.5) + nz * (3.2)],
    [ox + tx * (-6.5) + nx * (3.2), oz + tz * (-6.5) + nz * (3.2)],
  ]);

  // Adjacent glazed gas-station shop building (14 m × 6.5 m, H = 4.2 m)
  const sV0 = 6.2, sV1 = 12.6;
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -7.2, 7.2, gMin, gP + 3.55, sV0, sV1, SHOP_WALL);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -7.4, 7.4, gP + 3.55, gP + 4.25, sV0 - 0.35, sV1 + 0.2, CANOPY_RED);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -7.35, 7.35, gP + 4.25, gP + 4.38, sV0 - 0.3, sV1 + 0.15, CANOPY_DARK);
  const p = (u, y, v) => [ox + tx * u + nx * v, y, oz + tz * u + nz * v];
  builder.addQuad('shopGlass', p(6.0, gP + 0.35, sV0 - 0.04), p(-6.0, gP + 0.35, sV0 - 0.04), p(-6.0, gP + 3.25, sV0 - 0.04), p(6.0, gP + 3.25, sV0 - 0.04), [0, 0], [4, 0], [4, 1], [0, 1], [-nx, 0, -nz]);
  grid.addPolygon([
    [ox + tx * (-7.2) + nx * sV0, oz + tz * (-7.2) + nz * sV0],
    [ox + tx * (7.2) + nx * sV0, oz + tz * (7.2) + nz * sV0],
    [ox + tx * (7.2) + nx * sV1, oz + tz * (7.2) + nz * sV1],
    [ox + tx * (-7.2) + nx * sV1, oz + tz * (-7.2) + nz * sV1],
  ]);

  // Illuminated highway fuel price totem beside Košická cesta
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -11.8, -10.2, gMin, gP + 6.4, -7.4, -6.7, CANOPY_DARK);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -11.7, -10.3, gP + 4.9, gP + 6.2, -7.44, -6.66, CANOPY_RED);
  addOrientedBox(builder, ox, oz, tx, tz, nx, nz, -11.6, -10.4, gP + 2.6, gP + 4.7, -7.43, -6.67, CANOPY_WHITE);
}
