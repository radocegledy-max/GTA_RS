import {Vector3} from 'three';
import {rod} from './mastRod91.js';

// Dukelských hrdinov 977/40, ride 15, edge 1. Two sets of three stays
// converge on a thin shaft. The exposed tip bends towards the street.
// Roof anchors extend the measured lines. Their sockets and tube gauges
// are approximations. The second, short return around u=16 is unresolved.
const ring=[[359.2,847.6],[332.2,832.9],[312.6,868.8],[324.1,875.1],[328.1,867.7],
  [326.8,867.0],[338.5,845.7],[339.5,846.2],[339.9,845.4],[355.7,854.0]];
const stays=[[.93,-11.24],[4.64,-.31],[8.48,-11.10]];
const tube=[.4,.42,.46],wire=[.14,.16,.18];

export function dukelMast91(b,builder,base){
  if(b.i!==2876||b.c!=='commercial'||b.ho?.length||b.airborneRoof||
    b.p?.length!==ring.length||ring.some(([x,z],i)=>b.p[i][0]!==x||b.p[i][1]!==z))return;
  const [x,z]=ring[1],[a,c]=ring[2],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const p=(u,v,h)=>new Vector3(x+dx*u-dz*v,base+h,z+dz*u+dx*v);
  const axis=[p(4.60,-6.47,8.73),p(4.60,-6.47,14.4),p(4.56,-6.35,18.3),p(4.31,-6.11,20.649)];
  builder.antennaPass?.(true);
  for(let i=0;i<3;i++)rod(builder,axis[i],axis[i+1],[.106,.084,.042][i],tube);
  for(const [u,v] of stays){
    const foot=p(u,v,9.12);
    rod(builder,p(u,v,8.73),p(u,v,9.17),.13,tube);
    rod(builder,foot,p(4.60,-6.47,12.91),.018,wire);
    rod(builder,foot,p(4.58,-6.42,16.05),.018,wire);
  }
  builder.antennaPass?.(false);
}
