import {roofBox} from './rimava.js';
import sections from '../data/house-sections60.json' with {type:'json'};

// Železničná 693/37. Reconcile only the two local roof sections,
// leaving both source drives, DEM, walls, street eave and parcel intact.
// In the frame of the front scan (47), two independent upright traces
// and four chimney caps tie the back scan (30) to within one 16 cm voxel
// vertically. HRES confirms the four wide stacks in order. The opposite
// faces set their plan depths; the profile of each metal lip is estimated.
export function zeleznicnaStacks93(b,builder,top){
  const m=sections[4933];
  if(b.i!==4933||b.c!=='house'||b.airborneRoof||b.rf?.m!=='hip'||
      b.sectionEave!==m.h||b.roof46?.crest!==m.crest||!m.translation30||
      b.p?.length!==m.edges||!b.p.every(([x,z])=>m.v.some(([u,v])=>x===u&&z===v)))return false;
  const [dx,dz]=m.axis,[x,z]=m.origin,frame={dx,dz,x,z},base=top-m.h;
  const brick=[.44,.245,.173],metal=[.073,.063,.056];
  const box=(u,v,w,d,lo,hi,color=metal,key='anthraciteMetal')=>
    roofBox(builder,frame,u,v,base+lo,base+hi,w,d,key,color);
  for(const [u,v,w,d,h] of [
    [-2.71,3.21,1.19,.47,15.10],[-.65,3.34,.92,.50,15.10],
    [2.96,3.44,1.27,.48,15.76],[6.24,3.57,1.28,.45,15.94]
  ]){
    box(u,v,w,d,13.71,h-.10,brick,'plasterClean');
    box(u,v,w+.10,d+.10,h-.10,h);
  }
  // Narrow fitting behind the long upright. The second post rises
  // separately from the street-facing pitch. Do not count these tips
  // as the ridge of the house.
  box(4.68,2.77,.51,.53,13.37,15.92,brick,'plasterClean');
  box(4.68,2.77,.63,.66,15.92,16.03);
  builder.antennaPass?.(true);
  box(4.68,3.04,.066,.066,15.82,17.80);
  box(-.24,6.76,.077,.077,13.60,15.88);
  builder.antennaPass?.(false);
  return true;
}
