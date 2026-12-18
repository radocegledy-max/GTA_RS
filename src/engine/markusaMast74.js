import {Vector3} from 'three';

// A. Markuša 578/44. Run 32 and registered SRF1, metres above b.yg+.14.
// The vertical tube has a continuous 70-level return between 10.27 and
// 21.31. Four independent lines converge near 17.27 and project inside
// the measured deck. Feet, gauges and connection collars are inferred.
const ring=[[-448.4,-1006.8],[-459.1,-1008.5],[-460.9,-997.3],[-450.4,-995.3]];
const steel=[.42,.46,.49],dark=[.17,.19,.22],iron=[.25,.27,.3];
const feet=[[-4.21,4.08],[-2.34,-6.27],[2.54,5.23],[4.18,-5.06]];
const origin=[-456.09,-1001.49];
const material='anthraciteMetal';

function rod(builder,a,b,gauge,colour){
  const u=new Vector3().subVectors(b,a),len=u.length();
  u.normalize();
  const v=new Vector3().crossVectors(u,Math.abs(u.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0)).normalize();
  const w=new Vector3().crossVectors(u,v);
  const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
    p.clone().addScaledVector(v,i*gauge/2).addScaledVector(w,j*gauge/2).toArray());
  const near=corners(a),far=corners(b);
  function face(p,q,r,s,n,h){
    builder.addQuad(material,p,q,r,s,[0,0],[gauge,0],[gauge,h],[0,h],n.toArray(),colour);
  }
  const normals=[w.clone().negate(),v,w,v.clone().negate()];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(near[i],near[j],far[j],far[i],normals[i],len);
  }
  face(...near.reverse(),u.clone().negate(),gauge);
  face(...far,u,gauge);
}

export function markusaMast74(b,builder,top){
  if(b.i!==4332||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
    b.rf?.m!=='hip'||b.roof46?.crest!==8.98||b.sectionEave!==8.86||
    b.p?.length!==4||!ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z))return;
  const point=([x,y,z])=>new Vector3(origin[0]+x,top-8.86+y,origin[1]+z);
  const tube=(a,c,d=.049,col=steel)=>rod(builder,point(a),point(c),d,col);
  const link=(y,x,z)=>tube([0,y,0],[x,y,z],.075,iron);
  builder.antennaPass?.(true);
  tube([0,8.94,0],[0,21.31,0],.115);
  tube([0,8.96,0],[0,9.12,0],.38,dark);
  tube([0,17.21,0],[0,17.34,0],.19,iron);
  for(const [x,z] of feet){
    tube([x,8.96,z],[x,9.065,z],.19,dark);
    tube([x,9.02,z],[0,17.27,0],.024,iron);
  }
  // Two overlapping horizontal arrays on the lower mast. The short
  // crossbars at 12.19 and 14.75 m are measured on the west side.
  tube([-.99,12.19,-1.23],[-.99,12.19,1.49],.059);
  tube([-.99,12.19,0],[.94,12.19,.08],.068,iron);
  tube([.98,12.19,-1.23],[.68,12.19,1.52],.055);
  tube([-.99,12.19,1.49],[-.99,12.88,1.49],.044,iron);
  tube([-1.62,12.88,1.49],[-.36,12.88,1.49],.049);
  for(const z of [-.64,-.25,.34,.65,1.12])
    tube([-1.17,12.19,z],[-.29,12.19,z],.031);
  tube([-.48,13.79,-1.56],[-.78,13.79,1.11],.06);
  tube([.48,13.79,-.98],[.27,13.79,.97],.06);
  tube([-.68,13.79,0],[.41,13.79,0],.075,iron);
  tube([-.59,14.75,-1.06],[-.8,14.75,1.59],.064);
  tube([.72,14.75,-.79],[.31,14.75,1.45],.064);
  tube([-.72,14.75,0],[.62,14.75,0],.087,iron);
  for(const [z,l,r] of [[-1.04,-1.21,.04],[-.76,-1.2,-.12],[-.57,-1.14,-.27],
    [-.16,-1.08,-.13],[.49,-1.1,-.28],[.83,-1.03,-.39],[1.56,-.96,-.41]])
    tube([l,14.75,z],[r,14.75,z],.032);
  // Upper bars are not parallel: the forward arm rises 1.53 m.
  link(17.53,0,.49);
  tube([-1.45,17.53,.61],[1.04,17.53,.39],.062);
  tube([-.71,19.18,-.045],[.69,19.18,.06],.069,iron);
  tube([-.91,18.5,1.34],[-.46,20.03,-1.72],.066);
  builder.antennaPass?.(false);
}
