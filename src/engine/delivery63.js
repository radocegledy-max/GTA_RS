import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const c=h=>new Color('#'+h).toArray();
const pale=c('e8e8e4'),ash=c('c6c6c2'),concrete=c('aeaba9'),dark=c('393a42');
const lead=c('5e5e62'),steel=c('94999f'),clay=c('84493c'),navy=c('2044b6'),wine=c('9c2346'),ruby=c('cc2a48');

function locker(b){
  return b.i===1225&&b.retail47&&b.h===4.65&&b.p?.length===7&&!b.ho?.length&&
    b.p[0][0]===-1594.5&&b.p[0][1]===146.8&&!(b.f?.[0]&1);
}
const left=.51,right=3.46,depth=.84;
export function lockerCollider63(b,grid){
  if(!locker(b))return false;
  const {at}=localFacade47(b,0,null,0);
  grid.addPolygon([b.p[0],at(left,0),at(left,depth),at(right,depth),at(right,0),...b.p.slice(1)]);
  return true;
}
function wall(f,base,height,cells,paint){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,height,cells,paint);
  for(const {l,r,b,t}of cells){
    f.side(l,b,t,-.16,0,1,steel);f.side(r,b,t,-.16,0,-1,steel);
    f.slab(l,r,t,-.16,0,[0,-1,0],steel);f.slab(l,r,b,-.16,0,[0,1,0],steel);
    f.face(l,r,b,t,-.16,dark);
  }
}

// OSM Z-Box on the chamfer (1225_0), at U=1.86, V=.71. SRF1
// places the red fronts at V=.83 and their white cover at 1.71 m.
// The compartment seams are schematic. No names copied from the wall.
function cabinet(f,base,dem){
  f.face(0,f.L,-3,4.65,0,ash);
  f.box(1.09,3.14,2.63,3.51,.01,.17,pale);
  f.face(1.14,3.09,2.68,3.46,.18,wine);
  const ground=u=>dem.surfaceAt(...f.at(u,.6))-base;
  const y=Math.min(ground(left),ground(right),ground((left+right)/2))-.03;
  f.box(left,right,y,1.67,.04,.81,dark);
  f.box(left-.035,right+.035,1.67,1.76,.02,depth+.025,pale);
  const pitch=(right-left-.08)/6;
  for(let i=0;i<6;i++){
    const u=left+.04+i*pitch;
    for(const [a,b]of [[y+.10,.49],[.50,.88],[.89,1.17],[1.18,1.45],[1.46,1.64]])
      if(b>a)f.face(u,u+pitch-.012,a,b,depth,ruby);
  }
  f.box(left+.04+pitch,left+.04+pitch*2,1.14,1.46,.83,.88,dark);
  f.face(left+.09+pitch,left+.01+pitch*2,1.21,1.4,.89,steel);
  const lettering=['0646 4600 0040','0333','0006 0636 3645 4544 4433 3303 3342 4241 4130 3000',
    '0006 0646 4640 4000','0046 0640'];
  for(const [j,glyph]of lettering.entries())for(const s of glyph.split(' ')){
    const [u,v,w,h]=Array.from(s,Number),k=.51/Math.hypot(w-u,h-v);
    const p=(x,z,d)=>f.p(2.07+(6*j+x+(h-v)*k*d)*.038,1.02+(z-(w-u)*k*d)*.038,.85);
    f.builder.addQuad('plasterClean',p(u,v,1),p(w,h,1),p(w,h,-1),p(u,v,-1),
      [0,0],[1,0],[1,1],[0,1],f.n,pale);
  }
}

// The 4206_6 registration translates the whole end by 2.8 m. Its
// boundaries are at U=2.82 and 27.31. Fit *all* six groups to the
// existing end, including the last one beyond the old photo crop.
// Median of 842 blue returns in the gate opening is RGB 32/68/182.
function loading(f,base,dem){
  const u=x=>(x-2.82)*f.L/(27.31-2.82);
  const cells=[5.32,9.34,13.21,17.29,21.29,25.19].map(x=>
    ({l:u(x-1.47),r:u(x+1.47),b:4.15,t:4.96}));
  const gate={l:u(7.23),r:u(11.31),b:dem.surfaceAt(...f.at(u(9.27),0))-base-.045,t:3.85};
  wall(f,base,5.6,[...cells,gate],c('bcb6af'));
  for(const {l,r,b,t}of cells){
    const step=(r-l-.06)/4;
    for(let i=0;i<4;i++)
      f.face(l+.06+step*i,l+step*(i+1),b+.057,t-.057,-.144,undefined,'winGlassModern');
    f.box(l-.03,r+.03,b-.037,b,-.13,.062,steel);
  }
  const {l,r,b,t}=gate,half=(l+r)/2;
  for(const [a,d] of [[l+.027,half-.015],[half+.015,r-.027]]){
    f.face(a,d,b+.02,t-.045,-.126,navy);
    for(const h of [.72,2.85])f.box(a+.052,a+.14,h,h+.13,-.126,-.08,dark);
  }
  f.box(half+.13,half+.172,1.1,1.42,-.124,-.054,dark);
  f.box(u(5.85),u(12.74),3.87,3.96,-.02,.16,lead);
  for(const x of [6.41,12.2])f.box(u(x)-.038,u(x)+.038,.05,3.86,.003,.084,steel);
  for(const x of [3.22,15.25,27.04])f.box(u(x)-.16,u(x)+.16,-.28,5.58,.001,.108,concrete);
  f.box(0,f.L,5.58,6.69,.004,.077,steel);
  f.box(0,f.L,6.69,6.84,.002,.123,lead);
}

// 1612_5. The red cabinet projects from the wall. Retain the plain
// middle under the gable. Foliage conceals the foot of the two dark
// recesses, so the bottom of their infills follows the terrain.
function endWall(f,base,dem){
  const cells=[5.42,10.58].map(x=>({l:x-.39,r:x+.39,b:dem.surfaceAt(...f.at(x,0))-base-.04,t:2.68}));
  wall(f,base,4.68,cells,c('aeafba'));
  for(const {l,r,b,t}of cells)f.face(l+.042,r-.042,b+.041,t-.049,-.144,lead);
  f.box(6.78,7.44,1.45,2.26,.004,.255,clay);
  f.face(6.81,7.41,1.48,2.23,.26,c('aa4136'));
  f.box(7.32,7.36,1.79,1.96,.26,.31,dark);
  for(const x of [5.66,6.65]){
    f.box(x-.203,x+.203,5.25,5.79,.002,.045,lead);
    f.face(x-.165,x+.165,5.28,5.76,.052,dark);
    for(let n=0;n<5;n++)f.face(x-.17,x+.17,5.3+n*.093,5.338+n*.093,.058,lead);
  }
  for(const [a,s,d,t]of [[0,4.68,6.3,6.48],[6.3,6.48,f.L,4.68]])
    f.builder.addQuad('plasterClean',f.p(a,s-.15,.032),f.p(d,t-.15,.032),f.p(d,t,.032),
      f.p(a,s,.032),[0,0],[1,0],[1,1],[0,1],f.n,clay);
}
export function renderDelivery63(b,i,builder,base,dem){
  if(b.f?.[i]&1||b.c!=='industrial')return false;
  if(i===6&&b.i===4206&&b.survey46&&b.h===5.6&&b.p?.length===8&&b.p[6][0]===-781.3){
    loading(localFacade47(b,i,builder,base),base,dem);
  }else if(i===5&&b.i===1612&&b.works56b&&b.h===4.68&&b.p?.length===7&&b.p[5][0]===-693){
    endWall(localFacade47(b,i,builder,base),base,dem);
  }else if(i===0&&locker(b)){
    cabinet(localFacade47(b,i,builder,base),base,dem);
  }else return false;
  return true;
}
