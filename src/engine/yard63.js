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
// Súp. 5478. The registered rectangle ends at 7.07 m. SRF1 returns
// continue across a third opening to U=10.45 and then switch to an
// open, lower red roof until U=17.6. Use this shell only for drawing
// and collisions. Keep both ends of the street gate in their old frame.
export function yardShell63(b){
  if(b.i!==2753||!b.yard63||b.c!=='garage'||b.h!==3.48||b.surveyRidge!==5.16||
     JSON.stringify(b.p)!=='[[193.9,476.4],[197.3,470.2],[193.9,468.3],[190.5,474.5]]')return b;
  const {a,c}=localFacade47(b,2),shift=([x,z])=>[x+a*10.45,z+c*10.45];
  return {...b,kupelna2753:true,p:[shift(b.p[1]),b.p[1],b.p[2],shift(b.p[2])]};
}

// 1776946816.377189 and 1776946814.678247. Garden wall, dark two-tone
// gate and capped end pier stop just short of the house at Kúpeľná 1.
function screen2753(b,builder,base,grid){
  const f=localFacade47(b,1,builder,base),x=f.L;
  const grey=c('656b78'),brown=c('51392e'),brownStone=c('80594c');
  for(const [a,d] of [[x,x+4.79],[x+7.47,x+8.23]]){
    f.box(a,d,-1.2,.56,-.18,.16,brownStone);
    f.box(a,d,.56,1.94,-.17,.15,peach);
    slope(f,a,d,0,.29,2.32,1.98,undefined,'roofSlate');
    slope(f,a,d,-.29,0,1.98,2.32,undefined,'roofSlate');
    f.box(a,d,1.92,1.98,-.29,.29,slate);
    for(const [u,dir] of [[a,-1],[d,1]])
      builder.addTri('plasterClean',f.p(u,1.98,-.29),f.p(u,1.98,.29),f.p(u,2.32,0),
        [0,0],[1,0],[.5,1],[dir*f.a,0,dir*f.c],slate);
  }
  f.box(x+4.79,x+7.47,.14,.81,-.15,-.065,grey);
  f.box(x+4.79,x+7.47,.81,1.92,-.13,-.069,brown);
  for(const j of [4.79,5.69,6.6,7.47])f.box(x+j-.034,x+j+.034,.14,1.98,-.17,-.017,steel);
  for(const h of [.14,.78,1.93])f.box(x+4.79,x+7.47,h,h+.045,-.17,-.012,steel);
  f.box(x+7.92,x+8.19,1.46,1.79,.15,.25,dark);
  f.box(x+7.71,x+7.83,1.53,1.71,.15,.19,pale);
  const [a,z]=f.at(x+8.23/2,0);
  grid?.addOrientedBox?.(a,z,8.23/2,.18,Math.atan2(-f.c,f.a));
}

// The rear lean-to is visibly open. Only the two supports marked by
// vertical stacks in the cloud are solid. No continuous wall across it.
function cover2753(f,base,grid){
  const l=10.43,r=17.62,d=-4.06,e=-.32,y=v=>2.55-.248*v;
  const rust=c('a65252'),deep=c('663b3c');
  slope(f,l,r,d,e,y(d),y(e),rust,'plasterClean');
  for(let u=l+.06;u<r-.04;u+=.21)slope(f,u,u+.024,d,e,y(d)+.016,y(e)+.016,red,'plasterClean');
  f.box(l,r,y(e)-.12,y(e),e-.08,e,deep);
  f.box(l,r,y(d)-.13,y(d),d,d+.1,deep);
  for(const u of [14.32,17.56]){
    f.box(u-.065,u+.065,-1,y(e),-.52,-.39,oak);
    const [x,z]=f.at(u,-.455);
    grid?.addOrientedBox?.(x,z,.065,.065,Math.atan2(-f.c,f.a));
  }
  grid?.addCeiling?.([f.at(l,d),f.at(l,e),f.at(r,e),f.at(r,d)],base+y(e)-.12);
}

export function renderYardFace63(b,i,builder,base,dem,grid){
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
  if(b.kupelna2753){
    // The white rim and sill remain visible above the garden furniture.
    openings.push({l:8.31,r:9.33,b:.86,t:2.29});
    screen2753(b,builder,base,grid);
    cover2753(f,base,grid);
  }
  wall(f,base,b.h,openings,peach);
  for(const {l,r,b:s,t} of openings){
    f.box(l-.15,l,s,t,-.02,.04,pale);f.box(r,r+.15,s,t,-.02,.04,pale);
    f.box(l-.15,r+.15,t,t+.17,-.02,.04,pale);
    if(l>8){
      f.face(l+.03,r-.03,s+.05,t-.05,-.135,undefined,'winGlassModern');
      f.box(l-.18,r+.18,s-.06,s,-.15,.095,pale);
      continue;
    }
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
  if(!b.yard63||!b.kupelna2753||b.i!==2753)return false;
  const f=localFacade47(b,2,builder,base),len=f.L;
  const point=(j,y)=>[b.p[j][0],base+y,b.p[j][1]];
  const a=point(0,4.34),e=point(1,4.34),g=point(2,3.48),h=point(3,3.48);
  // 1776946778.700640 and 1776946814.378433. Truncated gables at
  // both ends. Preserve the skew of the measured street frontage.
  const end=(j,k,d)=>{
    const [x,z]=b.p[j],[u,v]=b.p[k];
    const q=d/((u-x)*f.n[0]+(v-z)*f.n[2]);
    return [x+q*(u-x),base+4.52,z+q*(v-z)];
  };
  const left=f.p(.93,5.10,-2),right=f.p(9.68,5.10,-2);
  const p=end(2,1,-1.28),q=end(2,1,-3.45),r=end(3,0,-1.28),s=end(3,0,-3.45);
  pitch(a,e,left);pitch(a,left,right);
  pitch(right,left,g);pitch(right,g,h);
  for(const [i,l,t,x,y,z] of [[1,g,e,p,q,left],[3,h,a,r,s,right]]){
    pitch(l,x,z);pitch(x,y,z);pitch(y,t,z);
    const n=localFacade47(b,i).n;
    const tri=(a,b,c)=>builder.addTri('plasterClean',a,b,c,[0,0],[1,0],[1,1],n,peach);
    tri(l,x,y);tri(l,y,t);tri(l,t,[t[0],base+3.48,t[2]]);
  }
  localFacade47(b,0,builder,base).face(0,len,3.48,4.34,0,peach);
  slope(f,0,len,0,.43,3.48,3.13,undefined,'roofSlate');
  f.box(0,len,3.01,3.14,.36,.48,slate);
  f.box(.93,9.68,5.05,5.16,-2.07,-1.96,slate);
  return true;
}
