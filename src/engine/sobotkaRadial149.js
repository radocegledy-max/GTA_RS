import {Color} from 'three';
import earcut from 'earcut';

// Žánovská 4573/6. Two small end hips flank the bright south
// return. The rounded rear outline follows the cadastral footprint.
// Only the exposed edges in plan are traced from GKÚ/NLC aerials.
export function isRadial149(b){
  return b.i===6374&&b.west==='bu/B9FE55B3-3D9D-44EA-9967-154BC091BE9C'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===23&&
    b.p[0][0]===-2221.76&&b.p[22][1]===-227.49;
}
const tx=Math.cos(.193),tz=Math.sin(.193);
const pos=(u,t)=>[-2235+(153+tx*u-tz*t)/12,-240+(136+tz*u+tx*t)/12];
export function prepareRadial149(b){
  if(!isRadial149(b))return;
  b.rf.e=[[-2,1],[29,1],[30,-7],[34,-16],[42,-23],[50,-26],[137,-26],[144,-24],
    [151,-19],[156,-11],[158,1],[186,1],[186,169],[123,169],[62,169],[-2,169]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[605,1593,2263];
}
export function radial149(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,f=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+f*h,z];
  };
  const paint=new Color(b.x).toArray();
  const roof=face=>slope(builder,key,face,rgb);
  const W=point(69,74,1),E=point(113,74,1);
  const A=point(31,115,33/71),B=point(31,138,33/71);
  const R=point(153,118,33/73),J=point(153,135,33/73);
  const N0=point(61,1),M0=point(123,1),D=point(92,60,59/73),T=point(92,9,59/73);
  const N=point(61,9,8/73),M=point(123,9,8/73),NW=point(61,30,29/73),NE=point(123,30,29/73);
  slope(builder,'roofFlatWhite',[...v.slice(1,11),M0,N0],[.21,.26,.31]);
  roof([v[0],N0,N]);
  roof([v[0],N,NW]);
  roof([v[11],M0,M]);
  roof([v[11],M,NE]);
  roof([v[0],NW,D,NE,v[11],E,W]);
  roof([N0,M0,M,N]);
  roof([N,NW,D]);
  roof([M,NE,D]);
  roof([N,T,D]);
  roof([T,M,D]);
  builder.addTri('plasterClean',N,M,T,[0,0],[.5,0],[.25,.25],[tz,0,-tx],paint,true);
  roof([v[0],v[15],B,A,W]);
  roof([v[11],v[12],J,R,E]);

  const S=point(95,84,67/77),H=point(95,151,67/77);
  const F=point(62,151),G=point(123,151),P=point(62,119,32/77),Q=point(123,123,28/77);
  roof([W,E,R,Q,S,P,A]);
  roof([P,A,F]);
  roof([Q,G,R]);
  roof([P,F,S]);
  roof([Q,S,G]);
  roof([F,H,S]);
  roof([G,H,S]);
  builder.addTri('plasterClean',F,G,H,[0,0],[.5,0],[.26,.25],[-tz,0,tx],paint,true);
  slope(builder,'roofFlatWhite',[F,G,v[13],v[14]],[.78,.59,.42]);
  roof([A,B,v[14],F]);
  roof([G,R,J,v[13]]);
  roof([v[15],v[14],B]);
  roof([v[12],v[13],J]);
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
    const field=(s,t)=>point(s,t,(face(s,t)+.038)/h);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  const west=u=>h*(u+2)/71,east=u=>h*(186-u)/73,south=(u,t)=>h*(169-t)*33/(71*31);
  mark(20,29,49,56,west,[.33,.49,.59]);
  mark(18,30,84,92,west,[.33,.49,.59]);
  mark(152,165,61,69,east,[.46,.60,.69]);
  mark(151,165,97,105,east,[.46,.60,.69]);
  mark(21,42,155,167,south,[.083,.113,.15]);
  mark(20,43,152,154,south,[.83,.87,.91]);
}
