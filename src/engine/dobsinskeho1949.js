import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';

// Dobšinského, súp. č. 1949. Keep the 16 cadastral corners as the
// collision and photo reference. The step behind wall 13 follows the
// GKÚ/NLC orthophoto. Heights relative to the pavement, not to the
// unregistered upper tail of the combined returns. See dobsinskeho1949_check.py.
const p=[[-409.9,456.7],[-405.8,449.9],[-403,444.6],[-400.4,440.2],[-415.1,431.2],
  [-417.5,435.4],[-428.7,428.6],[-431.4,433],[-433,432.1],[-434.2,434],[-432.6,435],
  [-436.1,440.8],[-428.2,445.7],[-430.1,448.7],[-416.9,456.7],[-415.1,453.7]];
const fits=b=>b?.i===2362&&!b.zbgis&&!b.square&&!b.west&&!b.airborneRoof&&
  !b.ho?.length&&!b.sectionEave&&!b.ringHeights&&b.p?.length===p.length&&
  p.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z&&(!(b.f?.[i]&1)||i===1||i===2));
const low=4.22,high=5.82;
export function prepare1949(b){
  if(!fits(b))return false;
  Object.assign(b,{c:'commercial',h:low,rf:{m:'flat'},r:'roofBitumen',calibrated:false,
    estimate:{source:'scan',h:low},surveyRidge:6.40,rise:2.18,premises1949:true});
  delete b.orthoRoofRgb;
  return true;
}
const [x,z]=p[13],[a,c]=p[14],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
function back([u,v]){
  const t=(u-x)*dx+(v-z)*dz;
  return [x+dx*t+dz*9.15,z+dz*t-dx*9.15];
}
const left=back(p[12]),right=back(p[15]);
const upper=[...p.slice(12),right,left],lower=[...p.slice(0,13),left,right,p[15]];
const wall=new Color('#c5bab6').toArray(),metal=new Color('#90939c').toArray();
export function roof1949(b,builder,base,pitch){
  if(!b.premises1949||!fits(b)||b.h!==low||b.rf?.m!=='flat'||b.surveyRidge!==6.40)return false;
  for(const [ring,eave] of [[lower,low],[upper,high]]){
    const indices=earcut(ring.flat());
    const point=i=>[ring[i][0],base+eave+.08,ring[i][1]];
    for(let i=0;i<indices.length;i+=3)pitch(...indices.slice(i,i+3).map(point));
    for(let i=0;i<ring.length;i++){
      if(ring===lower&&i>=12&&i<=14)continue; // shared join
      const f=localFacade47({p:ring},i,builder,base);
      // The window wall on 13 already extends to the upper eave.
      if(ring===upper&&i!==1)f.face(0,f.L,low,high,0,wall);
      f.box(0,f.L,eave,eave+.33,-.16,0,wall);
      f.box(0,f.L,eave+.33,eave+.42,-.185,.035,metal);
    }
  }
  // The tall strip is only 4.26 m wide. Keep its artwork blank and
  // editable in AdStudio. Passes 41, 42, 48 each resolve the 1.76 m step.
  localFacade47(b,0,builder,base).box(.55,4.81,4.64,6.40,-.22,-.13,metal);
  return true;
}
