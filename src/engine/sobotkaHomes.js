import {isZanovska107,zanovska107} from './sobotkaZanovska107.js';
import {isHip106,hip106} from './sobotkaHips106.js';
import {slabInfo105,slabFittings105} from './sobotkaSlabs105.js';
import {roofCovers104} from './sobotkaCovers104.js';
import {sobotkaSolar103} from './sobotkaSolar103.js';
import earcut from 'earcut';
import homes from '../data/sobotka-homes.json' with {type:'json'};
import {pitchedInfo108,pitchedPanels108} from './sobotkaPitched108.js';
import {isGable109,gable109} from './sobotkaGable109.js';
import {isCross110,cross110} from './sobotkaCross110.js';
import {isHip111,hip111} from './sobotkaHip111.js';
import {isWings112,wings112} from './sobotkaWings112.js';
import {isTerrace113,terrace113} from './sobotkaTerrace113.js';
import {isSouth114,south114} from './sobotkaSouth114.js';
import {preparePair115,pairedRoof115} from './sobotkaPair115.js';
import {isValley116,valley116} from './sobotkaValley116.js';
import {isPorch117,preparePorch117,porch117} from './sobotkaPorch117.js';
import {isDormers118,dormers118} from './sobotkaDormers118.js';
import {isTwin119,twin119} from './sobotkaTwin119.js';
import {isCorner120,corner120} from './sobotkaCorner120.js';
import {isBanks121,banks121} from './sobotkaBanks121.js';
import {isSteps122,steps122} from './sobotkaSteps122.js';
import {parallel123,parallelGable123} from './sobotkaParallel123.js';
import {isReturn124,return124} from './sobotkaReturn124.js';
import {isCanopy125,prepareCanopy125,canopy125} from './sobotkaCanopy125.js';
import {isFields126,fields126} from './sobotkaFields126.js';
import {isGables127,gables127} from './sobotkaGables127.js';
import {isHips128,hips128} from './sobotkaHips128.js';
import {isDormer129,dormer129} from './sobotkaDormer129.js';
import {isTrio130,trio130} from './sobotkaTrio130.js';
import {isRails131,prepareRails131,rails131} from './sobotkaRails131.js';
import {isSlate132,slate132} from './sobotkaSlate132.js';
import {isJoints133,joints133,prepareJoints133} from './sobotkaJoints133.js';
import {isWest134,west134,prepareWest134} from './sobotkaWest134.js';
import {isDeck135,deck135,prepareDeck135} from './sobotkaDeck135.js';
import {isPanes136,panes136,preparePanes136} from './sobotkaPanes136.js';
import {isJoin137,join137,prepareJoin137} from './sobotkaJoin137.js';
import {isDrive138,drive138,prepareDrive138} from './sobotkaDrive138.js';
import {isSix139,six139,prepareSix139} from './sobotkaSix139.js';
import {isRing140,ring140,prepareRing140} from './sobotkaRing140.js';
import {isCourt141,court141,prepareCourt141} from './sobotkaCourt141.js';
import {isShift142,shift142,prepareShift142} from './sobotkaShift142.js';
import {isFan143,fan143,prepareFan143} from './sobotkaFan143.js';
import {isDiagonal144,diagonal144,prepareDiagonal144} from './sobotkaDiagonal144.js';
import {isElbow145,elbow145,prepareElbow145} from './sobotkaElbow145.js';
import {isAwnings146,awnings146,prepareAwnings146} from './sobotkaAwnings146.js';
import {isCascade147,cascade147,prepareCascade147} from './sobotkaCascade147.js';
import {isBays148,bays148,prepareBays148} from './sobotkaBays148.js';
import {isRadial149,radial149,prepareRadial149} from './sobotkaRadial149.js';
import {isWalk150,walk150,prepareWalk150} from './sobotkaWalk150.js';
import access from '../data/sobotka-access.json' with {type:'json'};

// Run before surveyHeights. Keep calibrated elevations, wall footprints and
// IDs in the normal pipeline, including subsequent edits to cornice heights.
// Projected MV SR address points for Sobôtka 92–99, in metres along the
// western elevation from its first vertex. These approximate the two
// accesses on each matching block. The registered points are up to 2 m
// behind the facade, so the numbers describe axes, not surveyed thresholds.
const slabAccess = {
  6059: [3,9.2,23.8],
  6232: [3,9.3,24.6],
  6244: [2,9.1,24.7],
  6312: [3,8.5,25.2],
};

// Only these reviewed secondary buildings have a matching INSPIRE BU use
// and no registered doorway. Some footprints, notably 6327, 6408 and 6422,
// have no convincing visible roof in the ortho. Retain the survey outline
// but never generate a residential entrance just from street proximity.
const outbuildings = new Set([6087,6160,6196,6236,6252,6327,6408,6409,6422]);

// SRF1 point-cloud measured daylight wall albedos for the 10 scanned Sobôtka houses.
const srf1SobotkaPaint = {
  6064: '#c8a8ab', // 6,559 pts (#986269)
  6082: '#c2c7ce', // 12,516 pts (#727983)
  6089: '#dad5df', // 3,135 pts (westHomeFronts measured)
  6092: '#c4c1cc', // 9,798 pts (#7a7685)
  6120: '#d4cbd3', // 531 pts (#a79ba5)
  6185: '#aeb6c4', // 1,657 pts (#4c5667)
  6209: '#cfc0b8', // 93 pts (#9f8a81)
  6211: '#b2b6c6', // 1,345 pts (#4a4f65)
  6219: '#c4b2ad', // 13,064 pts (#655554)
  6385: '#d4b5b8', // 2,316 pts (#a3777b)
};

// Authentic Gemer village plaster tones sampled from Sobôtka & Rimavská Sobota SRF1 scans
// (replaces the single uniform #eadfcf clone color on unscanned ZBGIS Sobôtka family homes).
const villagePlasters = [
  '#f0ede6', '#e9d3a8', '#dfbda6', '#c8d6c2', '#cfd4dc',
  '#ebe0c6', '#d8b7b6', '#e4e2da', '#e5cca0', '#cbd3cb',
  '#e7d6c5', '#d4d8df',
];

export function prepareSobotkaHomes(models,dem) {
  for (const b of models) {
    const plan = homes[b.i];
    if (!plan || b.c !== 'house' || !b.west) continue;
    // Apply measured SRF1 wall color where scanned, otherwise varied authentic village plaster.
    if (srf1SobotkaPaint[b.i]) {
      b.x = srf1SobotkaPaint[b.i];
    } else if (!b.x || b.x === '#eadfcf') {
      const hIdx = Math.abs((b.i * 2654435761) >>> 0) % villagePlasters.length;
      b.x = villagePlasters[hIdx];
    }
    const registration=access[b.i];
    if(registration)b.sobotkaAccess=registration;
    if (registration?.axes) {
      b.houseEntry=Object.keys(registration.axes).map(Number);
      b.homeDoors=registration.axes;
    } else if (slabAccess[b.i]) {
      const [edge,...positions] = slabAccess[b.i];
      b.houseEntry = [edge];
      b.homeDoors = {[edge]:positions};
    } else if (plan.sections) {
      // The stepped rows have a common one-access-per-section plan.
      // Centred axes agree with the address points on the two long rows.
      b.houseEntry = plan.entry;
      b.homeDoors = {};
      for (const edge of plan.entry) {
        const [x,z] = b.p[edge], [a,c] = b.p[(edge+1)%b.p.length];
        b.homeDoors[edge] = [Math.hypot(a-x,c-z)/2];
      }
    } else if (plan.entry) b.houseEntry = plan.entry;
    if (plan.rgb) {
      b.r = plan.material;
      b.orthoRoofRgb = plan.rgb;
    }
    if (plan.flat) b.rf = {m:'flat'};
    else if (plan.faces || plan.gable) b.rf = {m:'hip',e:plan.eaves || b.p};
    const slab=slabInfo105(b);
    if(slab)b.orthoRoofRgb=slab.paint;
    const pitched=pitchedInfo108(b);
    if(pitched)b.orthoRoofRgb=pitched.paint;
    // Median slate over both slopes, excluding the three centre fields.
    if(isGable109(b))b.orthoRoofRgb=[2324,2321,1857];
    if(isCross110(b))b.orthoRoofRgb=[1239,1381,1304];
    if(isHip111(b))b.orthoRoofRgb=[943,2408,3336];
    if(isWings112(b))b.orthoRoofRgb=[515,830,1377];
    if(isTerrace113(b))b.orthoRoofRgb=[736,1317,1770];
    if(isValley116(b))b.orthoRoofRgb=[1367,2078,2064];
    preparePorch117(b);
    const parallel=parallel123(b);
    if(parallel)b.orthoRoofRgb=parallel.paint;
    prepareWalk150(b,dem);
    prepareRadial149(b);
    prepareBays148(b);
    prepareCascade147(b);
    prepareAwnings146(b);
    prepareElbow145(b);
    prepareDiagonal144(b);
    prepareFan143(b);
    prepareShift142(b);
    prepareCourt141(b,dem);
    prepareRing140(b);
    prepareSix139(b);
    prepareDrive138(b);
    prepareJoin137(b);
    preparePanes136(b);
    prepareDeck135(b);
    prepareWest134(b);
    prepareJoints133(b);
    if(isSlate132(b))b.orthoRoofRgb=[1570,1653,1451];
    prepareRails131(b);
    if(isTrio130(b))b.orthoRoofRgb=[442,1136,1860];
    if(isDormer129(b))b.orthoRoofRgb=[1598,1777,1471];
    if(isHips128(b))b.orthoRoofRgb=[1066,2400,3132];
    if(isGables127(b))b.orthoRoofRgb=[695,883,903];
    if(isFields126(b))b.orthoRoofRgb=[1111,1749,2073];
    prepareCanopy125(b);
    if(isReturn124(b))b.orthoRoofRgb=[891,1463,1647];
    if(isSteps122(b))b.orthoRoofRgb=[1533,4021,5495];
    if(isBanks121(b))b.orthoRoofRgb=[754,1602,2238];
    if(isCorner120(b))b.orthoRoofRgb=[2362,2394,1882];
    if(isTwin119(b))b.orthoRoofRgb=[631,1544,2187];
    if(isDormers118(b))b.orthoRoofRgb=[868,1685,2445];
    if(isSouth114(b))b.orthoRoofRgb=[2474,2616,2048];
    // The footprint-based slope can consume most of a low measured
    // building. Retain the BU top and cap the estimated rise so that
    // a ground-level entrance and lintel still fit below the cornice.
    if(registration?.top && b.rf.m==='hip'){
      const peak=registration.top-Math.max(0,b.yg-b.y0);
      if(peak>4 && peak-hipRise(b.rf.e)<2.55)
        b.westRise=Number((peak-2.85).toFixed(2));
    }
    if(outbuildings.has(b.i) && registration?.ancillary && !registration.axes){
      b.c='ancillary';
      b.houseEntry=[];
    }
  }
}

// Run after the BU heights. Measurements refer to the current (yg + .14)
// frame. Keep the high return leg of the Čerenčany survey out of the fit.
export function prepareSobotkaHomeProfiles(models) {
  preparePair115(models);
  for(const b of models) {
    if(!b.west || b.c!=='house') continue;
    if(b.i===6372) {
      // Milana Rastislava Štefánika 4963/21: 3-storey modern flat-roof house
      // (confirmed on-site by user; previously defaulted to 3.68 m single-storey
      // because ZBGIS BU height was missing).
      b.h = 9.4;
      b.x = '#ebe4d6';
      continue;
    }
    if(b.rf?.m!=='hip') continue;
    if(b.i===6089) {
      // Tesco SRF1, first 11 m of the east wall from the south. The lower
      // plane fitted to 736 returns rises .464 m/m (90% within .15 m).
      // At the wall axis d=-.85 its elevation is 3.34 m over the model
      // datum. The 5.41 m half-span gives a 2.51 m rise. The lower ground
      // strip near the house lies within 40 cm of the datum, in contrast
      // to the road beyond the short bank, 1.4 m below it.
      b.h=3.34;
      b.rise=2.51;
      delete b.westRise;
      b.surveyRidge=5.85;
      b.calibrated=false;
      b.estimate={source:'scan',h:b.h};
    } else if(b.i===6209) {
      // Čerenčany: 91 returns over the short east wing, 0.422 m/m
      // (90% within .13 m). The facet spans 3.39 m at 0.583 of the
      // main hip height. The scan is shifted and lacks nearby ground:
      // constrain only the pitch, leave the eave and its source alone.
      b.rise=2.46;
    }
  }
}

// Match the hip allowance subtracted in surveyHeights from measured tops.
function hipRise(pts) {
  let length = 0, tx, tz;
  for (const [j,[x,z]] of pts.entries()) {
    const [a,c] = pts[(j+1)%pts.length];
    const d = Math.hypot(a-x,c-z);
    if (d>length) { length=d; tx=(a-x)/d; tz=(c-z)/d; }
  }
  const span = (u,v) => {
    const values=pts.map(([x,z])=>x*u+z*v);
    return Math.max(...values)-Math.min(...values);
  };
  return Math.min(3.2, Math.max(1.45, Math.min(span(tx,tz),span(-tz,tx))*.24));
}

function surface(builder, key, vertices, uv, rgb) {
  const indices=earcut(vertices.flatMap(([x,,z])=>[x,z]));
  for(let i=0;i<indices.length;i+=3) {
    const [a,b,c]=indices.slice(i,i+3);
    builder.addTri(key,vertices[a],vertices[b],vertices[c],uv[a],uv[b],uv[c],[0,1,0],rgb,true);
  }
}

// One UV frame per plane, including faces with several different ridge
// heights. Tile rows follow the edge, with the second coordinate measured
// on the slope, so the scale and phase agree across triangle boundaries.
function slope(builder, key, vertices, rgb) {
  const [[x,y,z],[a,,c]]=vertices;
  const length=Math.hypot(a-x,c-z), tx=(a-x)/length,tz=(c-z)/length;
  const uv=vertices.map(([px,py,pz])=>[
    ((px-x)*tx+(pz-z)*tz)/3.2, Math.hypot((px-x)*tz-(pz-z)*tx,py-y)/3.2
  ]);
  surface(builder,key,vertices,uv,rgb);
}

function rim(builder, ring, y, top, material) {
  for(const [j,[x,z]] of ring.entries()) {
    const [a,c]=ring[(j+1)%ring.length], length=Math.hypot(a-x,c-z);
    const u=length/4, v=top-y;
    builder.addQuad(material,[x,y,z],[a,y,c],[a,top,c],[x,top,z],
      [0,0],[u,0],[u,v],[0,v],[(z-c)/length,0,(a-x)/length]);
  }
}

// Sobôtka 117 (6089). Both dark banks and their breaks are visible on
// the GKÚ/NLC ortho. Coordinates in plan metres from vertex 2 along edge
// 2->1, then across the two slopes. Mount height and frame are estimates.
function solar6089(builder,pts,eave,rise) {
  const point=(x,d,h)=>{
    const u=x/26.70, v=d/10.82;
    const axis=k=>((1-u)*pts[2][k]+u*pts[1][k])*(1-v)+
      ((1-u)*pts[3][k]+u*pts[0][k])*v;
    return [axis(0),eave+rise*(1-Math.abs(2*v-1))+h,axis(1)];
  };
  const rect=(x,d,w,l,z,rgb)=>{
    builder.addQuad('plasterClean',point(x,d,z),point(x+w,d,z),point(x+w,d+l,z),point(x,d+l,z),
      [0,0],[w/8,0],[w/8,l/8],[0,l/8],[0,1,0],rgb,true);
  };
  for(const [x,d,columns,rows] of [[12.95,2.82,12,1],[18.02,6.63,7,2]]){
    const dx=1.05, dz=1.68;
    rect(x,d,columns*dx,rows*dz,.052,[.33,.36,.4]);
    for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
      const u=x+i*dx+.027, v=d+j*dz+.027;
      rect(u,v,dx-.054,dz-.054,.068,[.024,.043,.082]);
      rect(u,v+dz/2-.035,dx-.054,.016,.072,[.18,.21,.25]);
    }
  }
}

// #6064. Both GKÚ/NLC and RS_Sobotka_Ortho show the two main slope
// bands continuing to the ends, and changes of cover ~13 and ~33 m
// along the east eave. Retain the BU peak and the central wing valleys.
// Tints from GKÚ/NLC median sRGB [171,125,120], [168,180,178],
// [192,114,97] using sobotka_homes.tint on the original tile material.
function gables6064(builder,key,v,pts,yTop,peak) {
  const [x,,z]=v[5], dx=v[4][0]-x, dz=v[4][2]-z, length=Math.hypot(dx,dz);
  const station=([a,,b])=>((a-x)*dx+(b-z)*dz)/length;
  function cut(i,j,d) {
    const t=(d-station(v[i]))/(station(v[j])-station(v[i]));
    return v[i].map((a,k)=>a+(v[j][k]-a)*t);
  }
  // v[0..7] are the reversed eaves, v[8..13] the source skeleton.
  // Extend only tips 12 (south) and 10 (north). Keep the T-junction.
  for(const [a,b,i,j] of [[5,6,12,1],[3,4,10,3]]) {
    v[i]=[(v[a][0]+v[b][0])/2,peak,(v[a][2]+v[b][2])/2];
    // The BU wall is inset from the eave. Close the gable up to
    // the underside of both slopes, including the strip over the wall.
    const [u,w]=pts[j],[s,t]=pts[j+1], width=Math.hypot(s-u,t-w);
    const top=peak-(peak-v[a][1])*width/Math.hypot(v[a][0]-v[b][0],v[a][2]-v[b][2]);
    const n=[(w-t)/width,0,(s-u)/width];
    const l=[u,top,w], r=[s,top,t], tint=[.82,.74,.63];
    builder.addQuad('plasterClean',[u,yTop,w],[s,yTop,t],r,l,
      [0,0],[width/10,0],[width/10,(top-yTop)/10],[0,(top-yTop)/10],n,tint);
    builder.addTri('plasterClean',l,r,[(s+u)/2,peak,(w+t)/2],
      [0,0],[width/10,0],[width/20,(peak-top)/10],n,tint);
  }
  // Each cross section adds east eave, west eave and ridge in that order.
  // Reuse vertices 14..19 on both sides to avoid cracks in the slopes.
  v.push(cut(5,4,13.4),cut(6,7,13.4),cut(12,13,13.4),
         cut(5,4,33.2),cut(2,3,33.2),cut(11,10,33.2));
  const parts=[
    [[1.110,1.617,2.338],[[14,5,12,16],[6,15,16,12]]],
    [[1.028,3.232,5.084],[[17,14,16,13,11,19],[15,7,9,13,16],
      [2,18,19,11],[0,1,8],[1,2,11,13,9,8],[7,0,8,9]]],
    [[1.390,1.362,1.542],[[4,17,19,10],[18,3,10,19]]],
  ];
  for(const [color,faces] of parts)for(const face of faces)
    slope(builder,key,face.map(i=>v[i]),color);
}

export function renderSobotkaHome(b,yTop,builder,key,rgb) {
  const plan=homes[b.i];
  if (!plan || (b.c!=='house' && b.c!=='ancillary') || !b.west) return false;
  const pts=b.p;
  if (b.rf?.m==='flat') {
    sobotkaSolar103(b,yTop,builder);
    slabFittings105(b,yTop,builder);
  }
  const covers=b.rf?.m==='flat' ? roofCovers104(b) : null;
  if (b.rf?.m==='flat' && (covers || plan.sections)) {
    // All four rows share the measured plan, with each membrane sampled
    // independently. The interior joints reuse the exact same vertices.
    const regions=covers ?? plan.sections.map(([part,color])=>[part.map(j=>pts[j]),color]);
    for(const [part,color] of regions) {
      const corners=part.map(([x,z])=>[x,yTop+.08,z]);
      surface(builder,key,corners,corners.map(([x,,z])=>[x/5,z/5]),color.map(c=>c/1000));
    }
    rim(builder,pts,yTop,yTop+.42,'trimWhite');
    return true;
  }
  // An official low height may have ruled out a pitched roof entirely.
  if(b.rf?.m!=='hip' || (!plan.faces && !plan.gable)) return false;
  const edge=b.rf.e || pts;
  const rise=b.westRise ?? b.rise ?? hipRise(edge);
  const parallel=parallel123(b);
  if(parallel){
    parallelGable123(b,builder,yTop,rise,key,rgb,slope,parallel);
    return true;
  }
  if(isGable109(b)){
    gable109(b,builder,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isCross110(b)){
    cross110(b,builder,yTop,rise,key,rgb,slope);
    return true;
  }
  if (plan.gable) {
    const ring=plan.gableEdge ? [...pts.slice(1),pts[0]] : pts;
    const e=ring.map(([x,z])=>[x,yTop,z]);
    const tip=(a,c)=>[(a[0]+c[0])/2,yTop+rise,(a[2]+c[2])/2];
    const left=tip(e[0],e[1]), right=tip(e[2],e[3]);
    slope(builder,key,[e[1],e[2],right,left],rgb);
    slope(builder,key,[e[3],e[0],left,right],rgb);
    if(b.i===6089)solar6089(builder,pts,yTop,rise);
    for(const [j,peak] of [[0,left],[2,right]]) {
      const [x,z]=ring[j],[a,c]=ring[j+1], length=Math.hypot(a-x,c-z);
      builder.addTri('plasterClean',e[j],e[j+1],peak,[0,0],[length/10,0],[length/20,rise/10],
        [(z-c)/length,0,(a-x)/length],[.82,.74,.63]);
    }
    return true;
  }
  const lip=plan.eaves || isElbow145(b) || isDiagonal144(b) || isPanes136(b) ? .11 : 0;
  if (lip) rim(builder,edge,yTop,yTop+lip,'anthraciteMetal');
  if(isWings112(b)){
    wings112(b,builder,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isZanovska107(b)){
    zanovska107(b,builder,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isHip106(b)){
    hip106(b,builder,yTop,rise,key,rgb,slope);
    return true;
  }
  const vertices=edge.map(([x,z])=>[x,yTop+lip,z]).reverse();
  for(const [x,z,t] of plan.ridges) vertices.push([x,yTop+lip+t*(rise-lip),z]);
  if(isHip111(b)){
    hip111(builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isTerrace113(b)){
    terrace113(builder,vertices,plan.faces,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isSouth114(b)){
    south114(builder,vertices,plan.faces,key,rgb,slope);
    return true;
  }
  if(b.sobotkaPair115){
    pairedRoof115(b,builder,vertices,plan.faces,yTop,key,rgb,slope);
    return true;
  }
  if(isValley116(b)){
    valley116(builder,vertices,key,rgb,slope);
    return true;
  }
  if(isPorch117(b)&&edge.length===6){
    porch117(b,builder,vertices,key,rgb,slope);
    return true;
  }
  if(isDormers118(b)){
    dormers118(b,builder,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isTwin119(b)){
    twin119(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isCorner120(b)){
    corner120(b,builder,vertices,rise,key,rgb,slope);
    return true;
  }
  if(isBanks121(b)){
    banks121(builder,vertices,plan.faces,key,rgb,slope);
    return true;
  }
  if(isSteps122(b)){
    steps122(builder,vertices,plan.faces,key,rgb,slope);
    return true;
  }
  if(isReturn124(b)){
    return124(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isCanopy125(b)&&edge.length===12){
    canopy125(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isFields126(b)){
    fields126(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isGables127(b)){
    gables127(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isHips128(b)){
    hips128(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isDormer129(b)){
    dormer129(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isTrio130(b)){
    trio130(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isRails131(b)&&edge.length===13){
    rails131(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isSlate132(b)){
    slate132(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isJoints133(b)&&edge.length===8){
    joints133(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isWest134(b)&&edge.length===10){
    west134(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isDeck135(b)&&edge.length===12){
    deck135(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isPanes136(b)&&edge.length===12){
    panes136(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isJoin137(b)){
    join137(b,builder,vertices,yTop,rise,slope);
    return true;
  }
  if(isDrive138(b)&&edge.length===9){
    drive138(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isSix139(b)&&edge.length===16){
    six139(b,builder,vertices,yTop,rise,slope);
    return true;
  }
  if(isRing140(b)&&edge.length===22){
    ring140(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isCourt141(b)&&edge.length===12){
    court141(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isShift142(b)&&edge.length===18){
    shift142(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isFan143(b)&&edge.length===21){
    fan143(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isDiagonal144(b)&&edge.length===26){
    diagonal144(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isElbow145(b)&&edge.length===17){
    elbow145(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isAwnings146(b)&&edge.length===20){
    awnings146(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isCascade147(b)&&edge.length===16){
    cascade147(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isBays148(b)&&edge.length===20){
    bays148(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isRadial149(b)&&edge.length===16){
    radial149(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  if(isWalk150(b)&&edge.length===16){
    walk150(b,builder,vertices,yTop,rise,key,rgb,slope);
    return true;
  }
  pitchedPanels108(b,builder,vertices);
  if(b.i===6064) gables6064(builder,key,vertices,pts,yTop,yTop+rise);
  else for(const face of plan.faces) slope(builder,key,face.map(i=>vertices[i]),rgb);
  return true;
}

// Only generated bays are filtered. A registered opening, if added to the
// survey later, is stronger evidence than the current land-use record.
export function sobotkaBays(b,edge,bays) {
  const limits=b.sobotkaAccess;
  if (!limits) return bays;
  const blocked=limits.blocked?.[edge] ?? [];
  return bays.filter(bay=>bay.source!=='model' || (!limits.ancillary &&
    !blocked.some(([l,r])=>bay.r>l && bay.l<r)));
}
