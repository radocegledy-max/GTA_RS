import {Color} from 'three';
import earcut from 'earcut';

// P. J. Šafárika 4681/7. HRES shows three near-parallel strips on
// the western wing and three on the east. Do not copy the arrangement
// to the other faces or assume the function of any of the dark fields.
export function isElbow145(b){
  return b.i===6171&&b.west==='bu/48FB3079-D4C0-4B4E-9A9E-374C9941F0F1'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===20&&
    b.p[0][0]===-2260.29&&b.p[19][1]===-385.74;
}
const tx=Math.cos(.212),tz=Math.sin(.212);
const pos=(u,t)=>[-2266+(70+tx*u-tz*t)/12,-394+(83+tz*u+tx*t)/12];
export function prepareElbow145(b){
  if(!isElbow145(b))return;
  b.rf.e=[[0,0],[213,0],[254,0],[254,50],[350,50],[308,146],[256,146],
    [247,164],[236,164],[236,199],[213,199],[213,229],[117,229],
    [117,184],[80,166],[80,107],[0,107]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1072,1849,2330];
}
export function elbow145(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const a=.8*h,d=.6*h;
  const W=point(50,53,a),A=point(99,53,a),B=point(111,40,h),C=point(161,43,h);
  const N=point(74,0),Z=point(117,83),K=point(99,107),G=point(117,107);
  const D=point(161,142,h),H=point(117,194),X=point(213,194);
  const U=point(147,197,.45*h),V=point(179,197,.45*h);
  roof([v[0],v[16],W]);
  roof([W,A,N,v[0]]);
  roof([W,A,K,v[16]]);
  roof([A,B,N]);
  roof([B,C,v[1],N]);
  roof([B,C,A]);
  roof([A,C,Z]);
  roof([K,G,Z,A]);
  roof([C,D,H,Z]);
  roof([C,D,X,v[1]]);
  roof([D,H,U]);
  roof([D,X,V]);
  roof([U,V,D]);
  roof([H,U,v[12]]);
  roof([X,V,v[11]]);
  roof([U,V,v[11],v[12]]);

  const J=point(213,38,d),R=point(213,86,d),M=point(213,96,d);
  const E=point(329.875,96,d),T=point(213,146);
  roof([v[1],v[2],J]);
  roof([J,R,v[3],v[2]]);
  roof([M,E,v[4],v[3],R]);
  roof([M,E,v[5],T]);
  for(const [p,q] of [[J,R],[R,M]])wall(v[1],p,q,[-tx,0,-tz]);
  wall(v[1],M,T,[-tx,0,-tz]);
  wall(v[4],v[5],E,[tx*.916-tz*.401,0,tz*.916+tx*.401]);
  slope(builder,'roofFlatWhite',[v[13],v[14],v[15],G],[.47,.38,.28]);
  slope(builder,'roofFlatWhite',[T,...v.slice(6,11)],[.48,.41,.32]);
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
  const dark=[.083,.095,.15],lighter=[.16,.19,.24];
  const west=(_,t)=>a*(107-t)/54,east=(_,t)=>d*(146-t)/50;
  for(const [l,r] of [[45.5,58],[60,72],[75,86]])mark(l,r,67.5,93.5,west,dark);
  for(const [l,r] of [[213.1,215.5],[220.5,225.4],[231.5,236.4]])mark(l,r,111,124,east,lighter);
  const front=(_,t)=>h*(197-t)/100+.45*h;
  mark(155.5,159.5,167,175,front,[.79,.81,.82]);
  mark(165,168,167,175,front,lighter);
  const flank=u=>h*(213-u)/52;
  mark(172,177,128,131,flank,[.069,.055,.052]);
  mark(173,180,133,137,flank,[.79,.81,.82]);
  // Coordinates on the triangular valley between A, C and Z.
  const valley=(u,t)=>a+h*((.2*30-.8*10)*(u-99)+(-.8*62-.2*18)*(t-53))/(62*30+10*18);
  mark(117,123,54,64,valley,[.92,.94,.91]);
}
