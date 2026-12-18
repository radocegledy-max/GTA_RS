import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// Dostojevského 1665/1. GKÚ, INSPIRE Buildings and cadastral parcels,
// CC BY 4.0. One measured residence crosses C 418/4 and C 418/3. Clip
// its six-sided outline to the two parcels, preserving both editor IDs.
// Parcel attributes and the underlying BU layer are left unchanged.
const key='F55A71BC-A3BD-4BD2-B380-0AD5577D06CF';
const front=[[110.9614,-535.6817],[117.9085,-532.1857],[123.4282,-543.2275],
  [118.8633,-545.5179],[119.9835,-547.7553],[118.4835,-548.5125]];
const back=[front[5],[115.5314,-550.0026],[108.8915,-536.7234],front[0]];
const parts=[
  [4954,front,[0,2,2,2,2,1],[[128.3,-543.7],[118.9,-549.2],[109.6,-533.5],[119,-527.9]]],
  [4952,back,[2,0,0,1],[[118.9,-549.2],[116,-551.1],[106.6,-535.9],[109.9,-533.9]]],
];
const datum=6.36,high=7.32,low=6.46,cap=.16;
export function prepareDostojevskeho60(models,raw,dem){
  const pair=parts.map(([id])=>models.find(b=>b.i===id));
  // A stale or edited counterpart must not leave the pair half-replaced.
  if(!pair.every((b,k)=>b?.c==='house'&&!b.dost60&&!b.zbgis&&!b.ho?.length&&b.p.length===4&&
    b.p.every(([x,z],j)=>Math.hypot(x-parts[k][3][j][0],z-parts[k][3][j][1])<.001)))return;
  for(const [k,b] of pair.entries()){
    const [,ring,flags]=parts[k],p=ring.map(q=>q.slice());
    const levels=p.map(([x,z])=>dem.heightAt(x,z));
    const yg=levels.reduce((a,t)=>a+t,0)/levels.length;
    const h=datum+(k?low:high)-yg-.14-cap;
    Object.assign(b,{p,f:flags.slice(),yg,y0:Math.min(...levels),h,
      estimate:{source:'scan',h},calibrated:false,r:'roofBitumen',rf:{m:'flat'},
      surveyRidge:h+cap,buFootprint:b.p,zbgis:key,x:'#f1efe6',dost60:true});
    delete b.rise;
    if(raw[b.i])raw[b.i]={...raw[b.i],p,h,zbgis:key,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
  }
}

const paint=hex=>new Color('#'+hex).toArray();
const white=paint('f1efe6'),shadow=paint('a39f9b'),sill=paint('dfdcd5');
const frame=paint('4d515b'),stone=paint('858381'),capTone=paint('9198a3');
const up=[0,1,0],down=[0,-1,0];

// U is measured along the BU wall. Recesses from the registered point
// cloud are geometric. Do not copy tree canopies or blank in the loggia.
function recess(f,l,r,y,t,depth){
  f.side(l,y,t,-depth,0,1,shadow);
  f.side(r,y,t,-depth,0,-1,shadow);
  f.slab(l,r,y,-depth,0,up,stone);
  f.slab(l,r,t,-depth,0,down,sill);
}
function glazing(f,l,r,y,t,depth){
  f.face(l,r,y,t,-depth,undefined,'winGlassModern');
  for(const u of [l,(l+r)/2,r])f.box(u-.026,u+.026,y,t,-depth,-depth+.064,frame);
  for(const h of [y,t])f.box(l,r,h-.027,h+.027,-depth,-depth+.066,frame);
}
function street(f,h){
  // The left five metres are continuous white rendered masonry.
  const a=5.94,b=8.43,c=9.18,d=f.L-.14;
  f.face(0,a,-2,h,0,white);
  f.face(a,b,-2,1.08,0,sill);
  f.face(a,b,3.18,4.12,0,white);
  f.face(a,b,6.67,h,0,white);
  recess(f,a,b,1.08,3.18,.32);
  glazing(f,a,b,1.08,3.18,.32);
  recess(f,a,b,4.12,6.67,1.12);
  glazing(f,a,b,4.12,6.67,1.12);
  f.box(a,b,4.12,4.98,-.145,.044,sill);
  f.box(a,b,4.98,5.04,-.165,.069,capTone);
  f.face(b,c,-2,h,0,white);
  f.face(c,d,-2,.68,0,sill);
  f.face(c,d,6.92,h,0,white);
  f.face(d,f.L,-2,h,0,white);
  recess(f,c,d,.68,6.92,1.29);
  f.face(c,d,.68,1.24,-1.29,white);
  f.face(c,d,3.13,6.92,-1.29,white);
  glazing(f,c,d,1.24,3.13,1.29);
  f.slab(c,d,3.49,-1.29,.018,up,capTone);
  f.box(c,d,3.36,3.48,-1.29,.018,white);
}
function side(f,h){
  const a=2.24,b=4.63;
  f.face(0,a,-2,h,0,white);
  f.face(b,f.L,-2,h,0,white);
  f.face(a,b,-2,1.58,0,sill);
  f.face(a,b,3.46,h,0,white);
  recess(f,a,b,1.58,3.46,.21);
  glazing(f,a,b,1.58,3.46,.21);
  f.box(.92,f.L,3.80,3.94,-.04,.42,white);
}
function equipment(f,builder,base){
  const axis={x:f.x,z:f.z,dx:f.a,dz:f.c};
  const box=(u,d,y,h,w,z,mat,color)=>roofBox(builder,axis,u,-d,base+y,base+h,w,z,mat,color);
  for(const [u,d,h,w] of [[8.81,1.69,8.44,.78],[7.2,6.2,8.28,.43]]){
    box(u,d,7.23,h-.08,w,.49,'plasterClean',shadow);
    box(u,d,h-.08,h,w+.09,.58,'plasterClean',capTone);
  }
  // The 13 m return is a thin mast with cross-arms, not a third floor.
  builder.antennaPass?.(true);
  box(3.14,3.22,7.21,13.03,.066,.066,'anthraciteMetal');
  for(const [y,d] of [[9.55,2.52],[11.16,1.71]])
    box(3.14,3.22,y,y+.048,.055,d,'anthraciteMetal');
  builder.antennaPass?.(false);
}
export function renderDostojevskeho60(b,builder,base,roofKey,roofRgb){
  if(!b.dost60)return false;
  const main=b.i===4954;
  for(let i=0;i<b.p.length;i++){
    const f=localFacade47(b,i,builder,base);
    if(i===b.p.length-1){
      // A single exposed edge above the lower rear roof. No duplicate
      // internal face at the shared boundary between editable objects.
      if(main)f.face(0,f.L,b.h+cap+low-high,b.h+cap,0,white);
      continue;
    }
    if(main&&i===1){
      street(f,b.h);
      equipment(f,builder,base+b.h+cap-high);
    }else if(main&&i===2)side(f,b.h);
    else f.face(0,f.L,-2,b.h,0,white);
    f.face(0,f.L,b.h,b.h+cap,0,capTone);
    f.box(0,f.L,b.h+cap-.05,b.h+cap,-.007,.056,frame);
  }
  const tri=earcut(b.p.flat());
  const point=([x,z])=>[x,base+b.h+cap,z];
  const uv=([x,z])=>[x/3.6,z/3.6];
  for(let j=0;j<tri.length;j+=3){
    const p=tri.slice(j,j+3).map(i=>b.p[i]);
    builder.addTri(roofKey,...p.map(point),...p.map(uv),up,roofRgb,true);
  }
  return true;
}
