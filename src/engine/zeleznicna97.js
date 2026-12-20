import {roofBox} from './rimava.js';
import south from '../data/house-sections46.json' with {type:'json'};
import north from '../data/small-roofs51.json' with {type:'json'};

// Železničná 29 and 31. The street is the vertical datum. Two slim
// aerials and the stack at 29 match both SRF1 drives (see check script).
// The party wall to the east of 31 belongs to the taller neighbour.
// HRES and scan colours locate roof lights. Sashes, caps and metal
// sections are estimated. Keep the 11.47 m wall datum on 31 even where
// the back slope cannot descend all the way to the measured gutter.
export function zeleznicnaRoof97(b,builder,top){
  const m=b.i===4936?south[4936]:b.i===4929?north[4929]:null;
  if(!m||b.c!=='house'||b.airborneRoof||b.rf?.m!=='hip'||
      b.sectionEave!==m.h||b.roof46?.crest!==m.crest||!b.roof46.tie97||
      b.p?.length!==m.edges||!b.p.every(([x,z])=>m.v.some(([u,v])=>x===u&&z===v)))return false;
  const [dx,dz]=m.axis,[x,z]=m.origin,frame={dx,dz,x,z},base=top-m.h;
  const metal='anthraciteMetal',cap=[.14,.135,.13],brick=[.375,.235,.194];
  const box=(u,v,w,d,lo,hi,key=metal,rgb=cap)=>
    roofBox(builder,frame,u,v,base+lo,base+hi,w,d,key,rgb);
  const stack=(u,v,w,d,lo,hi)=>{
    box(u,v,w,d,lo,hi-.11,'plasterClean',brick);
    box(u,v,w+.09,d+.09,hi-.11,hi);
  };
  // Project the whole frame onto the measured pitch. The vertical
  // flashing wraps the perimeter down into the roof.
  function light(u,v,w,d,[a,c,h]){
    const p=(s,t,y)=>[x+dx*s-dz*t,base+a*s+c*t+h+y,z+dz*s+dx*t];
    const rect=(inset,y)=>{
      const l=u-w/2+inset,r=u+w/2-inset,b=v-d/2+inset,t=v+d/2-inset;
      return [p(l,b,y),p(l,t,y),p(r,t,y),p(r,b,y)];
    };
    const q=(key,A,B,C,D,n)=>builder.addQuad(key,A,B,C,D,[0,0],[0,1],[1,1],[1,0],n);
    const k=1/Math.hypot(a,c,1),n=[(dz*c-dx*a)*k,k,-(dx*c+dz*a)*k];
    const side=[[-dx,0,-dz],[-dz,0,dx],[dx,0,dz],[dz,0,-dx]];
    const outer=rect(0,.097),lower=rect(0,-.045),inner=rect(.056,.067);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      q(metal,lower[i],lower[j],outer[j],outer[i],side[i]);
      q(metal,outer[i],outer[j],inner[j],inner[i],n);
    }
    q('shopGlass',...inner,n);
  }
  if(b.i===4936){
    stack(3.84,-8.19,.54,.56,7.44,10.49);
    stack(1.74,7.67,.66,.48,7.66,11.13);
    const street=[-.0074154283,-.9045,18.725563];
    for(const u of [-3.23,3.66])light(u,12.37,.68,.67,street);
  }else{
    stack(-6.66,5.74,1.02,.52,14.18,15.62);
    builder.antennaPass?.(true);
    box(-6.43,5.46,.068,.068,15.16,16.55);
    box(1.08,6.04,.074,.074,14.53,16.39);
    builder.antennaPass?.(false);
    const street=[.002256,-.624,18.6309],rear=[-.008,.645,11.05];
    for(const u of [-6.19,-5.27,-4.35,-1.16,-.41,2.52,3.37])light(u,10.59,.66,.81,street);
    light(-5.73,4.12,.66,.75,rear);
    light(-.96,1.88,.75,.73,rear);
  }
  return true;
}
