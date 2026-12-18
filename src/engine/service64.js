import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Registered plans beside #3108. In the 1778482098.691567 panorama
// the tan, vented back wall crosses several cadastral seams. SRF1
// places the parapets near Y=5.84 and 6.00, not at a house ridge.
// [first X, first Z, wall on the public side, absolute roof plane].
const blocks={
  2478:[407.1,-112.1,1,5.57],2476:[411,-117.5,2,6.16],
  2474:[413,-120.2,2,5.84],2479:[413,-120.2,1,5.84],
  2475:[409.1,-144,0,7.36],2477:[412,-141.9,1,7.36]
};
const c=s=>new Color('#'+s).toArray();
const sand=c('d4b8a0'),ivory=c('e8ded5'),shadow=c('65514b'),warm=c('e8b395');
const orange=c('e98043'),cream=c('e5dfd9'),ash=c('aba099'),white=c('ececee'),lead=c('49484c');
function valid(b,r){
  return r&&!b.ho?.length&&!b.west&&!b.square&&!b.airborneRoof&&
    b.p?.length===4&&b.p[0][0]===r[0]&&b.p[0][1]===r[1]&&
    !(b.f?.[r[2]]&1)&&Number.isFinite(b.yg);
}
function details(i){
  if(i===2474)return [0,1.14,6.16];
  if(i===2479)return [7.71,null,6];
  if(i===2477)return [0,null,7.98];
}
export function prepareService64(models){
  for(const b of models){
    const row=blocks[b.i];
    if(!valid(b,row))continue;
    const floor=b.yg+.14,h=+(row[3]-floor-.08).toFixed(3);
    if(h<1.9||h>3.7)continue;
    b.h=h;b.surveyRidge=+((details(b.i)?.[2]??row[3])-floor).toFixed(3);
    b.rise=+(b.surveyRidge-h).toFixed(3);
    b.estimate={source:'scan',h};b.calibrated=false;
    b.rf={m:'flat'};b.r=b.i===2479||b.i===2478?'roofBitumen':'roofFlatWhite';
    b.service64=true;
  }
}
function vent(f,u,h){
  // The circular vents are small dark cores with a light metal rim.
  const pt=(i,r,v)=>f.p(u+r*Math.cos(i*Math.PI/5),h+r*Math.sin(i*Math.PI/5),v);
  for(let i=0;i<10;i++){
    const a=pt(i,.058,.021),b=pt(i+1,.058,.021);
    f.builder.addTri('plasterClean',f.p(u,h,.021),a,b,[.5,.5],[1,0],[1,1],f.n,lead);
    f.builder.addQuad('plasterClean',a,pt(i,.078,.014),pt(i+1,.078,.014),b,[0,0],[1,0],[1,1],[0,1],f.n,ash);
  }
}
const seams={
  2474:[[1.14],[1.68,2.77]],
  2476:[[.76],[]],
  2478:[[],[2.62]],
  2479:[[.93,4.14,7.47,10.56,13.65],[.38,1.42,3.62,5.16,6.22,7.88,10.03,11.02,13.17,14.74,15.77]]
};
function backing(b,f){
  const [lines,holes]=seams[b.i],h=b.h;
  for(const u of lines)f.box(u-.036,u+.036,-.32,h,.002,.058,shadow);
  for(const u of holes)vent(f,u,h-.226);
  f.box(0,f.L,h-.05,h+.08,-.06,.095,lead);
  if(b.i===2474||b.i===2476){
    const a=b.i===2474?0:.76,d=b.i===2474?1.14:f.L;
    f.face(a,d,-.25,h,.016,ivory);
  }
}
function shop(f,base,h){
  // White transoms across the five recesses visible on frame
  // 1778482087.898294. Their centres and depths also follow the
  // openings between the orange piers in the registered SRF1 trace.
  const cells=[2.34,3.84,5.34,6.84,8.34].map(u=>({l:u-.506,r:u+.506,b:.49,t:2.16}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,h,cells,orange);
  for(const {l,r,b,t}of cells){
    f.side(l,b,t,-.31,0,1,warm);f.side(r,b,t,-.31,0,-1,warm);
    f.slab(l,r,t,-.31,0,[0,-1,0],shadow);f.slab(l,r,b,-.31,0,[0,1,0],white);
    f.face(l,r,b,t,-.31,white);
    for(const [a,d]of [[b+.057,1.01],[1.1,t-.057]])f.face(l+.052,r-.052,a,d,-.299,undefined,'winGlassModern');
    f.box(l-.03,r+.03,b-.045,b,-.3,.085,white);
  }
  f.face(0,f.L,-2,.42,.004,ash);
  f.face(.89,f.L,2.16,h,.004,cream);
  f.box(.83,.94,-.04,h,-.02,.08,orange);
}
export function renderService64(b,builder,base,key,rgb){
  const row=blocks[b.i];
  if(!b.service64||!valid(b,row)||b.rf?.m!=='flat'||Math.abs(base+b.h+.08-row[3])>.001)return false;
  const h=b.h,side=row[2];
  for(let i=0;i<4;i++){
    const f=localFacade47(b,i,builder,base);
    if(b.i===2477&&i===side)shop(f,base,h+.08);
    else{
      const tone=b.i===2477?orange:b.i===2475||b.i===2476?ivory:sand;
      f.face(0,f.L,-2,h+.08,0,tone);
      if(i===side&&seams[b.i])backing(b,f);
    }
    const raised=i===side&&details(b.i);
    if(raised){
      const [l,r,top]=raised;
      f.box(l,r??f.L,h+.08,top-base-.07,-.29,.018,b.i===2477?cream:ivory);
      f.box(l,r??f.L,top-base-.07,top-base,-.32,.08,lead);
    }else if(!seams[b.i]||i!==side)f.box(0,f.L,h,h+.08,0,.042,lead);
  }
  for(const ix of [[0,1,2],[0,2,3]]){
    const q=ix.map(i=>b.p[i]);
    builder.addTri(key,...q.map(([x,z])=>[x,base+h+.08,z]),
      ...q.map(([x,z])=>[x/4,z/4]),[0,1,0],rgb,true);
  }
  return true;
}
