import {equipmentFrame56} from './civicEquipment56.js';
import {roofBox} from './rimava.js';

// Registered SRF1 samples in the local roof frame, including samples
// above the five-metre audit cutoff. Heights refer to the street datum.
// Only narrow vertical clusters with continuous support are represented.
const masts={
  1:[13,6,[[7.17,11.63,14.89],[37.58,7.02,15.46],[32.47,13.09,14.08]]],
  2774:[16,14,[[1.88,10.78,18.64]]],
  3301:[5,2,[[21.65,3.59,15.8]]],
};
export function civicAerials57(b,builder,top){
  const item=masts[b.i];
  if(!item||b.c!=='commercial'||b.p.length!==item[0]||b.rf?.m!=='flat'||b.ho?.length||b.airborneRoof)return;
  const f=equipmentFrame56(b,item[1]),base=top-b.h;
  builder.antennaPass?.(true);
  for(const [u,v,h] of item[2]){
    if(h<=b.h+.42)continue;
    const bottom=b.i===1&&u===32.47?.42:b.i===3301?0:.08;
    roofBox(builder,f,u,v,top+bottom,base+h,.12,.12,'anthraciteMetal');
  }
  if(b.i===3301&&b.h<14.8){
    // Školská 872/17. Two inclined traces meet the same mast at
    // 14.92 m. The low anchors are interpolated to the roof plane.
    const wire=(u,v)=>{
      const p=(u,v,h)=>[f.x+f.dx*u-f.dz*v,h,f.z+f.dz*u+f.dx*v];
      const a=p(u,v,top),d=p(21.65,3.59,base+14.92);
      const x=d[0]-a[0],z=d[2]-a[2],m=Math.hypot(x,z);
      const edge=(q,k)=>[q[0]+k*z/m,q[1],q[2]-k*x/m];
      builder.addQuad('anthraciteMetal',edge(a,-.017),edge(a,.017),edge(d,.017),edge(d,-.017),
        [0,0],[1,0],[1,1],[0,1],undefined,undefined,true);
      builder.addQuad('anthraciteMetal',a,d,[d[0],d[1]-.035,d[2]],[a[0],a[1]-.035,a[2]],
        [0,0],[1,0],[1,1],[0,1],undefined,undefined,true);
    };
    wire(14.55,.61);
    wire(30.35,2.92);
  }
  builder.antennaPass?.(false);
}
