import {roofBox} from './rimava.js';

// Registered SRF1 returns, runs 48 and 31. Two solid features straddle
// the pitched ridge at Letná 8, three others are on the white flat roof.
// Fit the masonry and cap returns only. The diffuse high returns above
// 1484 and the unconfirmed blue traces crossing 4831 remain unresolved.
// Cap gauges, colours and the hidden faces are estimates.
const specs={
  1484:{origin:[-827.15,549.85],angle:22,crest:9.8993,h:4.76,
    p:[[-831.8,543.7],[-835.6,553.6],[-826.2,557.4],[-822.7,548.8],[-823.5,548.4],[-823.1,547.2]],
    stacks:[[-4.12,1.34,.976,.522,8.35,10.439],[-.49,.051,.535,.531,8.32,10.37]]},
  4831:{origin:[-229.9,-420.3],angle:43,crest:7.0118,h:6.56,
    p:[[-219.3,-420.7],[-230.7,-430.8],[-238.5,-422.4],[-232.2,-416.4],[-230.8,-417.9],[-232.2,-419.1],[-231,-420.4],[-224.5,-414.7]],
    stacks:[[-2.55,-4.73,.34,.92,6.51,7.665],[-2.719,-2.31,.445,.529,6.51,7.852],[-3.01,-.064,.523,.764,6.51,8.044]]}
};
export function flues87(b,builder,top){
  const m=specs[b.i];
  if(!m||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
     b.sectionEave!==m.h||b.roof46?.crest!==m.crest||b.rf?.m!=='hip'||
     b.p?.length!==m.p.length||m.p.some(([x,z],i)=>b.p[i][0]!==x||b.p[i][1]!==z))return;
  const a=m.angle*Math.PI/180,base=top-m.h;
  const frame={x:m.origin[0],z:m.origin[1],dx:Math.cos(a),dz:Math.sin(a)};
  const finish=b.i===1484?[.13,.11,.105]:[.48,.455,.423];
  for(const [u,v,w,d,h,k] of m.stacks){
    roofBox(builder,frame,u,v,base+h,base+k-.072,w,d,'plasterClean',finish);
    roofBox(builder,frame,u,v,base+k-.072,base+k,w+.083,d+.083,'anthraciteMetal',[.173,.156,.148]);
  }
}
