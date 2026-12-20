import {Color} from 'three';
import earcut from 'earcut';

// #6436. Two west dormers above an uninterrupted verge. The
// lower northern ridge is separate from the main roof behind it.
export function isWest134(b){
  return b.i===6436&&b.west==='bu/E48EA347-E93F-4F0F-BA76-B7346D601E05'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===13&&
    b.p[0][0]===-2278.34&&b.p[12][1]===-399.2;
}
const tx=Math.cos(.224),tz=Math.sin(.224);
const pos=(u,t)=>[-2302+(155+tx*u-tz*t)/12,-414+(139+tz*u+tx*t)/12];
export function prepareWest134(b){
  if(!isWest134(b))return;
  b.rf.e=[[1.5,-4],[42,-4],[42,-37],[130,-37],[130,-4],[162,-4],
    [162,87],[139,87],[139,151],[1.5,151]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[671,1318,1980];
}
export function west134(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const N=point(63,-4,h),S=point(63,151,h);
  const B=point(139,-4),T=point(94,41,45*h/76),H=point(162,41,45*h/76);
  const A=point(82,-37,.51*h),G=point(82,-4,.51*h);
  for(const face of [[N,S,v[8],v[7],T,B],[T,H,v[5],B],[T,H,v[6],v[7]],
    [A,G,v[1],v[2]],[G,A,v[3],v[4]]]){
    slope(builder,key,face,rgb);
  }
  wall(v[8],v[9],S,[-tz,0,tx]);
  wall(v[5],v[6],H,[tx,0,tz]);
  const north=[tz,0,-tx];
  for(const f of [[v[2],v[3],A],[v[0],v[1],N],[v[1],G,N],[N,G,B],[B,G,v[4]]]){
    wall(...f,north);
  }
  // Clip two triangular holes in the west slope before triangulation.
  const west=u=>(u-1.5)*h/61.5;
  const points=[N,S,v[9],v[0]],holes=[];
  function dormer(u,w,t){
    const p=point(u,t-17.5,west(u)),q=point(u,t+13,west(u));
    const tail=point(w,t,west(w)),front=point(u,t,west(w));
    holes.push(points.length);
    points.push(p,q,tail);
    slope(builder,key,[tail,front,p],rgb);
    slope(builder,key,[tail,front,q],rgb);
    wall(q,p,front,[-tx,0,-tz]);
  }
  dormer(6,38,51.4);
  dormer(7,39,98.5);
  const triangles=earcut(points.flatMap(([x,,z])=>[x,z]),holes);
  const uv=([x,g,z])=>[((z-N[2])*tx-(x-N[0])*tz)/3.2,
    Math.hypot((x-N[0])*tx+(z-N[2])*tz,g-N[1])/3.2];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3).map(k=>points[k]);
    builder.addTri(key,a,c,d,uv(a),uv(c),uv(d),[0,1,0],rgb,true);
  }
  // New overhangs outside the original walls.
  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  const g=-h*12/61.5,n=[tx*g,1,tz*g].map(x=>x/Math.hypot(g,1));
  const field=(s,t)=>point(s,t,west(s)+.038);
  for(const [a,d] of [[25.5,35],[40.6,44.7]]){
    builder.addQuad('plasterClean',field(55.5,a),field(62.1,a),field(62.1,d),field(55.5,d),
      [0,0],[.10,0],[.10,.09],[0,.09],n,[.72,.68,.59],true);
  }
}
