import {Color} from 'three';
import earcut from 'earcut';

// Žánovská 5183/2A. The central diagonals and the two small
// opposing hips recur at different contrast in two aerial cycles.
// Only the location of their plan edges is measured.
export function isCascade147(b){
  return b.i===6276&&b.west==='bu/813B72A0-5CB1-4219-B5C2-BE8FF1344ACA'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===18&&
    b.p[0][0]===-2167.41&&b.p[17][1]===-204.72;
}
const tx=Math.cos(.181),tz=Math.sin(.181);
const pos=(u,t)=>[-2189+(146+tx*u-tz*t)/12,-216+(106+tz*u+tx*t)/12];
export function prepareCascade147(b){
  if(!isCascade147(b))return;
  b.rf.e=[[0,0],[30,0],[30,-39],[119,-39],[119,1],[129,1],[129,6],[181,6],
    [181,146],[190,146],[190,243],[89,243],[89,167],[53,167],[53,137],[-2,137]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1063,2085,2758];
}
export function cascade147(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,f=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+f*h,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const A=point(58,-10,.37),B=point(89,-10,.37),T=point(56,1);
  const W=point(-136/137,68,.74),J=point(56,68,.74),L=point(56,137);
  roof([A,B,v[3],v[2]]);
  roof([v[2],v[1],A]);
  roof([v[3],v[4],B]);
  roof([A,B,v[4],T,v[1]]);
  roof([W,J,T,v[1],v[0]]);
  roof([W,J,L,v[15]]);
  wall(v[0],v[15],W,[-tx,0,-tz]);
  wall(T,L,J,[tx,0,tz]);

  const M=point(94,38,38/60),U=point(95,46,39/60),N=point(116,72,1);
  const Z=point(131,95,.75),F=point(134,119,.62);
  const G=point(89,137,.37),D=point(89,161),P=point(174,161);
  const E=point(181,161),Q=point(190,161),K=point(181,12);
  roof([T,v[5],M]);
  roof([v[5],v[6],U,M]);
  roof([v[6],v[7],K,N,U]);
  roof([T,L,N,U,M]);
  roof([N,L,G,Z]);
  roof([Z,G,D,F]);
  roof([F,D,P]);
  roof([K,E,P,F,Z,N]);
  roof([v[8],v[9],Q,E]);
  const Y=point(139,190,.62);
  roof([D,Q,Y]);
  roof([Q,v[10],Y]);
  roof([v[11],v[10],Y]);
  roof([D,v[11],Y]);
  const X=point(89,137);
  wall(L,G,X,[-tz,0,tx]);
  wall(G,X,D,[-tx,0,-tz]);
  slope(builder,'roofFlatWhite',[X,v[12],v[13],v[14]],[.44,.27,.19]);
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
  const flank=u=>h*(u-56)/60;
  mark(60,66,44,49,flank,[.055,.046,.039]);
  mark(62,69,51,55,flank,[.91,.92,.89]);
  mark(62,68,80,85,flank,[.055,.046,.039]);
  mark(62,71,87,91,flank,[.91,.92,.89]);
  mark(73,79,98,103,flank,[.112,.105,.106]);
  mark(73,80,139,152,()=>0,[.185,.198,.194]);
}
