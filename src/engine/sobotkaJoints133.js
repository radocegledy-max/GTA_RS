import {Color} from 'three';
import earcut from 'earcut';

// #6322. In HRES the west verge runs straight over the wall recess.
// Both side returns meet the long outside edge at about mid-depth.
export function isJoints133(b){
  return b.i===6322&&b.west==='bu/9B28C69F-65D2-4BDB-B38E-3B6B21BAEE2D'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===12&&
    b.p[0][0]===-2239.52&&b.p[11][1]===-391.29;
}
const tx=Math.cos(.221),tz=Math.sin(.221);
const pos=(u,t)=>[-2264+(118+tx*u-tz*t)/12,-416+(91+tz*u+tx*t)/12];
export function prepareJoints133(b){
  if(!isJoints133(b))return;
  b.rf.e=[[0,-1],[103,-1],[103,38],[236,38],[236,208],[37,208],[37,65],[0,65]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[3371,3868,3456];
}
export function joints133(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  // Keep the site peak. Use the same slope on either part of the west
  // face, where the small northern hip branches off towards the road.
  const west=.70*h*30/55,east=.70*h*36/65;
  const A=point(32,31.5,west),B=point(67,31.5,west),C=point(67,38+58*30/55,west);
  const P=point(92,96,.70*h),Q=point(171,96,.70*h);
  const R=point(92,146,.70*h),S=point(171,146,.70*h);
  const W=point(94,119.7,h),E=point(168,119.7,h);
  const L=point(37,87),M=point(37,155),J=point(67,122,west),D=point(37,122,west);
  const F=point(236,87),G=point(236,157),K=point(200,123,east),H=point(236,123,east);
  const paint=new Color(b.x).toArray();
  for(const [a,c,d,r] of [[L,M,D,-1],[G,F,H,1]]){
    builder.addTri('plasterClean',a,c,d,[0,0],[.9,0],[.45,.2],[tx*r,0,tz*r],paint,true);
  }
  for(const face of [[0,1,B,A],[1,2,C,B],[7,6,B,A],[7,0,A],[2,3,Q,P,C],
    [P,Q,E,W],[R,S,E,W],[P,R,W],[Q,S,E],[4,5,R,S],
    [6,L,J,M,5,R,P,C,B],[J,D,L],[D,J,M],[3,F,K,G,4,S,Q],[H,K,F],[K,H,G]]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }
  const outline=[...b.rf.e,...b.p];
  const triangles=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  const g=12*.30*h/(146-119.7),n=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
  const field=(s,t)=>point(s,t,h*(1-.30*(t-119.7)/(146-119.7))+.04);
  const mark=(l,r,t,u,col)=>builder.addQuad('plasterClean',
    field(l,t),field(r,t),field(r,u),field(l,u),[0,0],[.1,0],[.1,.09],[0,.09],n,col,true);
  mark(120,130,138,145,[.89,.95,.97]);
  mark(137,141,131,138,[.12,.16,.17]);
}
