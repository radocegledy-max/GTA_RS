import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';

// RS_2397, súp. č. 630. See scripts/shop630_runs.py. Two independent
// SRF1 sections and the GKÚ/NLC orthomosaic show a single street wall.
// Keep the original survey and all eight edge numbers for atlas lookup.
const expected=[[-447.1,65.9],[-456.5,74.2],[-443.5,89.2],[-444.5,90.1],
  [-439,96.4],[-438,95.5],[-436.6,97.1],[-427.2,89]];
export function prepareShop630(b){
  if(b.source630||b.h!==7.36||b.c!=='commercial'||b.rf?.m!=='flat'||b.ho?.length||
     b.sectionEave||b.zbgis||b.square||b.west||b.airborneRoof||b.p.length!==8||
     b.f?.some(f=>f&1)||b.p.some(([x,z],i)=>Math.hypot(x-expected[i][0],z-expected[i][1])>.001))return;
  b.source630=b.p;
  b.p=b.p.slice();
  const [x,z]=b.p[1],[a,c]=b.p[6],length=Math.hypot(a-x,c-z);
  for(const [j,u] of [19.54,20.19,27.86,28.58].entries())
    b.p[2+j]=[x+(a-x)*u/length,z+(c-z)*u/length];
}

const paint=hex=>new Color('#'+hex).toArray();
const stone=paint('e4d7ce'),pale=paint('eee9e4'),dark=paint('454952');
const upper=[7.49,11.44,13.47,17.41,19.43,23.38,25.39,29.37];
const down=[0,-1,0],up=[0,1,0];

export function shop630Front(b,i,builder,base,recess){
  if(!b.source630||i<1||i>5)return false;
  // One continuous sheet per level, including the former end returns.
  if(i!==1)return true;
  const f=localFacade47({p:[b.p[1],b.p[6]]},0,builder,base);
  const lower=[
    [6.68,12.05,1.22,3.32,4,2.77],[12.69,17.82,1.22,3.32,3,2.77],
    [18.93,20.91,1.22,3.32,2,2.77],[21.91,23.62,.35,3.32,2,2.54],
    [24.94,26.61,.35,3.32,2,2.54],[27.58,30.01,1.22,3.32,2,2.77],
  ];
  for(const [lo,hi,d,depth,tint,windows] of [
    [-3,3.48,.18,-.135,stone,lower],
    [3.48,b.h,.44,-.23,pale,upper.map(u=>[u-.72,u+.72,4.79,7.01,2,6.53])],
  ]){
    const face=localFacade47({p:[f.at(0,d),f.at(f.L,d)]},0,builder,base);
    const bays=windows.map(([l,r,b,t,n,rail])=>({l,r,b,t,n,rail,entry:b<.5}));
    perforatedWall(builder,[face.x,face.z],[f.a,f.c],f.n,f.L,base,lo,hi,bays,tint);
    for(const slot of bays)recess(face,slot,pale,false,depth);
    f.side(0,lo,hi,0,d,-1,tint);
    f.side(f.L,lo,hi,0,d,1,tint);
  }
  f.slab(0,f.L,3.48,.18,.44,down,stone);
  f.slab(0,f.L,b.h,0,.44,up,pale);
  f.box(0,f.L,3.42,3.49,.18,.49,stone);
  f.face(0,21.91,-2,1.04,.186,paint('b68d74'));
  f.face(26.61,f.L,-2,1.04,.186,paint('b68d74'));
  return true;
}

export function shop630Roof(b,builder,base){
  // Local U runs in the reverse direction to edge 7. Three small elevated
  // clusters, with approximate sections. Do not treat these as a storey.
  const [x,z]=b.p[0],[a,c]=b.p[7],L=Math.hypot(a-x,c-z);
  const frame={x,z,dx:(a-x)/L,dz:(c-z)/L};
  const box=(u,v,w,d,lo,hi,key='anthraciteMetal')=>
    roofBox(builder,frame,u,v,base+lo,base+hi,w,d,key);
  box(14.04,1.53,1.02,1.05,7.38,9.21);
  box(13.9,1.32,.62,.34,9.2,10.36,'roofFlatWhite');
  box(24.56,9.93,.63,.53,7.38,10.18);
  box(24.47,9.74,.33,.41,10.17,11.11);
  box(19.62,12.21,.35,.47,7.38,10.16,'roofFlatWhite');
  box(19.53,12.21,.21,.56,10.15,10.59);
  // The ladder in 2397_7 starts above the ground-floor band. Both uprights
  // are separately resolved above the roof line. Rung spacing is approximate.
  const rear=localFacade47(b,7,builder,base);
  for(const u of [L-27.97,L-28.51]){
    rear.box(u-.026,u+.026,3.43,9.15,.202,.26,dark);
    for(const y of [3.46,7.72])rear.box(u-.026,u+.026,y,y+.052,0,.208,dark);
  }
  for(let j=0;j<16;j++){
    const y=3.63+j*.3;
    rear.box(L-28.49,L-27.99,y,y+.035,.214,.248,dark);
  }
}
