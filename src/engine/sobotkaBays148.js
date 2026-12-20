import {Color} from 'three';
import earcut from 'earcut';

// Žánovská 4533/16. Same transverse ridge, two dormers and
// contrasting west cover in three GKÚ/NLC ortho cycles. Register
// the aerial image to the cadastral footprint before projecting.
export function isBays148(b){
  return b.i===6463&&b.west==='bu/F747FC5F-1817-4262-9E01-A2A8C28E51E4'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===18&&
    b.p[0][0]===-2358.44&&b.p[17][1]===-263.77;
}
const tx=Math.cos(.204),tz=Math.sin(.204);
const pos=(u,t)=>[-2382+(131+tx*u-tz*t)/12,-279+(123+tz*u+tx*t)/12];
export function prepareBays148(b){
  if(!isBays148(b))return;
  b.rf.e=[[-51,65],[-25,21],[4,16],[4,1],[52,1],[52,-13],[162,-13],[162,1],
    [220,1],[254,10],[254,160],[166,160],[141,160],[141,173],[79,173],[79,160],
    [57,160],[13,161],[-25,151],[-51,111]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[876,1429,2121];
}
export function bays148(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,f=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+f*h,z];
  };
  const paint=new Color(b.x).toArray();
  const roof=face=>slope(builder,key,face,rgb);
  const canopy=face=>slope(builder,'roofFlatWhite',face,[.21,.26,.31]);
  const U=point(4,63,44/65),W=point(4,111,49/76),L=point(33,84,1);
  const E=point(191,84,1),R=point(216,61,42/65),M=point(216,19),A=point(4,19);
  const B=point(66,19),C=point(156,19),D=point(114,66,47/65),T=point(114,19,47/65);
  canopy([v[0],v[1],v[2],A,U]);
  canopy([v[0],U,W,v[19]]);
  canopy([W,v[17],v[18],v[19]]);
  canopy([v[2],v[3],v[4],v[5],v[6],v[7],v[8],M,C,B,A]);
  roof([A,B,D,C,M,R,E,L,U]);
  roof([U,L,W]);
  roof([B,T,D]);
  roof([T,C,D]);
  builder.addTri('plasterClean',B,C,T,[0,0],[.65,0],[.36,.25],[tz,0,-tx],paint,true);
  roof([v[8],v[9],M]);
  roof([M,v[9],R]);
  const J=point(215,106,54/76);
  roof([v[9],v[10],J,R]);
  roof([E,R,J]);
  const S=point(115,103,.75),H=point(115,145,.75);
  roof([v[17],v[16],S,v[11],v[10],J,E,L,W]);
  roof([v[16],H,S]);
  roof([v[16],v[15],H]);
  roof([v[15],v[14],H]);
  roof([v[14],v[13],H]);
  roof([v[13],v[12],H]);
  roof([v[11],S,H]);
  roof([v[12],v[11],H]);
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
  const north=(u,t)=>h*(t-19)/65;
  mark(146,154,35,45,north,[.53,.81,.94]);
  mark(177,186,35,46,north,[.125,.19,.28]);
  mark(145,171,69,76,north,[.87,.91,.89]);
  mark(91,98,135,143,u=>h*.75*(u-57)/58,[.81,.80,.76]);
}
