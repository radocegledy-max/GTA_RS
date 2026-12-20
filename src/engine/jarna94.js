import {roofBox} from './rimava.js';

// Registered SRF1 returns, cross-checked against GKÚ ortho imagery.
// Coordinates run along cadastral edge j, then inward. The caps, paint
// and mast sections are approximations. The twin lines crossing no. 4
// extend well outside the plot and do not belong to the roof.
const metal=[.28,.29,.31],flashing=[.14,.15,.16],plaster=[.71,.70,.66];
const details={
  5033:{j:3,h:5.05,crest:8.1934,stacks:[
    [2.91,4.44,.55,.49,6.69,8.80],[5.76,4.46,.88,.51,6.69,8.69]
  ]},
  5036:{j:0,h:5.5226,crest:9.6769,stacks:[
    [3.48,5.55,.80,.47,7.88,10.06],[6.76,5.55,.89,.49,7.89,10.54]
  ]}
};

export function jarna94(b,builder,top){
  const detail=details[b.i],section=b.cloudRoof90;
  if(!detail||b.c!=='house'||b.rf?.m!=='hip'||b.sectionEave!==detail.h||
    section?.h!==detail.h||section.crest!==detail.crest||b.p.length!==section.ring.length||
    !section.ring.every(([x,z],i)=>Math.hypot(x-b.p[i][0],z-b.p[i][1])<.00001))return;
  const {j,stacks}=detail,base=top-detail.h;
  const [x,z]=b.p[j],[a,c]=b.p[j+1],length=Math.hypot(a-x,c-z);
  const dx=(a-x)/length,dz=(c-z)/length,frame={x,z,dx,dz};
  const box=(u,v,w,d,lo,hi,tint=metal,key='anthraciteMetal')=>
    roofBox(builder,frame,u,-v,base+lo,base+hi,w,d,key,tint);
  for(const [u,v,w,d,lo,hi] of stacks){
    box(u,v,w,d,lo,hi-.085,plaster,'plasterClean');
    box(u,v,w+.10,d+.10,hi-.085,hi,flashing);
  }
  if(b.i===5033){
    box(2.91,4.44,.18,.16,8.79,9.08);
    box(3.35,6.02,.37,.36,7.06,8.46,plaster,'plasterClean');
  }
  builder.antennaPass?.(true);
  if(b.i===5033){
    box(3.35,6.02,.085,.085,8.4,10.82);
    // The highest bar slopes across the plan, separate from the ridge.
    const angle=Math.atan2(dz,dx)+Math.atan(.323);
    const arm={x:x+dx*3.35+dz*6.02,z:z+dz*3.35-dx*6.02,dx:Math.cos(angle),dz:Math.sin(angle)};
    roofBox(builder,arm,.30,0,base+10.66,base+10.74,2.14,.075,'anthraciteMetal',metal);
  }else{
    box(5.15,4.66,.08,.08,9.37,11.27);
  }
  builder.antennaPass?.(false);
}
