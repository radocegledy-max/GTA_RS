import {courtyardLine89} from './courtyardLine89.js';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const c=h=>new Color('#'+h).toArray();
const peach=c('dfae93'),grey=c('c6c6c4'),pale=c('eeeae5'),steel=c('91959b');
const slate=c('56565b'),oak=c('5d362a'),dark=c('373034'),red=c('a34939'),trim=c('c66553');
const sites={2621:[345.2,484.8,3],2753:[193.9,476.4,2],3068:[221.4,667.1,3]};
export function prepareYard63(models){
  for(const b of models){
    const s=sites[b.i];
    if(!s||b.c!=='garage'||b.ho?.length||b.zbgis||b.west||b.square||b.airborneRoof||
       b.p?.length!==4||b.f?.[s[2]]&1||b.p[0][0]!==s[0]||b.p[0][1]!==s[1]||!Number.isFinite(b.yg))continue;
    if(b.i===2621){
      // 1776946550.942391. One burgundy leaf, 2.5 m, inset between
      // unequal reveals. Its centre sits right of the cadastral midpoint.
      if(!b.garageSlope||b.photoGateSpans?.[3]||b.h<2.6)continue;
      b.surveyGates={3:[{span:[2.24,2.48],height:1.98,rgb:[69,40,41]}]};
      b.x='#dfc5bd';
    }else if(b.i===2753){
      // 1776946778.700640 and SRF1. Fitted planes meet at 5.10 m.
      // Keep the observed cap at 5.16 m and the independent end gate.
      if(b.rf?.m!=='mansard'||b.r!=='roofSlate'||!b.photoGateSpans?.[1])continue;
      b.h=3.48;b.surveyRidge=5.16;b.rise=1.68;
      b.estimate={source:'scan',h:b.h};b.calibrated=false;b.x='#dfae93';
    }else{
      // 1776946342.672014. The measured fascia is at 3.00–3.16 m.
      // Taller points next to the hedge belong to the crown of the tree.
      if(b.rf?.m!=='flat'||b.garageSlope||b.photoGateSpans?.[3])continue;
      b.h=3;b.estimate={source:'scan',h:b.h};b.calibrated=false;b.x='#c6c6c4';
    }
    b.yard63=true;
  }
}
function wall(f,base,h,cells,paint){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,h,cells,paint);
  for(const {l,r,b,t}of cells){
    f.side(l,b,t,-.16,0,1,slate);f.side(r,b,t,-.16,0,-1,slate);
    f.slab(l,r,t,-.16,0,[0,-1,0],slate);f.slab(l,r,b,-.16,0,[0,1,0],slate);
    f.face(l,r,b,t,-.16,dark);
  }
}
function slope(f,l,r,d,e,h,t,col,material){
  const k=(h-t)/(e-d),norm=Math.hypot(k,1);
  const a=f.p(l,h,d),b=f.p(r,h,d),c=f.p(r,t,e),g=f.p(l,t,e);
  f.builder.addQuad(material,a,b,c,g,[0,0],[(r-l)/3,0],[(r-l)/3,(e-d)/3],[0,(e-d)/3],
    [f.n[0]*k/norm,1/norm,f.n[2]*k/norm],col);
}
function porch(f){
  // Red metal awning over the right door, not a second garage.
  f.box(5.14,7,2.14,2.24,0,.79,oak);
  for(const u of [5.14,6.52]){
    f.box(u,u+.09,1.66,2.58,0,.10,oak);
    f.box(u,u+.09,2.19,2.3,.1,.76,oak);
    for(const dir of [-1,1]){
      const x=u+(dir>0?.09:0);
      f.builder.addQuad('plasterClean',f.p(x,1.76,.10),f.p(x,2.19,.53),
        f.p(x,2.19,.65),f.p(x,1.64,.10),[0,0],[1,0],[1,1],[0,1],[dir*f.a,0,dir*f.c],oak);
    }
    for(const sign of [-1,1]){
      const h=sign>0?1.76:1.64,run=sign>0?.43:.55;
      f.builder.addQuad('plasterClean',f.p(u,h,.10),f.p(u+.09,h,.10),f.p(u+.09,h+run,.10+run),
        f.p(u,h+run,.10+run),[0,0],[1,0],[1,1],[0,1],[-.7071*sign*f.n[0],.7071*sign,-.7071*sign*f.n[2]],oak);
    }
  }
  slope(f,4.96,7.06,0,.84,2.73,2.32,red,'plasterClean');
  for(let u=5;u<7;u+=.18)slope(f,u,u+.027,0,.84,2.744,2.334,trim,'plasterClean');
  f.box(4.96,7.06,2.25,2.33,.79,.84,red);
}
export function renderYardFace63(b,i,builder,base,dem){
  if(b.yard63&&b.i===2621&&i===2)return courtyardLine89(b,builder,base,dem);
  if(!b.yard63||i!==sites[b.i]?.[2])return false;
  const f=localFacade47(b,i,builder,base),ground=u=>dem.surfaceAt(...f.at(u,.03))-base-.025;
  if(b.i===2621){
    // Retain the instanced gate, including terrain anchoring and hinges.
    f.box(.09,.19,-.25,2.55,.006,.12,dark);
    f.box(3.83,4.11,1.25,2.04,0,.052,slate);
    f.face(3.86,4.09,1.28,2,.057,oak);
    f.box(.04,f.L-.03,2.38,2.49,.02,.23,oak);
    slope(f,.04,f.L-.03,0,.24,2.57,2.49,slate,'plasterClean');
    return false;
  }
  if(b.i===3068){
    // The hedge masks both lower edges. Use simple dark panels below
    // the two visible heads, leaving hardware and signage unspecified.
    wall(f,base,b.h,[{l:2.1,r:3.24,b:ground(2.67),t:2.06},{l:4.54,r:5.02,b:1.26,t:2.14}],grey);
    f.face(2.16,3.18,ground(2.67)+.04,2,-.145,slate);
    f.face(4.59,4.97,1.32,2.08,-.145,undefined,'winGlassModern');
    return true;
  }
  const openings=[{l:2.17,r:3.11,b:ground(2.64),t:2.29},{l:5.47,r:6.23,b:ground(5.85),t:2.05}];
  wall(f,base,b.h,openings,peach);
  for(const {l,r,b:s,t} of openings){
    f.box(l-.15,l,s,t,-.02,.04,pale);f.box(r,r+.15,s,t,-.02,.04,pale);
    f.box(l-.15,r+.15,t,t+.17,-.02,.04,pale);
    f.face(l+.055,r-.055,s+.075,t-.06,-.148,l<3?pale:oak);
    f.face(l+.1,r-.1,s+.6,t-.11,-.134,undefined,'winGlassModern');
    f.box(r-.14,r-.095,s+.88,s+1.09,-.13,-.08,steel);
  }
  f.box(3.94,4.49,1.36,2.2,-.03,.026,slate);
  f.face(3.955,4.475,1.375,2.184,.031,steel);
  f.box(1.64,1.86,2.26,2.53,-.01,.08,steel);f.face(1.71,1.79,2.29,2.5,.087,pale);
  f.box(3.63,3.73,2.39,2.49,-.01,.036,dark);
  porch(f);
  return true;
}
export function renderYardRoof63(b,builder,base,pitch){
  if(!b.yard63||b.i!==2753)return false;
  const f=localFacade47(b,2,builder,base),len=f.L;
  const point=(j,y)=>[b.p[j][0],base+y,b.p[j][1]];
  const a=point(0,4.34),e=point(1,4.34),g=point(2,3.48),h=point(3,3.48);
  // Preserve the exact end wall lines, including the 56 mm skew.
  const peak=(j,k)=>{
    const [x,z]=b.p[j],[u,v]=b.p[k];
    const q=-2/((u-x)*f.n[0]+(v-z)*f.n[2]);
    return [x+q*(u-x),base+5.10,z+q*(v-z)];
  };
  const left=peak(2,1),right=peak(3,0);
  pitch(a,e,left);pitch(a,left,right);
  pitch(right,left,g);pitch(right,g,h);
  const tri=(i,x,y,z)=>builder.addTri('plasterClean',x,y,z,[0,0],[1,0],[1,1],localFacade47(b,i,builder,base).n,peach);
  const l=point(0,3.48),t=point(1,3.48);
  tri(0,l,t,e);tri(0,l,e,a);
  tri(1,t,g,left);tri(1,t,left,e);
  tri(3,h,l,right);tri(3,l,a,right);
  slope(f,0,len,0,.43,3.48,3.13,undefined,'roofSlate');
  f.box(0,len,3.01,3.14,.36,.48,slate);
  f.box(0,len,5.05,5.16,-2.07,-1.96,slate);
  return true;
}
