import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Bottova 810/3. In street coordinates d decreases into the lot.
// Runs 44/45 resolve the hips and the small upright above the central
// stack. Runs 16/26 see the shallower return over the side rooms.
// 9,123 red roof cells inside the polygon, using one constant vertical
// offset per pass. Median absolute residual 0.256 -> 0.114 m. The
// hidden rear eave connects the measured ends of the long slopes.
const roof=[
  [-.72,.51,4.85],[10.23,.51,4.85],[10.18,-11.38,4.85],[-.80,-11.23,4.85],
  [4.77,-4.95,9.25],[4.75,-5.95,9.25],
  [-2.46,-2.94,6.42],[-2.46,-8.23,6.56],[3.21,-4.74,7.94],[3.21,-6.41,7.96],
  [-2.46,-9.41,5.08],[-2.46,-.97,5.08],[.48,-9.39,5.85],[.68,-.97,5.08]
];
const faces=[
  [0,1,4],[1,2,5],[1,5,4],[2,3,5],[3,0,4],[3,4,5],
  [6,7,9],[6,9,8],[9,7,10],[9,10,12],[6,8,13],[6,13,11]
];
const tint=h=>new Color('#'+h).toArray();
const pale=tint('e7dbbb'),trim=tint('ede6d7'),lead=tint('494954'),white=tint('e7ecec');
const points=[[191.2,246.3],[182.4,239.7],[176.4,247.9],[177.9,249],[177,250.2],
  [182.4,254.2],[182.5,253.9],[183.3,254.5],[184.2,253.3],[185.3,254.1]];
export function bottova65(b){
  return b.i===2812&&b.c==='house'&&b.h===5.08&&b.surveyRidge===9.29&&b.rf?.m==='mansard'&&
    b.sectionWindows?.[9]?.[0]===5.08&&!b.zbgis&&!b.roof46&&!b.airborneRoof&&
    b.p?.length===points.length&&points.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}

// Keep the six lights on the street dormer (houseFronts50). Only
// replace the old skirt below them. Support the side cap along the
// existing wall and return the closure under both sloping cheeks.
export function renderBottova65(b,builder,base,pitch){
  if(!bottova65(b))return false;
  const f=localFacade47(b,9,builder,base),s=localFacade47(b,4,builder,base);
  const pts=roof.map(([u,d,h])=>f.p(u,h,d));
  for(const [i,j,k] of faces)pitch(pts[i],pts[j],pts[k]);
  const flank=(i,j,normal)=>{
    const a=pts[i],c=pts[j],down=([x,y,z])=>[x,y-.105,z];
    builder.addQuad('anthraciteMetal',down(a),down(c),c,a,
      [0,0],[1,0],[1,1],[0,1],normal,lead);
  };
  const n=s.n,neg=a=>a.map(v=>-v);
  flank(0,1,f.n);flank(1,2,neg(n));flank(2,3,neg(f.n));flank(3,0,n);
  for(const [i,j] of [[11,6],[6,7],[7,10]])flank(i,j,n);
  // Side wall. White/blue returns with two dark, independently visible
  // openings at depths 4.5-5.3 and 5.6-6.3 m. Do not copy the pair
  // down to the lower, unglazed band.
  // Piecewise intersections of each wall with the upper envelope of
  // the two caps, expressed as distance along that wall and height.
  const returns=[
    [[0,5.212],[10.93,5.21]],[[0,5.157],[10.121,5.176]],
    [[0,5.147],[1.44,5.156],[1.45,5.622]],[[0,5.817],[1.238,5.499]],
    [[0,5.541],[.93,6.701],[5.83,6.587]],[[0,5.952]],
    [[0,6.021]],[[0,5.341],[1.409,5.345]],
    [[0,5.413],[1.15,5.424]],[[0,5.261],[9.71,5.261]]
  ];
  for(const [i,row] of returns.entries()){
    const wall=localFacade47(b,i,builder,base);
    for(const [j,[lo,y0]] of row.entries()){
      const [hi,y1]=row[j+1]??[wall.L,returns[(i+1)%returns.length][0][1]];
      builder.addQuad('plasterClean',wall.p(lo,b.h,0),wall.p(hi,b.h,0),
        wall.p(hi,y1,0),wall.p(lo,y0,0),[0,0],[1,0],[1,1],[0,1],wall.n,pale);
    }
  }
  s.face(0,s.L,.48,3.98,.008,tint("d4ad92"));
  s.face(0,s.L,4.14,b.h,.008,pale);
  s.box(.04,s.L-.04,3.98,4.14,.005,.16,trim);
  for(const [l,r] of [[2.69,3.37],[3.73,4.43]]){
    s.face(l-.064,r+.064,4.79,6.193,.044,white);
    s.face(l,r,4.85,6.13,.061,undefined,'winGlassModern');
    s.box(l-.096,r+.096,4.74,4.81,.004,.16,lead);
  }
  // Existing wall terminates under a short exposed eave on the turn.
  // Stop the glazing at the shadow of that eave.
  s.box(.68,s.L-.69,6.22,6.34,-.03,.22,lead);

  // The white vent group on the rear slope appears in 16,26 and 44.
  // The wider ridge stack carries one very narrow vertical return to
  // height 11.2. Limit the antenna pass to that upright alone.
  f.box(6.75,7.29,6.85,9.33,-8.05,-7.42,trim);
  f.box(6.69,7.35,9.33,9.42,-8.11,-7.36,white);
  f.box(4.32,5.18,8.48,10.02,-5.84,-5.11,trim);
  f.box(4.21,5.29,10.02,10.17,-5.94,-5.01,lead);
  builder.antennaPass?.(true);
  f.box(4.884,4.936,10.12,11.2,-5.816,-5.764,lead);
  builder.antennaPass?.(false);
  return true;
}
