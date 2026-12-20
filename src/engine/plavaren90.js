import { Color } from 'three';
import {poolGlazingWidth as HALL_W,renderMeasuredFront} from './measuredFronts.js';
import {renderCivicFace53} from './civicFaces53.js';

// Mestská plaváreň (#908). Long glass wall in 908_15, recessed
// return in 908_18 and triangular cheek in 908_19. SRF1 and GKÚ
// HRES show two rust-coloured sloping panels with a 5.6 m gap.

const CLAD_SILVER = new Color('#cfd5dc').toArray();
const OCHRE_TILE = new Color('#c2a572').toArray();
const OCHRE_BAND = new Color('#ad905e').toArray();
const PLINTH_GREY = new Color('#9fa4ab').toArray();
const BRONZE_MULL = new Color('#5c463d').toArray();
const CORAL_FIN = new Color('#a65d4c').toArray();
const ROOF_DARK = new Color('#4d5764').toArray();
const SIGN_WHITE = new Color('#f2f3f5').toArray();

// Local axis along the long SW pool-hall edge: [-1283.6, -40.4] -> [-1242.3, -19.1]
const OX = -1283.6, OZ = -40.4;
const EX = -1242.3 - OX, EZ = -19.1 - OZ, ELEN = Math.hypot(EX, EZ);
const UX = EX / ELEN, UZ = EZ / ELEN;     // ESE along pool hall (46.47 m)
const VX = UZ, VZ = -UX;                  // NNE inward across pool hall

const WEST_H=10.64, EAST_H=12.32;
const LOW_WING_H = 6.35; // 2-storey ochre ceramic-tiled entrance wing (wm_Kryta_plavaren.jpg)

function localUV(x, z) {
  return [(x - OX) * UX + (z - OZ) * UZ, (x - OX) * VX + (z - OZ) * VZ];
}

function hallRoofHeightAt(x, z) {
  const u = (x - OX) * UX + (z - OZ) * UZ;
  const t = Math.max(0, Math.min(1, u / HALL_W));
  return WEST_H+t*(EAST_H-WEST_H);
}

function isLowWingPoint(x, z) {
  const [u, v] = localUV(x, z);
  return v > 25.05 || u < -0.5;
}

function addWallQuad(builder, mat, a0, b0, b1, a1, n, col) {
  const w = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]);
  const h = Math.abs(a1[1] - a0[1]);
  builder.addQuad(mat, a0, b0, b1, a1, [0, 0], [w / 4, 0], [w / 4, h / 4], [0, h / 4], n, col);
}

export function preparePlavaren90(models) {
  for (const b of models) {
    if (b.i !== 908 || b.p?.length!==24 || b.ho?.length || b.airborneRoof) continue;
    if (Math.hypot(b.p[15][0]-OX,b.p[15][1]-OZ)>.05) continue;
    b.plavaren90 = true;
    b.c = 'commercial';
    b.h = 11.4;
    b.surveyRidge = EAST_H;
    b.rise = 0.92;
    b.rf = { m: 'flat' };
    b.estimate = { source: 'scan', h: 11.4 };
  }
}

export function renderPlavaren90(b, builder, base, dem, colliderGrid, triangulateEarcut) {
  if (!b.plavaren90 || !b.p?.length) return false;
  const pts = b.p;
  colliderGrid.addPolygon(pts);
  const local=(u,v)=>[OX+UX*u+VX*v,OZ+UZ*u+VZ*v];
  const xyz=([x,z],h)=>[x,base+h,z];
  const front=local(HALL_W,0),rear=local(HALL_W,25),west=local(0,25);

  // Exterior walls of the 24-vertex footprint.
  //    - NE entrance/locker wing (v > 25m or u < -0.5m): real 2-storey (6.35m) warm ochre ceramic
  //      tile wing with continuous dark horizontal ribbon windows (wm_Kryta_plavaren.jpg)
  //    - SW main pool hall (v <= 25m, u >= -0.5m): tall 10.64–12.32m silver-white hall + glazed pool wall
  for (let i = 0; i < pts.length; i++) {
    if(i===18||i===19){
      renderCivicFace53(b,i,builder,base,dem,colliderGrid);
      continue;
    }
    if(i>=16&&i<=21)continue; // inclined returns and north step below
    const [x0, z0] = pts[i];
    const [x1, z1] = i===15?front:pts[(i + 1) % pts.length];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.15) continue;
    const tx = dx / len, tz = dz / len;
    const n = [-tz, 0, tx]; // outward normal for CCW polygon
    const g0 = Math.min(dem.heightAt(x0, z0), dem.heightAt(x1, z1)) - 0.5;
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
    const lowWing = isLowWingPoint(mx, mz);

    if (lowWing) {
      const yWingTop = base + LOW_WING_H;
      // Warm ochre ceramic-tiled 2-storey entrance & locker wing
      addWallQuad(builder, 'plasterClean', [x0, g0, z0], [x1, g0, z1], [x1, base + 0.55, z1], [x0, base + 0.55, z0], n, PLINTH_GREY);
      addWallQuad(builder, 'plasterClean', [x0, base + 0.55, z0], [x1, base + 0.55, z1], [x1, yWingTop, z1], [x0, yWingTop, z0], n, OCHRE_TILE);
      // Offset the coping from the warm tiled wall.
      const cx = n[0] * 0.045, cz = n[2] * 0.045;
      addWallQuad(
        builder, 'anthraciteMetal',
        [x0 + cx, yWingTop - 0.22, z0 + cz], [x1 + cx, yWingTop - 0.22, z1 + cz],
        [x1 + cx, yWingTop + 0.04, z1 + cz], [x0 + cx, yWingTop + 0.04, z0 + cz], n
      );
      // Continuous horizontal dark-framed ribbon windows on exposed facades >= 5 m
      if (len >= 5.0) {
        const pad = 0.85;
        const wx0 = x0 + tx * pad + n[0] * 0.025, wz0 = z0 + tz * pad + n[2] * 0.025;
        const wx1 = x1 - tx * pad + n[0] * 0.025, wz1 = z1 - tz * pad + n[2] * 0.025;
        const ya = base + 3.25, yb = base + 4.35;
        addWallQuad(builder, 'shopGlass', [wx0, ya, wz0], [wx1, ya, wz1], [wx1, yb, wz1], [wx0, yb, wz0], n);
        // Dark window mullions
        const panes = Math.max(3, Math.round((len - 2 * pad) / 1.55));
        for (let k = 0; k <= panes; k++) {
          const s = pad + ((len - 2 * pad) * k) / panes;
          const px0 = x0 + tx * (s - 0.045) + n[0] * 0.04, pz0 = z0 + tz * (s - 0.045) + n[2] * 0.04;
          const px1 = x0 + tx * (s + 0.045) + n[0] * 0.04, pz1 = z0 + tz * (s + 0.045) + n[2] * 0.04;
          addWallQuad(builder, 'plasterClean', [px0, ya, pz0], [px1, ya, pz1], [px1, yb, pz1], [px0, yb, pz0], n, BRONZE_MULL);
        }
        // Subtle ochre ceramic sill band & entrance signboard plate on SE parking facade (p22->p23)
        if (i === 22 && len > 12) {
          const sx0 = x0 + tx * 4.5 + n[0] * 0.06, sz0 = z0 + tz * 4.5 + n[2] * 0.06;
          const sx1 = x0 + tx * 10.5 + n[0] * 0.06, sz1 = z0 + tz * 10.5 + n[2] * 0.06;
          addWallQuad(builder, 'plasterClean', [sx0, base + 4.75, sz0], [sx1, base + 4.75, sz1], [sx1, base + 5.65, sz1], [sx0, base + 5.65, sz0], n, SIGN_WHITE);
        }
      }
      continue;
    }

    const h0 = base + hallRoofHeightAt(x0, z0);
    const h1 = base + hallRoofHeightAt(x1, z1);
    const yGlazeTop = base + 8.35;

    // The measured wall has a 2.24 m plinth below the first row.
    if (i===15) renderMeasuredFront(b,i,builder,base,dem);
    else addWallQuad(builder, 'plasterClean', [x0, g0, z0], [x1, g0, z1], [x1, yGlazeTop, z1], [x0, yGlazeTop, z0], n, PLINTH_GREY);
    // Upper metallic silver-white ribbed fascia band (8.35m..sloped roof, matches wm_Kryta_plavaren.jpg)
    addWallQuad(builder, 'plasterClean', [x0, yGlazeTop, z0], [x1, yGlazeTop, z1], [x1, h1, z1], [x0, h0, z0], n, CLAD_SILVER);
    // Offset the coping by 45 mm and stop at the measured cap.
    const cx = n[0] * 0.045, cz = n[2] * 0.045;
    addWallQuad(
      builder, 'anthraciteMetal',
      [x0 + cx, h0 - 0.26, z0 + cz], [x1 + cx, h1 - 0.26, z1 + cz],
      [x1 + cx, h1, z1 + cz], [x0 + cx, h0, z0 + cz], n
    );

  }

  // The wing deck wraps the hall. It must not pass through the
  // upper window row or protrude beyond the inclined end walls.
  const wing=[...pts.slice(22),...pts.slice(0,15),west];
  const { indices, allPts } = triangulateEarcut(wing);
  for(let i=0;i<indices.length;i+=3){
    const tri=[0,1,2].map(j=>allPts[indices[i+j]]);
    builder.addTri('plasterClean',...tri.map(p=>xyz(p,LOW_WING_H)),
      ...tri.map(([x,z])=>[x/8,z/8]),[0,1,0],ROOF_DARK,true);
  }
  // Follow the measured recess corners exactly along the upper deck.
  const edge=[front,pts[18],pts[19],rear];
  const roof=[pts[15],...edge,west];
  for(let i=1;i<roof.length-1;i++){
    const tri=[roof[0],roof[i],roof[i+1]];
    builder.addTri('plasterClean',...tri.map(p=>xyz(p,p===pts[15]||p===west?WEST_H:EAST_H)),
      ...tri.map(([x,z])=>[x/8,z/8]),[0,1,0],ROOF_DARK,true);
  }
  const cap=(p,q,lo,h1,h2,n,tint=CLAD_SILVER)=>
    addWallQuad(builder,'plasterClean',xyz(p,lo),xyz(q,lo),xyz(q,h2),xyz(p,h1),n,tint);
  cap(pts[14],west,LOW_WING_H,WEST_H,WEST_H,[-UX,0,-UZ]);
  cap(west,rear,LOW_WING_H,WEST_H,EAST_H,[VX,0,VZ]);
  cap(pts[22],rear,-1.5,LOW_WING_H,LOW_WING_H,[VX,0,VZ]);

  // At V=0..6.5 and 12.2..25 the exterior runs from U≈46.4 at
  // ground level to U≈42.4 at the roof. Between them the two rows
  // of windows on edge 18 must remain visible from outside.
  const foot=.10;
  for(const [i,l,r] of [[16,front,pts[18]],[20,pts[19],rear]]){
    const p=pts[i],q=pts[i+1];
    cap(p,q,-1.5,foot,foot,[UX,0,UZ],PLINTH_GREY);
    builder.addQuad('plasterClean',xyz(p,foot),xyz(q,foot),xyz(r,EAST_H),xyz(l,EAST_H),
      [0,0],[1,0],[1,1],[0,1],[UX,0,UZ],CORAL_FIN,true);
    for(const [a,c,sign] of [[l,p,-1],[r,q,1]]){
      const n=[VX*sign,0,VZ*sign];
      if(c!==pts[20])cap(a,c,-1.5,foot,foot,n,PLINTH_GREY);
      builder.addTri('plasterClean',xyz(a,foot),xyz(c,foot),xyz(a,EAST_H),
        [0,0],[1,0],[0,3],n,CLAD_SILVER);
    }
  }
  return true;
}
