import {roofBox} from './rimava.js';

// Registered SRF1 pass 15 and the 2024 orthophoto. Coordinates are in the
// local 29° frame, using the same street datum as the surveyed roof.
// Tube cross sections, cap thicknesses and materials remain estimates.
const gray=[.37,.35,.34], light=[.49,.47,.44], steel=[.31,.37,.45], dark=[.12,.13,.16];
const profiles={
  2147:{h:8.36,ridge:8.46,x:105.935714,z:487.407143},
  2770:{h:3.93,ridge:7.2829,x:94.08,z:558.30},
};
export function centralStacks101(b,builder,top){
  const s=profiles[b.i];
  if(!s || b.c!=='house' || b.ho?.length || b.airborneRoof ||
     b.roof46?.crest!==s.ridge || b.sectionEave!==s.h ||
     !b.p.every(([x,z])=>b.roof46.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))return;
  const angle=29*Math.PI/180,base=top-s.h;
  const frame={x:s.x,z:s.z,dx:Math.cos(angle),dz:Math.sin(angle)};
  const box=(u,v,lower,upper,w,d,color,key='anthraciteMetal')=>
    roofBox(builder,frame,u,v,base+lower,base+upper,w,d,key,color);
  if(b.i===2147){
    // Mlynská 9. Low support at the existing TV aerial and the separate
    // rear stack. The upper metal section is narrower than its base.
    box(-5.04,1.46,8.40,9.20,.56,.76,gray,'plasterClean');
    box(-5.04,1.46,9.20,9.30,.64,.84,steel);
    box(-.90,5.82,8.40,9.21,.52,.92,light,'plasterClean');
    box(-.90,5.82,9.21,9.31,.61,1.02,dark);
    box(-.88,5.95,9.31,9.68,.22,.24,steel);
    box(-.88,5.95,9.68,9.74,.29,.29,dark);
  }else{
    // Dukelských hrdinov 3. Two projections on the courtyard slope.
    box(-.49,.16,6.20,7.77,.57,.53,light,'plasterClean');
    box(-.49,.16,7.77,7.84,.68,.64,dark);
    box(-.49,.16,7.84,7.93,.55,.49,steel);
    box(-5.06,-.99,5.28,6.88,.18,.55,gray);
    box(-5.06,-.99,6.88,6.97,.23,.64,steel);
  }
}
