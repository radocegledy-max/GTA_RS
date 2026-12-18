import {Color} from 'three';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const post=paint('6f3a38'),stop=paint('53454b'),wall=paint('d9d4d1'),metal=paint('858082');

// Surveyed run 15, edge 2621_2. The burgundy vertical continues past the
// roofline, with a cross-arm. Do not model its position as a second gate.
// The span crosses the garage row 2621, 2617, 2628. It terminates at the
// narrow post in front of 2633, not at a corner of that garage.
export function courtyardLine89(b,builder,base,dem) {
  const f=localFacade47(b,2,builder,base);
  f.face(.004,f.L-.004,-1,b.h,.005,wall);
  f.box(.01,f.L-.01,b.h-.044,b.h+.046,.004,.064,metal);
  f.box(1.40,1.49,-.25,b.h,.053,.143,post);
  f.box(1.49,1.79,1.66,1.70,.052,.109,stop);
  f.box(1.72,1.79,1.68,1.85,.052,.109,stop);
  f.box(1.49,1.79,1.82,1.86,.052,.109,stop);
  f.box(3.90,3.98,2.18,2.41,.006,.097,stop);
  f.box(4.05,4.12,2.14,2.37,.006,.096,metal);
  // Keep the utility layer outside the masonry envelope. The conductor
  // has a 16 cm SRF1 sample step. Fit a straight line in plan and the
  // sag separately in elevation, both in the frame of the photographed wall.
  builder.antennaPass?.(true);
  f.box(1.40,1.49,b.h,5.78,.053,.143,post);
  f.box(.97,1.52,5.62,5.70,-.06,.14,stop);
  f.box(.994,1.05,5.70,5.77,-.034,.037,metal);
  f.box(8.11,8.24,dem.surfaceAt(...f.at(8.17,-18.16))-base-.14,4.36,-18.22,-18.10,post);
  const point=v=>f.p(1.022-.39525*v,5.717+.2217*v+.007782*v*v,v);
  let a=point(0);
  for(let i=1;i<=16;i++) {
    const d=point(-18.16*i/16);
    const x=d[0]-a[0],z=d[2]-a[2],m=Math.hypot(x,z);
    const offset=(p,k)=>[p[0]+k*z/m,p[1],p[2]-k*x/m];
    const lower=p=>[p[0],p[1]-.026,p[2]];
    const strand=(a,b,c,d)=>builder.addQuad('anthraciteMetal',a,b,c,d,[0,0],[1,0],[1,1],[0,1],undefined,undefined,true);
    strand(offset(a,-.013),offset(a,.013),offset(d,.013),offset(d,-.013));
    strand(a,d,lower(d),lower(a));
    a=d;
  }
  builder.antennaPass?.(false);
  return true;
}
