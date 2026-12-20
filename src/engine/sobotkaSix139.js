import {Color} from 'three';
import earcut from 'earcut';

// #6314. West and east gables branch off the high roof. The lower
// east wing has a north and a south gable and two dark rectangles.
export function isSix139(b){
  return b.i===6314&&b.west==='bu/953D5157-C64F-4FB5-9530-5BC55E4AA73E'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===14&&
    b.p[0][0]===-2204.85&&b.p[13][1]===-350.1;
}
const tx=Math.cos(.434),tz=Math.sin(.434);
const pos=(u,t)=>[-2221+(185+tx*u-tz*t)/12,-365+(132+tz*u+tx*t)/12];
export function prepareSix139(b){
  if(!isSix139(b))return;
  b.rf.e=[[0,-8],[35,-8],[75,-8],[117,-8],[117,35],[164,35],[164,57],[179,70],
    [179,97],[164,110],[164,135.5],[0,135.5],[0,121],[-49,121],[-49,48],[0,48]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.r='roofSlate';
  b.orthoRoofRgb=[2794,2686,2038];
}
export function six139(b,builder,v,top,rise,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const west=[-tx,0,-tz],east=[tx,0,tz],north=[tz,0,-tx],south=[-tz,0,tx];
  const rgb=[2.794,2.686,2.038];
  const roof=face=>slope(builder,'roofSlate',face,rgb);
  const left=(s,t)=>h*s/54.8,right=(s,t)=>h*(117-s)/62.2;
  const wing=right(65);
  const back=(s,t)=>wing*(t-35)/47,front=(s,t)=>wing*(135.5-t)/53.5;
  const N=point(54.8,12,h),M=point(54.8,104,h),J=point(65,82,wing),E=point(164,82,wing);
  const X=point(35,-8,left(35)),Y=point(75,-8,right(75));
  const P=point(35,135.5,left(35)),Q=point(82,135.5,right(82)),T=point(117,135.5);
  roof([X,Y,N]);
  roof([P,Q,M]);
  wall(v[0],v[3],Y,north);
  wall(v[0],Y,X,north);
  wall(v[11],T,Q,south);
  wall(v[11],Q,P,south);
  wall(v[5],v[10],E,east);

  // Cut the triangles from each parent plane. The height of the
  // front of each gable is an estimate based on its rear junction.
  function plane(border,face,along,n,cutouts){
    const points=[...border],holes=[];
    for(const [u,t,l,r,d] of cutouts){
      const on=(x,z)=>point(x,z,face(x,z));
      const p=along?on(u,l):on(l,t),q=along?on(u,r):on(r,t);
      const tail=along?on(d,t):on(u,d),tip=point(u,t,tail[1]-y);
      holes.push(points.length);
      points.push(p,q,tail);
      roof([tail,tip,p]);
      roof([tail,tip,q]);
      wall(p,q,tip,n);
    }
    const triangles=earcut(points.flatMap(([x,,z])=>[x,z]),holes);
    const origin=along?N:J;
    const uv=([x,g,z])=>{
      const a=(x-origin[0])*tx+(z-origin[2])*tz,c=(z-origin[2])*tx-(x-origin[0])*tz;
      return [(along?c:a)/3.2,Math.hypot(along?a:c,g-origin[1])/3.2];
    };
    for(let i=0;i<triangles.length;i+=3){
      const [a,c,k]=triangles.slice(i,i+3).map(j=>points[j]);
      builder.addTri('roofSlate',a,c,k,uv(a),uv(c),uv(k),[0,1,0],rgb,true);
    }
  }
  plane([N,M,P,v[11],v[0],X],left,true,west,
    [[6,8.5,-2,20,32],[8.5,60,24,98,44],[5,112.2,99,124,31]]);
  plane([N,M,Q,T,J,v[4],v[3],Y],right,true,east,[[112,19.5,5,32,80]]);
  plane([J,E,v[5],v[4]],back,false,north,[[130,39,119,145,63]]);
  plane([J,E,v[10],T],front,false,south,[[129,122,115,145,98]]);
  slope(builder,'roofFlatWhite',[v[6],v[7],v[8],v[9]],[.44,.42,.37]);
  slope(builder,'roofFlatWhite',[v[12],v[13],v[14],v[15]],[.17,.23,.26]);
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
    const field=(s,t)=>point(s,t,face(s,t)+.04);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.15,0],[.15,.09],[0,.09],n,col,true);
  }
  const dark=[.049,.082,.14],pale=[.52,.65,.76];
  mark(96,114,87,94.7,front,dark);
  mark(96,114,95,98,front,pale);
  mark(96,114,98.5,106.5,front,dark);
  mark(96,115,107,109.8,front,pale);
  mark(45,50,45,50,left,[.71,.78,.79]);
}
