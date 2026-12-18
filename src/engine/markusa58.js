import {Color} from 'three';
import {roofBox} from './rimava.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// A. Markuša 20 and 22 and attached garage 5255. Individual wall
// coordinates in the aligned SRF1 cloud, not copied from the other house.
const colour=s=>new Color('#'+s).toArray();
const sand=colour('e5be98'),lilac=colour('c3bbd6'),wood=colour('694539');
const fascia=colour('634746'),wing=colour('b68d68'),frame=colour('f0ece9');
const screens=[colour('c18161'),colour('a68d88'),colour('858995')];
const wingRing=[[-270.5,-995.7],[-270.7,-995.6],[-272.7,-986.1],[-269.9,-985.5],[-267.9,-995.1]];
export function prepareMarkusa58(models){
  for(const b of models){
    if(b.i!==5299||b.c!=='garage'||b.zbgis||b.west||b.ho?.length||b.p.length!==5||
       Math.abs(b.h-4.88)>.001||b.rf?.m!=='mansard'||b.garageSlope||b.garageGable||
       !b.p.every(([x,z],i)=>Math.hypot(x-wingRing[i][0],z-wingRing[i][1])<.001))continue;
    b.markusa58=true;
    b.h=5.13;
    b.surveyRidge=7.53;
    b.rise=b.surveyRidge-b.h;
    b.estimate={source:'scan',h:b.h};
    b.rf={m:'hip',e:b.p};
  }
}

function annex(b,base,builder,dem,key,rgb){
  const front=localFacade47(b,2,builder,base);
  const [x,z]=front.at(1.38,0);
  const gate={l:.21,r:2.55,b:dem.surfaceAt(x,z)-base-.05,t:1.99};
  const window={l:.55,r:2.14,b:3.34,t:4.47};
  for(let i=0;i<5;i++){
    const f=i===2?front:localFacade47(b,i,builder,base);
    perforatedWall(builder,b.p[i],[f.a,f.c],f.n,f.L,base,-2,b.h,i===2?[gate,window]:[],wing);
  }
  for(const q of [gate,window]){
    const {l,r,b:s,t}=q;
    const isGate=q===gate;
    const tint=isGate?wood:frame,d=isGate?-.32:-.20;
    front.face(l,r,s,t,d,isGate?wood:undefined,isGate?'plasterClean':'winGlassModern');
    front.side(l,s,t,d,0,1,wing);front.side(r,s,t,d,0,-1,wing);
    front.slab(l,r,s,d,0,[0,1,0],tint);front.slab(l,r,t,d,0,[0,-1,0],wing);
    for(const a of [l,(l+r)/2,r])front.box(a-.028,a+.028,s,t,d,d+.056,tint);
    for(const a of [s,t])front.box(l,r,a-.03,a+.03,d,d+.055,tint);
    if(isGate){
      for(const a of [l+.25,l+.78,r-.78,r-.25])
        front.face(a-.15,a+.15,1.61,1.91,d+.02,undefined,'winGlassModern');
      front.box((l+r)*.5-.02,(l+r)*.5+.02,s,t,d+.04,d+.065,fascia);
    }else front.box(l-.07,r+.07,s-.068,s+.012,d,.11,frame);
  }
  front.box(0,front.L,b.h-.13,b.h,0,.12,fascia);

  // The scanned west gable spans the entire side wall. Do not turn
  // its short east-west ridge into a hip ending inside the footprint.
  const v=b.p.map(([x,z])=>[x,base+b.h,z]);
  for(const [a,c,k] of [[1,2,.48],[4,3,.49]]){
    const [x,z]=b.p[a],[u,w]=b.p[c];
    v.push([x+(u-x)*k,base+b.surveyRidge,z+(w-z)*k]);
  }
  const uv=([x,,z])=>[x/2.6,z/2.6];
  for(const f of [[5,2,3],[5,3,6],[5,6,4],[5,4,0],[5,0,1]]){
    const pts=f.map(i=>v[i]);
    builder.addTri(key,...pts,...pts.map(uv),[0,1,0],rgb,true);
  }
  for(const [i,j,k] of [[1,2,5],[3,4,6]]){
    const {n,L}=localFacade47(b,i,builder,base);
    builder.addTri('plasterClean',v[i],v[j],v[k],[0,0],[L/4,0],[L/8,.6],n,wing);
  }
}

function aerial(builder,f,base,warm){
  const [u,d,h]=warm?[1.94,-2.72,19.17]:[4.19,-3.39,14.74];
  const [x,z]=f.at(u,d);
  const room={x,z,dx:f.a,dz:f.c};
  const metal=(a,c,y,t,w,l)=>roofBox(builder,room,a,c,base+y,base+t,w,l,'anthraciteMetal');
  // Keep the TV hardware out of the building envelope, as elsewhere.
  builder.antennaPass?.(true);
  metal(0,0,warm?8.67:8.37,h,.069,.069);
  if(warm){
    for(const level of [11.02,13.09]){
      metal(0,0,level-.029,level+.029,2.52,.045);
      metal(0,0,level-.03,level+.03,.045,2.44);
    }
    metal(0,0,11.73,12.42,.34,.34);
    metal(-.22,0,12.1,12.15,1.22,.13);
  }else{
    metal(0,.39,10.86,10.92,.044,.84);
    metal(.26,.8,10.86,10.92,.62,.045);
    metal(0,.33,12.47,12.52,.045,.71);
    metal(-.54,.66,12.47,12.52,1.18,.042);
  }
  builder.antennaPass?.(false);
}

export function renderMarkusa58(b,base,builder,dem,key,rgb){
  if(b.i===5299&&b.markusa58&&b.c==='garage'){
    annex(b,base,builder,dem,key,rgb);
    return true;
  }
  const warm=b.i===5300;
  if((!warm&&b.i!==5094)||b.c!=='house'||b.p.length!==4||b.rf?.m!=='flat'||
    Math.abs(b.h-(warm?8.68:8.38))>.01)return false;
  const i=warm?2:0,[x,z]=b.p[i];
  if(Math.hypot(x+(warm?270.2:254.8),z+(warm?984.3:982.6))>.001||b.f[i]&1)return false;
  const f=localFacade47(b,i,builder,base);
  aerial(builder,f,base,warm);
  // Close the sides and head of each loggia against the existing
  // balcony plates. The rail itself remains at its surveyed depth.
  const d=warm?.68:.77,low=warm?2.47:2.30,top=warm?8.04:7.84;
  const colour=warm?sand:lilac;
  const spans=warm?[[.18,4.21],[4.61,8.24]]:[[.06,3.83],[4.04,7.75]];
  if(warm){
    // Flue on the shared side wall, 6.5 m back from the front.
    const room={x,z,dx:f.a,dz:f.c};
    roofBox(builder,room,.10,-6.50,base+b.h-.04,base+10.48,.41,.46,'plasterClean',sand);
    roofBox(builder,room,.10,-6.50,base+10.48,base+10.58,.48,.54,'anthraciteMetal');
  }
  const [[l,a],[c,r]]=spans;
  for(const [u,v] of [[l,l+.115],[a,c],[r-.115,r]])
    f.box(u,v,low-.14,top,-.003,d-.018,colour);
  f.box(l,r,top,b.h,-.003,d-.018,colour);
  for(const [left,right] of spans){
    for(const [j,y] of [low,low+3.02].entries()){
      const tint=screens[warm?j:2];
      f.box(left+.11,right-.11,y+.08,y+.88,d-.12,d-.083,tint);
    }
  }
  return false;
}
