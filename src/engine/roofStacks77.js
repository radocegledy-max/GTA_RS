import {roofBox} from './rimava.js';

// House 30. Measured rectangular returns on both sides of the ridge.
// Runs 37 / 42 give caps at 9.99 / 9.77 and the narrow outlets at
// 10.65 / 10.43. Run 41 repeats both features +1.10 m above run 37.
// Retain the elevation of run 37, which also matches the roof model.
// Cap overhang, seam, finish and tube profiles are approximate.
const ring=[[-845.8,1363.3],[-835.6,1357.5],[-841.2,1347.8],[-851.3,1353.6]];
const lining=[.34,.31,.29],slate=[.17,.18,.2],steel=[.39,.42,.45];
export function roofStacks77(b,builder,top){
  if(b.i!==30||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
     b.rf?.m!=='hip'||b.roof46?.crest!==9.3344||b.sectionEave!==5.03||
     b.p?.length!==4||!ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z))return;
  const base=top-5.03;
  const angle=-29.6*Math.PI/180;
  const frame={x:-843.87,z:1352.95,dx:Math.cos(angle),dz:Math.sin(angle)};
  const box=(x,z,w,d,a,c,col,key='anthraciteMetal')=>
    roofBox(builder,frame,x,z,base+a,base+c,w,d,key,col);
  box(0,.68,.54,2.18,7.37,9.89,lining,'plasterClean');
  for(const z of [.11,1.25])box(0,z,.65,1.12,9.89,9.99,slate);
  box(-2.39,1.37,.55,.88,7.86,9.89,lining,'plasterClean');
  box(-2.39,1.37,.65,1.02,9.89,9.99,slate);
  for(const z of [.035,.455])box(.03,z,.144,.158,9.98,10.65,steel);
}
