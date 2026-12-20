import {Color} from 'three';
import earcut from 'earcut';

// Žánovská 4695/27, C 4314/2. All three orthophoto cycles show
// uninterrupted paving on the SE projection of the 12-corner BU plan.
// Keep the two eastern wall anchors and the registered door on wall 5.
const ref='bu/705EEE1D-CDDF-4A5E-80F8-1197F22B684D';
const source=p=>p?.length===12&&p[0][0]===-2411.56&&p[11][1]===-412.46;
export function drivePlan138(plan){
  if(plan.i!==6242||plan.ref!==ref||plan.c!=='house'||!source(plan.p))return plan;
  const ids=[8,9,2,3,4,5,6,7];
  return {...plan,p:ids.map(i=>plan.p[i]),f:ids.map(i=>plan.f[i]),buFootprint:plan.p};
}
export function isDrive138(b){
  return b.i===6242&&b.west===ref&&b.c==='house'&&b.rf?.m==='hip'&&
    source(b.buFootprint)&&b.p.length===8&&b.p[0][0]===-2431.52;
}
const tx=Math.cos(.055),tz=Math.sin(.055);
const pos=(u,t)=>[-2440+(154+tx*u-tz*t)/12,-439+(132+tz*u+tx*t)/12];
// A flat link between the wall and the western side of Žánovská.
// Its grade follows the terrain mesh. Do not add a collision edge.
export const driveway138={p:[pos(137,150),pos(252,150)],width:4.15,surface:'paved'};
export function prepareDrive138(b){
  if(!isDrive138(b))return;
  b.rf.e=[[-47,16],[-16,-10],[38,-10],[38,-19],[114,-19],
    [114,0],[150,0],[150,187],[-47,187]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1202,2664,4793];
}
export function drive138(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const west=[-tx,0,-tz],east=[tx,0,tz],north=[tz,0,-tx];
  const main=t=>h*Math.min((t+10)/63.5,(187-t)/133.5);
  const W=point(0,53.5,h),E=point(150,53.5,h),A=point(0,-10);
  const K=point(-47,108),B=point(0,108),C=point(0,108,main(108)),D=point(-47,108,main(108));
  const l=point(38,20,main(20)),r=point(114,20,main(20));
  const L=point(38,-19,main(20)),R=point(114,-19,main(20));
  const J=point(80,47,main(47)),N=point(80,-19,main(47));
  const U=point(114,0,main(0)),V=point(150,0,main(0));
  slope(builder,key,[W,E,V,U,r,J,l,v[2],A],rgb);
  slope(builder,key,[W,E,v[7],v[8],D,C],rgb);
  slope(builder,key,[N,J,l,L],rgb);
  slope(builder,key,[N,J,r,R],rgb);
  slope(builder,'roofFlatWhite',[A,B,K,v[0],v[1]],[.16,.19,.22]);
  for(const a of [[A,W,B],[W,C,B],[v[8],K,D],[l,L,v[3]],[l,v[3],v[2]]])wall(...a,west);
  for(const a of [[E,V,v[6]],[E,v[6],v[7]],[r,R,v[4]],[r,v[4],U],[U,v[4],v[5]]])wall(...a,east);
  for(const a of [[K,D,C],[K,C,B],[v[3],v[4],R],[v[3],R,L],[L,R,N],[v[5],v[6],V],[v[5],V,U]]){
    wall(...a,north);
  }

  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  function mark(l,r,t,u,col,side=false){
    const g=side?0:12*h/133.5;
    const n=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
    const field=(s,t)=>point(s,t,(side?0:main(t))+.038);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  mark(10,36,130.5,159,[.86,.94,.98]);
  mark(47,54,102,112,[.25,.32,.36]);
  mark(103,109,132,137,[.32,.42,.49]);
  mark(102,110,137,141,[.66,.78,.85]);
  mark(37,49,58.5,62.5,[.12,.08,.08]);
  mark(123,129,80,87,[.69,.75,.73]);
  // Only the visible light strips, without inferring their function.
  for(const t of [38,46,55,66,76,87]){
    mark(-21,-10,t-1.3,t+1.3,[.73,.85,.89],true);
  }
  mark(-26.5,-23,34,88,[.73,.85,.89],true);
}
