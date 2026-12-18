import {Color} from 'three';
import fronts from '../data/house-openings56.json' with {type:'json'};
import {localFacade47} from './retail47.js';

// Coordinates are in metres from the registered start vertex. Each record
// contains the eave, rectangles, door axis, evidence type, plan, frames and
// previous measured plan (if any). Panoramas are references, never materials.
// Camera height relative to the street = pose[4] - 209.08 - wall.y0.
const byHouse=new Map();
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number);
  if(!byHouse.has(id))byHouse.set(id,[]);
  byHouse.get(id).push([edge,wall]);
}

function matches(b,i,wall){
  if(!wall || !b.p[i] || (b.f?.[i]&1) || Math.abs(b.h-wall[0])>.005)return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  return [x,z,a,c].every((v,j)=>Math.abs(v-wall[4][j])<.002);
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function prepareHouseFronts56(models){
  for(const b of models){
    const walls=byHouse.get(b.i);
    if(!walls || b.c!=='house'||b.zbgis||b.square||b.west)continue;
    for(const [i,wall] of walls){
      if(b.westGates?.[i] || !matches(b,i,wall))continue;
      const previous=b.sectionWindows?.[i];
      if(previous){
        if(!same(previous.slice(0,4),wall[6]))continue;
        // Reuse the earlier registration where only the joinery changes.
        if(same(previous[1],wall[1]) && previous[2]===wall[2])continue;
      }else if(wall[6])continue;
      (b.sectionWindows??={})[i]=wall;
    }
  }
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('eee9dc'),plinth=paint('88705f'),oak=paint('64453b');
const dark=paint('393531'),metal=paint('676261'),red=paint('984e41');

function frame(f,q,w,col){
  const {l,r,b,t}=q;
  f.box(l-w,l,b-.02,t,.001,.056,col);
  f.box(r,r+w,b-.02,t,.001,.056,col);
  f.box(l-w,r+w,t,t+w,.001,.055,col);
  f.box(l-w,r+w,b-w,b,.001,.137,col);
}
function mullions(f,q,n,col,width=.063){
  for(let j=1;j<n;j++){
    const u=q.l+(q.r-q.l)*j/n;
    f.box(u-width/2,u+width/2,q.b+.008,q.t-.008,-.13,.027,col);
  }
}

// Thin colour layers stop at the registered edge of every door and window.
function band(f,l,r,y,t,bays,col,d=.012){
  const cuts=[y,t];
  for(const q of bays)for(const h of [q.b,q.t])if(h>y && h<t)cuts.push(h);
  cuts.sort((a,b)=>a-b);
  const list=[...bays].sort((a,b)=>a.l-b.l);
  for(let j=1;j<cuts.length;j++){
    const s=cuts[j-1],h=cuts[j];
    if(h-s<.001)continue;
    let x=l;
    for(const q of list){
      if(q.b>=h || q.t<=s || q.r<=x || q.l>=r)continue;
      if(q.l>x+.001)f.box(x,q.l,s,h,.001,d,col);
      x=Math.max(x,q.r);
    }
    if(x<r-.001)f.box(x,r,s,h,.001,d,col);
  }
}

function bottova(f,i,bays){
  const {box,L}=f;
  band(f,.01,L-.01,.16,1.05,bays,plinth);
  band(f,.01,L-.01,1.05,5.34,bays,paint('e7a65a'));
  if(i===3){
    // Light door in the chamfered corner, three low treads and projecting hood.
    const {l,r,b:s}=bays[0];
    const u=(l+r)/2;
    box(l-.08,r+.08,s+.06,2.77,.013,.124,pale);
    f.face(l+.11,r-.11,s+.62,2.56,.128,undefined,'winGlassModern');
    box(u+.08,u+.135,s+.60,2.66,.125,.148,pale);
    for(let n=0;n<3;n++)box(.29,1.94,s-.015,s+.14*(3-n),.11+.28*n,.39+.28*n,metal);
    box(.11,2.11,2.86,2.98,.001,.95,dark);
    box(.14,2.08,2.98,3.04,.001,.91,red);
    return;
  }
  for(const q of bays){
    frame(f,q,.102,pale);
    mullions(f,q,2,pale);
    if(q.b>2.9)box(q.l,q.r,q.t-.56,q.t-.47,-.13,.047,pale);
  }
  const u=i===2?4.62:4.19;
  box(u-.052,u+.052,.29,5.35,.014,.128,oak);
}

function kupelna(f,i,bays){
  const {box,L}=f;
  band(f,.01,L-.01,.17,.99,bays,paint('937960'));
  band(f,.01,L-.01,.99,3.12,bays,paint('d9b8b2'));
  if(i===5){
    // The small attic vent is above a windowless gable.
    box(2.42,2.91,4.52,5.04,.001,.056,red);
    box(2.48,2.85,4.57,5,.056,.067,dark);
    return;
  }
  for(const q of bays){
    const {l,r,b:s,t}=q;
    if(q.door){
      box(l+.04,r-.04,s+.03,s+2.19,.028,.102,oak);
      f.face(l+.29,r-.28,s+.59,s+1.94,.104,undefined,'winGlassModern');
      box(l-.11,r+.11,s-.03,s+.14,.01,.43,metal);
      continue;
    }
    frame(f,q,.055,metal);
    for(let j=0;j<=10;j++){
      const u=l+(r-l)*j/10;
      box(u-.013,u+.013,s,t,.054,.084,dark);
    }
    for(const y of [s+.16,t-.15])box(l-.018,r+.018,y,y+.035,.079,.102,dark);
  }
  box(.36,.44,.17,3.10,.002,.123,metal);
}

function smallHomes(f,id,i,bays){
  const {box,L}=f,nova=id===2653;
  const trim=paint('d8d4c9');
  band(f,.01,L-.01,.15,nova?.71:1.26,bays,nova?plinth:paint('aa9783'));
  band(f,.01,L-.01,nova?.71:1.26,nova?3.89:3.29,bays,paint(nova?'ab9689':'afa889'));
  for(const q of bays){
    frame(f,q,.069,pale);
    if(nova){
      mullions(f,q,3,pale);
      box(q.l-.075,q.r+.075,q.t+.052,q.t+.194,.001,.11,trim);
      for(let j=0;j<4;j++)box(q.l,q.r,q.t-.056*(j+1),q.t-.056*j-.004,-.05,.026,trim);
    }else if(i===5){
      const u=q.l+.36*(q.r-q.l);
      box(u-.034,u+.034,q.b,q.t,-.13,.032,pale);
    }
  }
  if(nova)box(L-.33,L-.23,.16,3.87,.013,.141,red);
}

// Three small hipped dormers, triangulated from five separate views of the
// same roof. Parallax places the glass ~2.3 m back from the wall. The hips
// intersect the surveyed roof, without raising the existing ridge.
function dormer(f,u){
  const {box,p,n,builder}=f;
  box(u-.72,u+.72,5.58,6.21,-3.04,-2.14,oak);
  box(u-.31,u+.31,5.65,6.19,-2.14,-2.11,pale);
  f.face(u-.26,u+.26,5.69,6.15,-2.1,undefined,'winGlassModern');
  box(u-.018,u+.018,5.68,6.16,-2.1,-2.08,oak);
  const tile=(a,b,c,d)=>{
    const A=p(...a),B=p(...b),C=p(...c),D=p(...d);
    const [x,y,z]=B.map((v,j)=>v-A[j]),[r,s,t]=C.map((v,j)=>v-A[j]);
    const v=[y*t-z*s,z*r-x*t,x*s-y*r],m=Math.hypot(...v)*Math.sign(v[1]);
    builder.addQuad('roofBrownTile',A,B,C,D,[0,0],[.5,0],[.5,.4],[0,.4],v.map(h=>h/m));
  };
  const a=[u-.91,6.2,-1.89],b=[u+.91,6.2,-1.89];
  const l=[u-.31,6.59,-2.49],r=[u+.31,6.59,-2.49];
  tile(a,b,r,l);
  tile(a,l,[u-.31,6.59,-3.62],[u-.91,6.2,-3.62]);
  tile(r,b,[u+.91,6.2,-3.62],[u+.31,6.59,-3.62]);
  tile(l,r,[u+.31,6.64,-3.62],[u-.31,6.64,-3.62]);
  box(u-.91,u+.91,6.15,6.2,-1.97,-1.89,red);
}

function dukel(f,i,bays,b){
  const {box,L}=f;
  band(f,.01,L-.01,1.18,3.92,bays,paint('e1d4ae'));
  for(const q of bays){
    frame(f,q,.069,oak);
    mullions(f,q,2,pale);
  }
  if(i===0 || !b.roof46 || Math.abs(b.roof46.crest-7.2829)>.01)return;
  box(4.38,4.48,1.07,3.92,.013,.121,red);
  for(const u of [1.97,5.91,10.02])dormer(f,u);
}

function greenHouse(f,i,bays,b){
  const {box,L}=f;
  const leaf=paint('94b676'),lime=paint('c8d294');
  band(f,.015,L-.015,.49,1.12,bays,plinth);
  band(f,.015,L-.015,1.12,7.07,bays,paint('dad9ce'));
  if(i===3)return;
  for(const q of bays){
    frame(f,q,.074,oak);
    if(q.t-q.b>3){
      for(const y of [3.58,4.71,5.28])box(q.l,q.r,y,y+.048,-.13,.03,oak);
    }else{
      mullions(f,q,3,oak);
      if(q.b<3)box(q.l-.18,q.r+.18,3.39,4.65,.012,.026,leaf);
    }
  }
  if(i===1)return;
  for(const x of [6.11,18.16])box(x,x+.78,1.93,6.34,.012,.079,lime);
  if(!b.roof46 || b.roof46.crest<11.4)return;
  box(4.86,6.10,7.97,9.33,.001,.07,oak);
  f.face(4.96,6,8.06,9.24,.073,undefined,'winGlassModern');
  box(4.76,6.20,7.9,8,.014,.16,pale);
}

export function renderHouseDetails56(b,i,builder,base,groundAt,bays,access){
  if(!byHouse.has(b.i) || b.c!=='house')return;
  const wall=fronts[b.i+'_'+i],applied=b.sectionWindows?.[i];
  if(!applied || !matches(b,i,wall) || !same(applied[1],wall[1]) || applied[2]!==wall[2] ||
     bays.length!==wall[1].length || (wall[2]!=null)!==Boolean(access) ||
     bays.some((q,j)=>[q.l,q.b,q.r,q.t].some((v,k)=>Math.abs(v-wall[1][j][k])>.02)))return;
  const f=localFacade47(b,i,builder,base);
  if(access){
    const u=wall[2],s=groundAt(u);
    bays=[...bays,{l:u-.52,r:u+.52,b:s,t:s+2.17,door:true}];
  }
  switch(b.i){
    case 2141:return bottova(f,i,bays);
    case 2160:return kupelna(f,i,bays);
    case 2653:case 2757:return smallHomes(f,b.i,i,bays);
    case 2770:return dukel(f,i,bays,b);
    case 2806:return greenHouse(f,i,bays,b);
  }
}
