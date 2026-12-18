import {roofBox} from './rimava.js';

// K. Mikszátha 65. Independent passes 31 and 32 both retain a squat
// rectangular flue below the approximately 3.06 m aerial. The second,
// shorter upright is just west of the flue. Caps, gauges and brackets
// are approximate. The isolated higher echoes are omitted.
const ring=[[-236.7,-637.4],[-246.6,-644.9],[-247.5,-643.7],[-246.5,-642.9],
  [-249.9,-638.7],[-251.7,-640.2],[-253.7,-637.7],[-252.7,-637],[-254.1,-635.4],
  [-253.1,-634.6],[-254.1,-633.3],[-245.5,-626.4]];
const steel=[.42,.45,.48],charcoal=[.17,.19,.22],clay=[.36,.24,.18];

export function mikszathaMast76(b,builder,top){
  if(b.i!==5016||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
    b.rf?.m!=='hip'||b.roof46?.crest!==9.3359||b.sectionEave!==4.53||
    b.p?.length!==ring.length||!ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z))return;
  const base=top-4.53;
  const box=(x,z,a,w,d,h,k,rgb,key='anthraciteMetal')=>{
    const angle=a*Math.PI/180;
    roofBox(builder,{x,z,dx:Math.cos(angle),dz:Math.sin(angle)},0,0,base+h,base+k,w,d,key,rgb);
  };
  box(-245.79,-633.95,-35,1.26,.55,7.19,9.86,clay,'plasterClean');
  box(-245.79,-633.95,-35,1.37,.64,9.86,9.97,charcoal);
  builder.antennaPass?.(true);
  box(-246.06,-634.12,0,.082,.082,9.39,10.68,steel);
  box(-245.73,-634.10,3.47,.73,.081,10.571,10.649,charcoal);
  box(-245.39,-634.08,86.8,3.06,.07,10.575,10.645,steel);
  for(const [x,z,w] of [[-245.47,-635.46,.86],[-245.46,-635.22,.71],[-245.32,-632.93,.72]])
    box(x,z,-3.2,w,.047,10.606,10.652,steel);
  box(-246.335,-633.925,-35.34,.71,.084,10.561,10.659,charcoal);
  box(-246.61,-633.73,-35,.22,.19,10.555,11.36,steel);
  builder.antennaPass?.(false);
}
