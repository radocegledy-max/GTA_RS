import {Color} from 'three';
import earcut from 'earcut';

// #6260. The west and east parts have two continuous ridges at
// different depths. The canopy covers part of the curved south wall.
export function isDeck135(b){
  return b.i===6260&&b.west==='bu/79997E1B-961D-45B6-945A-13C7A8A2D519'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===17&&
    b.p[0][0]===-2289.78&&b.p[16][1]===-196.83;
}
const tx=Math.cos(.207),tz=Math.sin(.207);
const pos=(u,t)=>[-2302+(140+tx*u-tz*t)/12,-210+(136+tz*u+tx*t)/12];
export function prepareDeck135(b){
  if(!isDeck135(b))return;
  b.rf.e=[[-3,-2],[70,-2],[70,-11],[194,-11],[194,135],[190,135],
    [190,173],[123,173],[123,154],[58,154],[58,122],[-3,122]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1196,1770,1992];
}
export function deck135(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const west=[-tx,0,-tz],east=[tx,0,tz],south=[-tz,0,tx],north=[tz,0,-tx];
  const main=t=>h*Math.min((t+11)/79,(154-t)/86);
  const side=t=>.70*h*Math.min((t+2)/62.4,(122-t)/61.6);
  const L=point(70,68,h),R=point(194,68,h);
  const U=point(-3,60.4,.70*h),V=point(70,60.4,.70*h),Z=point(70,122);
  const A=point(58,122,main(122)),B=point(70,122,main(122));
  const P=point(123,135,main(135)),Q=point(194,135,main(135)),J=point(123,135);
  slope(builder,key,[U,V,v[1],v[0]],rgb);
  slope(builder,key,[U,V,Z,v[10],v[11]],rgb);
  slope(builder,'roofFlatWhite',[J,v[5],v[6],v[7],v[8]],[.16,.22,.26]);
  wall(v[0],v[11],U,west);
  for(const a of [[v[2],v[1],V],[V,L,v[2]],[L,V,B],[B,V,Z],[v[9],v[10],A]]){
    wall(...a,west);
  }
  for(const a of [[R,Q,v[4]],[v[4],v[3],R],[P,v[8],J]])wall(...a,east);
  wall(A,v[10],Z,north);
  wall(A,Z,B,north);
  wall(P,J,v[4],south);
  wall(P,v[4],Q,south);

  function dormer(border,l,u,r,t,d,n){
    const p=point(l,d,main(d)),q=point(r,d,main(d));
    const tail=point(u,t,main(t)),front=point(u,d,main(t));
    const points=[...border,p,q,tail];
    const triangles=earcut(points.flatMap(([x,,z])=>[x,z]),[border.length]);
    const uv=([x,g,z])=>[((x-L[0])*tx+(z-L[2])*tz)/3.2,
      Math.hypot((z-L[2])*tx-(x-L[0])*tz,g-L[1])/3.2];
    for(let i=0;i<triangles.length;i+=3){
      const [a,c,k]=triangles.slice(i,i+3).map(j=>points[j]);
      builder.addTri(key,a,c,k,uv(a),uv(c),uv(k),[0,1,0],rgb,true);
    }
    slope(builder,key,[tail,front,p],rgb);
    slope(builder,key,[tail,front,q],rgb);
    wall(p,q,front,n);
  }
  dormer([L,R,v[3],v[2]],88,128,175,43,0,north);
  dormer([L,R,Q,P,v[8],v[9],A,B],114,139,172,90,123,south);

  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  function mark(l,r,t,u,face,col){
    const g=12*(face(t)-face(u))/(u-t);
    const n=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
    const field=(s,t)=>point(s,t,face(t)+.038);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  const light=[.86,.94,.98],gray=[.39,.54,.67];
  mark(16,24,32,41,side,gray);
  mark(50,58,30,39,side,gray);
  mark(15,24,82,92,side,light);
  mark(49,58,80,90,side,light);
  mark(90.5,99,104,115,main,light);
  mark(169,176,57,62,main,[.66,.61,.58]);
  // Raised pale rails and the colour underneath are visible. The
  // material, elevation and supports are not resolved in the imagery.
  for(const u of [138.2,163.7,188]){
    mark(u-1.6,u+1.6,136.5,172,()=>0,[.72,.80,.85]);
  }
}
