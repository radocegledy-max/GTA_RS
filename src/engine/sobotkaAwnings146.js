import {Color} from 'three';
import earcut from 'earcut';

// M. R. Štefánika 137/9. The north and west covers extend beyond the
// surveyed outline. Model just their visible surfaces. The registered
// entrance on edge 3 and the collision ring must not move.
export function isAwnings146(b){
  return b.i===6348&&b.west==='bu/AD70C796-0226-4A4C-9315-FE477A5EB2FD'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===20&&
    b.p[0][0]===-2396.42&&b.p[19][1]===-343.03;
}
const tx=Math.cos(.217),tz=Math.sin(.217);
const pos=(u,t)=>[-2415+(172+tx*(u-7)-tz*(t+3))/12,-355+(143+tz*(u-7)+tx*(t+3))/12];
export function prepareAwnings146(b){
  if(!isAwnings146(b))return;
  b.rf.e=[[1,-2],[52,-2],[52,-32],[56,-32],[56,-76],[145,-79],[145,-32],[153,-32],
    [153,126],[127,126],[127,136],[75,136],[75,126],[52,126],[52,99],[1,99],
    [1,92],[-62,92],[-62,10],[1,10]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1116,1923,2397];
}
export function awnings146(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const N=point(103.5,-32,h),C=point(103.5,44.5,h),S=point(103.5,106.5,h),W=point(1,44.5,h);
  const east=u=>h*(153-u)/49.5;
  const U=point(153,17),V=point(153,96),J=point(112,52,east(112)),E=point(153,52,east(112));
  roof([N,C,v[1],v[2]]);
  roof([W,C,v[1],v[0]]);
  roof([W,C,v[14],v[15]]);
  roof([C,S,v[13],v[14]]);
  roof([v[13],v[8],S]);
  roof([N,C,S,v[8],V,J,U,v[7]]);
  roof([J,E,U]);
  roof([J,E,V]);
  wall(v[0],v[15],W,[-tx,0,-tz]);
  wall(v[2],v[7],N,[tz,0,-tx]);
  wall(U,V,E,[tx,0,tz]);
  slope(builder,'roofFlatWhite',v.slice(3,7),[.36,.42,.42]);
  slope(builder,'roofFlatWhite',v.slice(16,20),[.44,.55,.62]);
  slope(builder,'roofFlatWhite',v.slice(9,13),[.66,.47,.3]);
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
  const front=(_,t)=>h*(99-t)/54.5,back=(_,t)=>h*(t+2)/46.5;
  mark(72,81,53,60,front,[.115,.102,.107]);
  mark(132,139,-4,4,east,[.66,.65,.59]);
  mark(35,40,36,41,back,[.74,.65,.57]);
  mark(28,32,25,31,back,[.115,.09,.08]);
}
