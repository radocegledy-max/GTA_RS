import {drawSection} from './industrialRoofs.js';
import {buildElevation} from './squareMasonry.js';
import {roofBox} from './rimava.js';
import {localFacade47} from './retail47.js';

// Building 2172 across the shared wall. Plaster at d≈−.07 m and
// the door plane at d≈−.89 m on precisely the same lower pass.
// Keep the original solid collision plan at this shallow recess.
export function renderMillEntry129(b,i,[l,r,t],builder,base,ground,addDoor){
  const f=localFacade47(b,i,builder,base),d=-.84;
  const grey=[.423,.411,.51],shade=[.21,.22,.275];
  const low=Math.min(ground-.15,-.34);
  f.side(l,low,t,0,d,1,grey);
  f.side(r,low,t,d,0,-1,grey);
  f.slab(l,r,t,d,0,[0,-1,0],grey);
  f.face(l,r,low,t,d,shade);
  const [x,z]=f.at((l+r)/2,d);
  addDoor(x,base+ground,z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),r-l-.06,t-ground-.11);
}

// The eastern annex of Mlynská. 2796_9 is edge 4 on the rendering wing.
// Its grid is unrelated to the three bays of the tall block on edge 5.
export function renderMlynska78(b,builder,dem,grid){
  if(!b.mlynska78||b.i!==2796||b.p.length!==9)return false;
  const p=b.p,base=b.yg+.14,h=b.h;
  const [x,z]=p[4],[a,c]=p[5],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  // The wall is 0.26 m behind the cadastral line in SRF1. Keep the
  // survey footprint intact and use the registered centres. The photo
  // gives the lights' proportions, with no mid bar on the two small ones.
  const openings=[
    {x:1.55,w:.58,b:1.69,t:2.51,recess:.145},
    {x:3.03,w:1.54,b:.73,t:2.51,recess:.19},
    {x:6.82,w:1.17,b:1.96,t:2.51,recess:.15,divisions:1}
  ];
  // Return 2796_8, frames 1776945898.648454 and 1776945901.746523.
  // Two narrow lights share a sill. A vertical foreground post is
  // superposed on the corner, so its shadow is not treated as a door.
  const sideLights=[
    {x:1.13,w:.49,b:1.02,t:2.24,recess:.21},
    {x:2.48,w:.61,b:1.02,t:2.24,recess:.09}
  ];
  for(const [i,[X,Z]] of p.entries()){
    if(b.f[i]&1)continue;
    const [A,C]=p[(i+1)%p.length],length=Math.hypot(A-X,C-Z);
    const tx=(A-X)/length,tz=(C-Z)/length;
    const eave=i===4?3.8:i>=6?3.51:h;
    const plan={style:'house',eave,color:'#f5d399',trim:'#c5a07b',casement:'#f3ede3',
      floors:[{openings:i===4?openings:i===3?sideLights:[]}]};
    buildElevation(builder,plan,b.i,[X,Z],[tx,tz],[-tz,0,tx],length,base,eave,
      u=>dem.surfaceAt(X+tx*u,Z+tz*u)-base);
  }

  // SRF1, perpendicular to original edge 9. The red plane starts
  // at 3.80 m and climbs 0.249 m/m up to the break at d=5.6 m.
  // Complete the hidden slope to the rear link at d=11.2 m. The two
  // flat extensions are distinct on the orthophoto and in the cloud.
  const depth=([X,Z])=>(X-x)*dz-(Z-z)*dx;
  const front=-Math.min(...p.map(depth)),rear=front+depth(p[1]);
  const angle=Math.atan2(-dx,dz)*180/Math.PI;
  const roof={
    addTri(key,A,B,C,...rest){
      if(key==='roofChurchTerra'&&A[1]===B[1]&&B[1]===C[1])key='roofBitumen';
      builder.addTri(key,A,B,C,...rest);
    }
  };
  drawSection(b,roof,base+h,'roofChurchTerra',[.86,.68,.74],{angle,fullHeightFaces:new Set([4,6,7,8]),points:[
    [0,h],[front,h],[front,3.8],[front+5.6,5.2],[rear,3.8],[rear,3.51],[front+17,3.51]
  ]});
  // Narrow projecting eave, soffit and the downpipe at its west end.
  const frame={x,z,dx,dz};
  const at=(u,d,y)=>[x+dx*u-dz*d,base+y,z+dz*u+dx*d];
  builder.addQuad('roofChurchTerra',at(0,0,3.8),at(L,0,3.8),at(L,.56,3.66),at(0,.56,3.66),
    [0,0],[L/4,0],[L/4,.144],[0,.144],[0,1,0],[.86,.68,.74],true);
  for(const u of [0,L])builder.addTri('roofSoffit',at(u,0,3.8),at(u,.56,3.66),at(u,0,3.66),
    [0,0],[.14,.035],[0,.035],u===0?[-dx,0,-dz]:[dx,0,dz]);
  roofBox(builder,frame,L/2,.27,base+3.46,base+3.66,L,.56,'roofSoffit');
  roofBox(builder,frame,L/2,.54,base+3.5,base+3.67,L,.12,'anthraciteMetal');
  roofBox(builder,frame,.21,.076,base-.35,base+3.48,.105,.17,'anthraciteMetal');
  grid.addPolygon(b.p);
  return true;
}
