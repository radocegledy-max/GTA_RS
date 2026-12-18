import {roofBox} from './rimava.js';

// Registered 2405_22. Street datum = yg + .14. In SRF1 the light front
// termination reaches 19.04 m. The darker side and the stepped rear of the
// same enclosure continue to 20.48 m. The orthophoto confirms a single
// sheet-metal cap between the long strips on the neighbouring roof.
// See scripts/clinic62_returns.py for the measured cross sections.
export function clinicHousing62(b,yTop,builder){
  if(b.i!==2405||b.c!=='historic'||b.p.length!==26||!b.roof54||b.zbgis||b.airborneRoof||
    b.p[22][0]!==218.5||b.p[22][1]!==-136.3||b.p[23][0]!==253.8||b.p[23][1]!==-180)return;
  const [x,z]=b.p[22],[a,c]=b.p[23],L=Math.hypot(a-x,c-z);
  const frame={x,z,dx:(a-x)/L,dz:(c-z)/L},base=yTop-b.roof54.h;
  const block=(l,r,s,t,low,high,tint)=>roofBox(builder,frame,(l+r)/2,-(s+t)/2,
    base+low,base+high,r-l,t-s,tint?'plasterClean':'anthraciteMetal',tint);
  const wall=[.56,.54,.56],rim=[.35,.39,.41],sheet=[.24,.29,.34],front=[.78,.78,.8];
  // Three measured edges. The concealed left return and small widths
  // of the folded sheet joints are estimates inside the mapped outline.
  for(const [l,r,s,t] of [[19.79,25.55,9.78,16.49],[25.55,31.23,9.78,16.12]]){
    block(l,r,s,t,15.92,20.28,wall);
    block(l,r,s-.035,t+.033,20.28,20.39,rim);
    block(l,r,s,t,20.39,20.45,sheet);
    for(let u=l+.32;u<r;u+=.671)block(u-.016,u+.016,s,t,20.444,20.48,rim);
  }
  block(19.79,32.58,9.39,10.05,15.92,18.935,front);
  block(19.726,32.641,9.31,9.78,18.935,19.04,sheet);
  block(31.23,32.641,9.78,10.091,18.935,19.04,sheet);

  // The poles are outside the front casing. Lower support diameters
  // are estimated. Keep the two tips out of the surveyed masonry height.
  builder.antennaPass?.(true);
  for(const [u,v,tip] of [[22.8,9.15,32.32],[24.24,9.11,30.72]]){
    block(u-.065,u+.065,v-.065,v+.065,15.92,tip);
    for(const z of [17.91,18.72])block(u-.088,u+.088,v-.092,9.454,z,z+.09);
  }
  builder.antennaPass?.(false);
}
