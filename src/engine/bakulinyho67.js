import {Color} from 'three';
import model from '../data/bakulinyho67.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {upperStrip} from './houseFronts58.js';

// Bakulínyho 780/4. The projected 3023_1 and 3023_2 photos stop below
// the two cross gables. The complete coloured returns in pass 44 show
// both attic pairs, the raised belt courses and the separate stack.
// See scripts/bakulinyho67_runs.py. The far roof valley, joinery profile,
// stack termination and plaster colours remain estimates.
const colour=x=>new Color('#'+x).toArray();
const salmon=colour('c58576'),cream=colour('e6c6b6'),ivory=colour('e6e3de');
const stone=colour('938680'),iron=colour('615b5d');
const edges={
  1:[[1.88,2.42,3.82,4.31],[8.57,2.42,10.51,4.31]],
  2:[[.5,2.45,2.28,4.3]],
  4:[[1.58,2.36,3.4,4.33]]
};

function glazing(f,{l,r,b,t},upper){
  const d=upper?-.161:-.13;
  f.side(l,b,t,d,0,1,cream);
  f.side(r,b,t,d,0,-1,cream);
  f.slab(l,r,b,d,0,[0,1,0],cream);
  f.slab(l,r,t,d,0,[0,-1,0],cream);
  f.face(l,r,b,t,d,ivory);
  const mid=(l+r)/2;
  const cols=upper?[[l+.061,r-.061]]:[[l+.082,mid-.046],[mid+.046,r-.082]];
  const rows=upper?[[b+.064,t-.064]]:[[b+.082,t-.51],[t-.426,t-.082]];
  for(const [x,a] of cols)for(const [y,c] of rows)
    f.face(x,a,y,c,d+.013,undefined,'winGlassModern');
  if(!upper){
    f.box(mid-.036,mid+.036,b,t,d+.002,d+.058,ivory);
    f.box(l,r,t-.505,t-.435,d+.002,d+.054,ivory);
  }
  f.box(l-.074,r+.074,b-.067,b,0,.135,cream);
  f.box(l-.074,r+.074,t,t+.073,0,.054,cream);
}

function stack(f){
  // A 1.0 x .65 m shoulder with a narrower outlet, seen on the side
  // of the ridge. Keep both out of the surveyed roof triangle mesh.
  const {box}=f;
  box(6.45,7.36,8.05,9.82,-5.95,-5.36,stone);
  box(6.39,7.42,9.82,9.93,-6.00,-5.31,iron);
  box(6.91,7.13,9.93,10.41,-5.77,-5.56,iron);
}

export function bakulinyho67(b,i,builder,base,walls){
  if(b.i!==3023 || !edges[i] || !walls || b.c!=='house'||b.zbgis||b.west||b.ho?.length||
    b.p.length!==12 || b.h!==model.h || b.sectionEave!==model.h||b.surveyRidge!==model.crest||
    b.p.some(([x,z],k)=>Math.hypot(x-model.v[k][0],z-model.v[k][1])>.001)||
    (b.f?.[i]&1) || b.sectionWindows?.[i]?.[2]!==null ||
    JSON.stringify(b.sectionWindows[i][1])!==JSON.stringify(edges[i]))return false;
  const f=localFacade47(b,i,builder,base),{face,box,L}=f;
  f.base=base;
  const lower=edges[i].map(([l,b,r,t])=>({l,b,r,t}));
  const centre=i===1 ? 2.92 : 2.54;
  const s=i===1 ? 5.57 : 5.68,t=i===1 ? 6.42 : 6.49;
  const upper=i===2?[]:[{l:centre-.83,r:centre-.145,b:s,t},{l:centre+.145,r:centre+.83,b:s,t}];
  const tint=salmon;
  walls[i]={street:true,exposed:true,tint,cutStrip:(...args)=>upperStrip(f,upper,tint,...args)};
  const band=(cuts,y,top)=>{
    let x=0;
    for(const q of cuts){
      if(q.l>x)face(x,q.l,y,top,0,tint);
      if(q.b>y)face(q.l,q.r,y,q.b,0,tint);
      if(q.t<top)face(q.l,q.r,q.t,top,0,tint);
      x=q.r;
    }
    if(x<L)face(x,L,y,top,0,tint);
  };
  face(0,L,-3,1.52,0,stone);
  band(lower,1.52,5.08);
  band(upper,5.08,b.h);
  for(const q of lower)glazing(f,q,false);
  for(const q of upper)glazing(f,q,true);
  box(.003,L-.003,1.485,1.56,0,.061,stone);
  box(.003,L-.003,4.41,4.57,0,.041,cream);
  box(.003,L-.003,5.08,5.39,0,.056,cream);
  for(const q of lower){
    for(const [l,r] of [[q.l-.24,q.l],[q.r,Math.min(L-.002,q.r+.24)]])
      box(l,r,1.56,5.08,0,.03,cream);
    for(const u of [q.l+.11,q.r-.11])box(u-.045,u+.045,1.56,q.b-.067,0,.027,cream);
  }
  for(const q of upper){
    for(const x of [q.l-.105,q.r])box(x,x+.105,5.39,q.t+.073,0,.035,cream);
  }
  if(i===1){
    for(const u of [.25,5.26])box(u-.16,u+.16,1.55,5.51,0,.036,cream);
    box(.27,.384,.26,5.46,.036,.16,iron);
    stack(f);
  }
  if(i===4)for(const u of [.22,L-.22])box(u-.129,u+.129,1.55,5.51,0,.036,cream);
  return true;
}
