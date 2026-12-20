import {Color} from 'three';
import earcut from 'earcut';

// M. R. Štefánika 4997/28. Two transverse ridges, one step west.
// The older and HRES cycles both show the dark square on the
// southern plane. Correct a 5 px N-S image shift against the BU.
export function isShift142(b){
  return b.i===6413&&b.west==='bu/D4EC5A70-24EA-4E85-9F26-6FF714000C1F'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===20&&
    b.p[0][0]===-2170.45&&b.p[19][1]===-333.84;
}
const tx=Math.cos(.467),tz=Math.sin(.467);
const pos=(u,t)=>[-2188+(154+tx*u-tz*(t-5))/12,-349+(199+tz*u+tx*(t-5))/12];
export function prepareShift142(b){
  if(!isShift142(b))return;
  b.rf.e=[[1,-55],[17,-55],[17,-92],[133,-92],[133,-55],[148.5,-55],
    [148.5,-26],[154,-26],[162,-19],[165,-6],[165,3],[159,14],[153,18],
    [148.5,18],[148.5,71.3],[42,71.3],[42,59.5],[1,59.5]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.r='roofSlate';
  b.orthoRoofRgb=[2014,1706,1343];
}
export function shift142(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const west=[-tx,0,-tz],east=[tx,0,tz];
  const W=point(1,0,.84*h),M=point(42,0,.84*h),A=point(42,-55);
  const H=point(42,6.5,h),E=point(148.5,6.5,h);
  roof([W,M,A,v[0]]);
  roof([W,M,v[16],v[17]]);
  roof([H,E,v[5],A]);
  roof([H,E,v[14],v[15]]);
  wall(v[0],v[17],W,west);
  wall(v[5],v[14],E,east);
  wall(A,M,H,west);
  wall(M,v[16],H,west);
  wall(v[16],v[15],H,west);
  // Only the outlines of the northern strip and eastern bay are known.
  slope(builder,'roofFlatWhite',[v[1],v[2],v[3],v[4]],[.16,.17,.19]);
  slope(builder,'roofFlatWhite',v.slice(6,14),[.21,.19,.16]);
  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  function mark(l,r,t,u,face,col){
    const a=12*(face(l,t)-face(r,t))/(r-l),c=12*(face(l,t)-face(l,u))/(u-t);
    const n=[tx*a-tz*c,1,tz*a+tx*c].map(x=>x/Math.hypot(a,c,1));
    const field=(s,t)=>point(s,t,face(s,t)+.038);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  const back=(_,t)=>h*(t+55)/61.5,front=(_,t)=>h*(71.3-t)/64.8;
  const pale=[.68,.78,.82];
  mark(79.5,106.5,19.5,44.8,front,[.072,.106,.167]);
  mark(65,71,-42,-39,back,pale);
  mark(87.5,92,-42,-38.5,back,pale);
  mark(105,112,-1,4,back,[.89,.9,.8]);
  mark(87.5,93,1,4.5,back,[.072,.061,.055]);
}
