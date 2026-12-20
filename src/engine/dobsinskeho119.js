import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import surveyed from '../data/house-openings.json' with {type:'json'};

// Paired buildings 2519 and 2520 near P. Dobšinského. The SRF1 wall
// heads meet at −0.72 m in run 39. The GKÚ/NLC orthophoto shows a
// continuous pale rectangle. A flat cap is inferred, its depth estimated.
const plans={
  3086:[4.9,[[-306.6,618.1],[-316.5,618],[-316.6,624.5],[-306.7,624.5]]],
  3127:[4.8,[[-316.5,618],[-322.6,618],[-322.6,624.4],[-316.6,624.5]]],
};
const colour=hex=>new Color('#'+hex).toArray();
const wall=colour('c5c3c4'),jamb=colour('827d82'),stone=colour('94918d'),
  steel=colour('6f696d'),shadow=colour('413f49'),trim=colour('bebcc0');
function matches(b){
  const plan=plans[b.i];
  return plan&&b.c==='house'&&!b.west&&!b.zbgis&&!b.square&&!b.airborneRoof&&
    !b.ho?.length&&!b.ringHeights&&b.h===plan[0]&&b.p.length===4&&
    b.p.every(([x,z],i)=>Math.hypot(x-plan[1][i][0],z-plan[1][i][1])<.00001);
}
export function prepareDobsinskeho119(models){
  for(const b of models){
    if((b.i!==3086&&b.i!==3127)||!matches(b)||b.sectionEave||b.roof46||
       b.rf?.m!=='hip'||b.surveyRidge!=null)continue;
    b.rf={m:'flat',e:b.p};
    b.r='roofFlatWhite';
    b.rise=.08;
    b.surveyRidge=b.h+b.rise;
    b.sectionEave=b.h;
    b.roof46={h:b.h,crest:b.surveyRidge,edges:4,
      v:b.p.map(([x,z])=>[x,z,b.surveyRidge]),t:[[0,1,2],[0,2,3]]};
  }
}

// The two dark leaves are set 48 cm behind the wall, their inner
// divider 16 cm forward. Avoid applying the four residential windows.
function gates(f,h){
  const {face,side,slab,box,L}=f;
  const l=.47,r=9.68,t=2.34;
  face(0,l,-3,t,0,wall);
  face(r,L,-3,t,0,wall);
  face(0,L,t,h,0,wall);
  side(l,-3,t,-.48,0,1,jamb);
  side(r,-3,t,-.48,0,-1,jamb);
  slab(l,r,t,-.48,0,[0,-1,0],jamb);
  face(l,r,-3,t,-.48,steel);
  box(4.99,5.23,-.16,t,-.48,-.32,shadow);
  for(const x of [l,r-.068])box(x,x+.068,-.16,t,-.48,-.358,shadow);
  // Shallow joints on the return and above the gates.
  for(const y of [3.07,3.98])face(0,L,y,y+.018,.004,stone);
  for(const x of [.79,4.21,7.63])face(x,x+.021,t,h,.005,stone);
}

function rear(f,h){
  const cells=surveyed['3086_2'][1].map(([l,b,r,t])=>({l,b,r,t}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,f.p(0,0,0)[1],-3,h,cells,wall);
  for(const {l,b,r,t} of cells){
    f.side(l,b,t,-.16,0,1,jamb);
    f.side(r,b,t,-.16,0,-1,jamb);
    f.slab(l,r,b,-.16,.038,[0,1,0],trim);
    f.slab(l,r,t,-.16,0,[0,-1,0],jamb);
    f.face(l,r,b,t,-.174,trim);
    f.face(l+.039,r-.039,b+.043,t-.044,-.16,undefined,'winGlassModern');
    f.box(l+.62,l+.673,b,t,-.16,-.102,trim);
  }
  f.face(0,f.L,-3,.29,.007,stone);
}

// Atlas 22, 3127_0 and 3127_1. Two dark closures, pale notices
// without legible text, a projecting cabinet and a narrow ladder.
// Only its upper part is visible through the planting.
function annex(f,i,h){
  const {face,box,L}=f;
  face(0,L,-3,h,0,wall);
  face(0,L,-3,.17,.005,jamb);
  if(i===0){
    box(1.19,1.98,.09,2.31,.002,.025,steel);
    box(3.24,5.12,.08,3.02,0,.16,jamb);
    box(3.56,4.14,.11,2.96,.16,.18,steel);
    for(const [x,d] of [[2.06,.032],[4.19,.187]]){
      face(x,x+.21,1.42,1.67,d,trim);
      box(x-.19,x-.146,1.12,1.36,d-.016,d+.025,shadow);
    }
    for(const x of [2.57,3.41])box(x,x+.027,1.94,h,0,.035,shadow);
  }else{
    for(const x of [.84,1.49])box(x,x+.036,1.71,h,.028,.14,steel);
    for(let y=1.86;y<h;y+=.31)box(.85,1.51,y,y+.027,.09,.133,steel);
    for(const y of [1.73,3.04,4.63])for(const x of [.84,1.49])box(x,x+.038,y,y+.04,0,.095,steel);
  }
}

export function dobsinskeho119(b,i,builder,base,walls){
  if(!matches(b)||!walls||b.rf?.m!=='flat'||b.sectionEave!==b.h||b.sectionWindows?.[i]||
      b.roof46?.crest!==b.h+.08||(b.f?.[i]&1)||
      !(b.i===3086 ? i===0||i===2 : i===0||i===1))return false;
  const f=localFacade47(b,i,builder,base);
  walls[i]={tint:wall,street:true,exposed:false};
  if(b.i===3127)annex(f,i,b.h);
  else if(i===0)gates(f,b.h);
  else rear(f,b.h);
  return true;
}
