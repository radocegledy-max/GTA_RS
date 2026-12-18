import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Súpisné číslo 1943. Independent pavement -> parapet pairs in the
// mobile survey: 41: 1.92..6.56, 42: 2.08..6.72, 48: 2.40..7.04 m.
// The high trace in 24 sits 3.2 m inside the back wall. It has no
// matching foot, so do not project its ordinate over this entire shop.
const p=[[-403,444.6],[-405.8,449.9],[-397.6,454.7],[-398.4,456],[-395.5,457.7],
  [-394.7,456.4],[-387.5,460.6],[-389,463.2],[-386.4,464.6],[-388.2,467.8],
  [-376.9,474.3],[-370.1,462.6],[-378,458.1],[-380.8,456.4],[-376.1,448.2],[-397.6,435.5]];
const eave=4.22,top=4.64;
const fits=b=>b?.i===2357&&b.c==='commercial'&&!b.zbgis&&!b.square&&!b.west&&!b.airborneRoof&&
  !b.ho?.length&&!b.sectionEave&&!b.ringHeights&&b.rf?.m==='flat'&&b.p?.length===p.length&&
  p.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z&&(!i||!(b.f?.[i]&1)));
export function preparePremises67(b){
  if(!fits(b)||b.h!==5.38||b.surveyRidge||b.estimate?.source!=='bu_group')return;
  Object.assign(b,{h:eave,surveyRidge:top,rise:.42,estimate:{source:'scan',h:eave},calibrated:false,premises67:true});
}
const active=b=>b.premises67&&b.h===eave&&b.surveyRidge===top&&fits(b);
const color=h=>new Color('#'+h).toArray();
const coat=color('ddd5cf'),baseTint=color('8d827a'),cope=color('8e99a7');
const timber=color('503336'),steel=color('696b6b'),concrete=color('b9b4af');
// At 2.7..4 m on pass 42 the entrance facing edge 3 lies on line
// 2->5. Across 7 there is a low railing. Both walls return to the
// intersection of 5 and 8 above the landings. Keep all source indices
// (including 9, the atlas reference) and the collision ring on grade.
const corner=[-384.97764706,462.07137255];
const deck=[p[0],p[1],p[2],p[5],p[6],corner,...p.slice(9)];
const axes={1:1,3:2,5:3,7:4,8:5,9:6,10:7};
const indices=earcut(deck.flat());
export function renderPremisesDeck67(b,builder,base,pitch){
  if(!active(b))return false;
  const point=([x,z])=>[x,base+eave+.08,z];
  for(let i=0;i<indices.length;i+=3)pitch(...indices.slice(i,i+3).map(j=>point(deck[j])));
  for(let j=0;j<deck.length;j++){
    const f=localFacade47({p:deck},j,builder,base);
    f.box(0,f.L,eave,top-.09,-.16,0,coat);
    f.box(0,f.L,top-.09,top,-.185,.035,cope);
  }
  return true;
}
function inset(f,{l,r,b,t,count,entry}){
  const d=entry?-.105:-.19;
  f.side(l,b,t,d,0,1,steel);f.side(r,b,t,d,0,-1,steel);
  f.slab(l,r,t,d,0,[0,-1,0],steel);f.slab(l,r,b,d,0,[0,1,0],steel);
  f.face(l,r,b,t,d,timber);
  for(let n=0;n<count;n++){
    const x=l+(r-l)*n/count,y=l+(r-l)*(n+1)/count;
    if(entry){
      f.face(x+.05,y-.05,b+.07,t-.07,d+.012,timber);
      const u=n===0?y-.11:x+.11;
      f.box(u-.019,u+.019,b+.84,b+1.15,d+.012,d+.1,steel);
    }else f.face(x+.045,y-.045,b+.052,t-.06,d+.015,undefined,'winGlassModern');
  }
  if(!entry)f.box(l,r,b-.037,b,-.04,.07,steel);
}
export function renderPremisesWall67(b,i,builder,base){
  if(!active(b)||!p[i])return false;
  if(i===2||i===4||i===6)return true; // handled with the two landings
  const j=axes[i]??(i===0?0:i-3);
  const f=localFacade47({p:deck},j,builder,base),{L,box,face}=f;
  const bays=[];
  // The head and pane pitch are taken from the high dark stripe.
  // Some posts fall between scan columns, so its counts are estimates.
  function light(l,r,count){bays.push({l,r,b:2.39,t:3.26,count});}
  function door(l,r,count){bays.push({l,r,b:.375,t:2.34,count,entry:true});}
  if(i===1)light(.58,L-.04,10);
  if(i===3){light(.04,L-.04,4);door(.94,2.65,2);}
  if(i===5)light(.04,L-.04,10);
  if(i===7){light(.04,L-.48,3);door(L-1.48,L-.47,1);}
  if(i===8){
    door(1.48,2.59,1);
    bays.push({l:3.42,r:4.48,b:.31,t:.92,count:2});
  }
  if(i===9)light(.81,L-.84,13);
  if(i===10)light(1.13,7.53,7);
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,eave,bays,coat);
  for(const a of bays)inset(f,a);
  // Keep the plinth below the raised thresholds and basement light.
  face(0,L,-1.62,.26,.009,baseTint);
  if(i===3){
    box(0,L,-.34,.375,0,1.22,concrete);
    box(0,L,-.34,.235,1.22,1.52,concrete);
  }
  if(i===7){
    box(0,L,-.34,.375,0,2.91,concrete);
    // Returns from the screen stop 1.1 m above the platform.
    box(.27,L,.405,1.42,2.81,2.91,steel);
    box(.27,L,1.42,1.47,2.79,2.93,cope);
    box(.27,.37,.375,1.42,1.51,2.81,steel);
  }
  // The three flush poster fields on 9 are in Ad Studio. Only the
  // clerestory here is recessed; the former central door had wall depth.
  return true;
}
