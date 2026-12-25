import {photoStacks68} from './photoStacks68.js';
import {roofBox} from './rimava.js';

const steel=[.43,.46,.49],graphite=[.15,.16,.18],brick=[.29,.17,.13],lining=[.045,.046,.048];
const key='anthraciteMetal';

function local(builder,x,z,base,angle){
  const a=angle*Math.PI/180;
  const frame={x,z,dx:Math.cos(a),dz:Math.sin(a)};
  return (u,v,low,top,width,depth,tint=steel,material=key)=>
    roofBox(builder,frame,u,v,base+low,base+top,width,depth,material,tint);
}

// Okružná 54. Three distinct runs above the tiled ridge. The forward
// riser narrows above 8.26 m. The two shorter bodies sit off the ridge.
// Do not use the taller, disconnected tree returns over the rear wing.
function ridge(builder,base){
  const box=local(builder,-1362.46,603.47,base,125);
  for(const [u,v,w,d,h] of [[.11,-.10,.77,.75,8.26],[1.37,.59,1.01,.71,7.82],[3.36,.62,.68,.67,7.87]]){
    box(u,v,6.32,h-.08,w,d,brick,'plasterClean');
    box(u,v,h-.08,h,w+.09,d+.09,graphite);
  }
  box(-.12,-.02,8.26,9.52,.23,.49);
  box(-.12,-.02,9.52,9.58,.29,.58,graphite);
}

// Okružná 25. Measurements are on the top storey, not the flat garage
// roof at 4.05 m. Keep the receiver masts separate from the masonry.
function okruzna(builder,base){
  const flue=local(builder,-1315.46,612.05,base,-49);
  flue(-.03,-.21,7.62,9.16,.65,.63,brick,'plasterClean');
  flue(-.03,-.21,9.16,9.25,.74,.72,graphite);
  builder.antennaPass?.(true);
  const a=local(builder,-1315.35,611.94,base,0);
  a(0,0,9.24,13.65,.09,.09);
  a(0,.01,11.67,12.48,.46,.09);
  a(0,-.16,12.83,13.56,.09,.55);
  const b=local(builder,-1313.36,619.15,base,0);
  b(0,0,8.12,11.96,.08,.08);
  b(0,.09,9.65,9.73,1.87,.08);
  b(0,.09,9.66,9.72,.07,1.76);
  b(0,.07,10.75,10.83,.07,1.82);
  b(0,-.07,11.85,11.93,.07,2.17);
  const c=local(builder,-1315.68,618.87,base,0);
  c(0,0,8.12,10.38,.06,.06);
  c(.12,-.26,10.32,10.39,.31,.59);
  builder.antennaPass?.(false);
}

// Súpisné číslo 1818. A circular section is visible outside the higher
// wall from 15 m to 27.25 m. Extend the pipe to the lower deck, which the
// airborne scan puts at 5.75 m; the lean-to under the red strip is 8.6 m
// there (8.5–8.7 m), not level with the deck. The
// lower connection, rim thickness and metal finish are approximations.
// A second shaft to the west is outside the building and is not included.
function plant(b,builder,base,deck){
  const foot=deck-.04,eave=8.55,wall=deck-.01;
  const x=-116.59,z=284.43,r=.33;
  const face=(a,b,c,d,normal,color)=>{
    const span=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])/4;
    const w=span(a,b);
    builder.addQuad(key,a,b,c,d,[0,0],[w,0],[w,span(b,c)],[0,span(a,d)],normal,color);
  };
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,t=a+Math.PI/8,m=(a+t)/2;
    const point=(angle,d,h)=>[x+d*Math.cos(angle),base+h,z+d*Math.sin(angle)];
    const A=point(a,r,27.25),B=point(t,r,27.25),C=point(t,.285,27.25),D=point(a,.285,27.25);
    face(point(a,r,foot),point(t,r,foot),B,A,[Math.cos(m),0,Math.sin(m)],steel);
    face(A,B,C,D,[0,1,0],graphite);
    face(point(t,.285,foot),point(a,.285,foot),D,C,[-Math.cos(m),0,-Math.sin(m)],lining);
  }
  // GKÚ ortho shows one red strip at the south-west edge of the low
  // roof. Voxel tops rise slightly inwards, toward the raised wall.
  const a=-176.876*Math.PI/180,tx=Math.cos(a),tz=Math.sin(a);
  const u=Math.min(...b.p.map(([x,z])=>x*tx+z*tz)),v=Math.min(...b.p.map(([x,z])=>z*tx-x*tz));
  const p=(s,d,h)=>[(s+u)*tx-(d+v)*tz,base+h,(s+u)*tz+(d+v)*tx];
  const south=36.12,end=49.12,width=4.64;
  const A=p(south,0,eave),B=p(end,0,eave),C=p(end,width,eave+.25),D=p(south,width,eave+.25);
  const slope=.25/width,n=Math.hypot(1,slope);
  // The lean-to stands 2.8 m above the deck: plaster walls, not a metal rim.
  const side=(a,b,c,d,normal)=>{
    const w=Math.hypot(a[0]-b[0],a[2]-b[2])/4;
    builder.addQuad('plasterClean',a,b,c,d,[0,0],[w,0],[w,(c[1]-b[1])/4],[0,(d[1]-a[1])/4],normal);
  };
  builder.addQuad('roofTerra',A,B,C,D,[0,0],[3.25,0],[3.25,1.16],[0,1.16],[tz*slope/n,1/n,-tx*slope/n]);
  side(p(end,width,wall),p(south,width,wall),D,C,[-tz,0,tx]);
  side(p(south,width,wall),p(south,0,wall),A,D,[-tx,0,-tz]);
  side(p(end,0,wall),p(end,width,wall),C,B,[tx,0,tz]);
  side(p(south,0,wall),p(end,0,wall),B,A,[tz,0,-tx]);
}

export function renderMeasuredStacks63(b,builder,top){
  if(b.ho?.length||b.airborneRoof||!b.p?.length)return;
  const [x,z]=b.p[0];
  if(b.c==='house')photoStacks68(b,builder,top);
  switch(b.i){
    case 1156:
      if(b.okruzna55&&b.c==='house'&&b.p.length===9&&x===-1312&&z===622)
        okruzna(builder,top-3.8);
      break;
    case 1698:
      if(b.roof46&&b.c==='house'&&b.p.length===10&&x===-1378.1&&z===619.4)
        ridge(builder,top-2.76);
      break;
    case 2562:
      if(b.industrialRoof&&b.c==='industrial'&&b.p.length===12&&x===-80.4&&z===242.4)
        plant(b,builder,top-b.h,b.h);
      break;
  }
}
