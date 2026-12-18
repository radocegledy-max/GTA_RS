import {Color} from 'three';
import sections from '../data/house-sections54.json' with {type:'json'};
import fronts from '../data/house-openings54.json' with {type:'json'};
import {localFacade47} from './retail47.js';

// SRF1 roof sections in street coordinates. Samples above the strongest
// plane often come from trees, especially near 1061 and 1828. The hidden
// rear pitch at 1061 is an estimate based on the visible front slope.
// Keep both residuals and inlier counts. This is not an audit verdict.
function applySection(b,s){
  if(!s || b.sectionEave || b.roof46 || b.roofMesh44 || b.roofMesh45 ||
     b.airborneRoof || b.ringHeights || b.ho?.length || b.p.length!==s.edges ||
     Math.abs(b.h-s.previous[0])>.01 ||
     !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))return;
  if(b.h!==s.h){
    b.h=s.h;
    b.estimate={source:'scan',h:s.h};
    b.calibrated=false;
  }
  b.sectionEave=b.h;
  b.rf={m:'hip',e:b.p};
  b.surveyRidge=s.crest;
  b.rise=s.crest-b.h;
  b.roof46=s;
}

// Height, openings in wall metres (l,b,r,t), entrance centre, evidence,
// oriented endpoints, gate leaves, detail-only on a pre-existing layout.
const byHouse=new Map();
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number);
  if(!byHouse.has(id))byHouse.set(id,[]);
  byHouse.get(id).push([edge,wall]);
}

function matches(b,i,wall) {
  if(!wall || !b.p[i] || (b.f?.[i]&1) || Math.abs(b.h-wall[0])>.01)return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  return [x,z,a,c].every((v,j)=>Math.abs(v-wall[4][j])<.002);
}

export function prepareHouseFronts54(models){
  for(const b of models){
    if(b.c!=='house'||b.zbgis||b.square||b.west)continue;
    applySection(b,sections[b.i]);
    const walls=byHouse.get(b.i);
    if(!walls)continue;
    for(const [i,wall] of walls){
      if(wall[6] || b.sectionWindows?.[i] || b.westGates?.[i] || !matches(b,i,wall))continue;
      (b.sectionWindows??={})[i]=wall;
      if(wall[5].length)(b.westGates??={})[i]=wall[5];
    }
  }
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('e7e4dc'),stone=paint('b8aa98'),shadow=paint('5c4d48');
const oak=paint('774c39'),ochre=paint('dfb579'),steel=paint('737374');

function frame(f,q,w,col){
  const {l,r,b,t}=q;
  f.box(l-w,l,b-.02,t,.001,.052,col);
  f.box(r,r+w,b-.02,t,.001,.052,col);
  f.box(l-w,r+w,t,t+w,.001,.051,col);
  f.box(l-w,r+w,b-w,b,.001,.142,col);
}

function gable(f){
  // houseUpper49 cuts a single through-opening and fits recessed glass.
  // Leave the entire aperture clear when adding the contrasting stucco.
  const {box}=f;
  for(const [x0,x1,y0,y1] of [
    [3.84,4.29,2.93,5.47],[6.29,6.83,2.93,5.47],
    [4.29,6.29,2.93,3.56],[4.29,6.29,5.14,5.47]
  ])box(x0,x1,y0,y1,.001,.072,pale);
  box(3.76,6.91,2.85,2.94,.001,.20,stone);
  for(const [l,r] of [[4.29,4.37],[6.21,6.29],[5.25,5.33]])box(l,r,3.65,5.06,-.155,.10,oak);
  box(4.29,6.29,3.56,3.65,.025,.10,oak);
  box(4.29,6.29,5.06,5.14,.025,.10,oak);
  box(4.24,6.34,3.52,3.58,.072,.18,oak);
}

export function renderHouseDetails54(b,i,builder,base,bays){
  if(!byHouse.has(b.i))return;
  const wall=fronts[b.i+'_'+i],applied=b.sectionWindows?.[i];
  if(!applied || !matches(b,i,wall) || wall[5].length || applied[3]!==wall[3] ||
     bays.length!==wall[1].length || applied[2]!==wall[2] ||
     bays.some((q,j)=>[q.l,q.b,q.r,q.t].some((v,k)=>Math.abs(v-wall[1][j][k])>.02)))return;
  const id=b.i,f=localFacade47(b,i,builder,base),{box,L}=f;
  if(id===1698 && i===6){
    if(b.roof46?.crest>7)return gable(f);
    return;
  }
  if(id===3086){
    // Visible return of projecting ochre panels beside the light door.
    box(2.36,2.48,.13,2.47,.001,.12,stone);
    box(2.36,3.62,2.38,2.5,.001,.13,pale);
    box(2.52,3.4,.15,2.16,.083,.101,pale);
    box(3.64,L-.02,.35,3.79,.001,.126,ochre);
    for(const x of [4.85,5.08])box(x,x+.03,.36,3.78,.126,.14,stone);
    for(const y of [.57,1.44,2.84,3.24])box(3.65,L-.03,y,y+.03,.126,.143,stone);
    return;
  }
  if(id===1684){
    box(4.89,5.47,.46,1.14,.001,.054,shadow);
    box(4.8,5.56,1.13,1.23,.001,.14,stone);
  }
  if(id===1484){
    box(1.34,L-.02,.28,.74,.001,.051,shadow);
    box(1.39,1.51,.21,4.52,.001,.12,steel);
  }
  if(id===4831)box(13.91,14.01,.17,6.5,.001,.19,steel);
  if(id===1949)box(.01,L-.01,2.77,2.91,.001,.20,shadow);
  if(id===1949 && i===0)box(4.36,4.72,1.89,2.18,.002,.048,shadow);
  if(id===1758)box(.02,L-.02,3.52,3.61,.001,.118,stone);
  if(id===1156 && i===4)box(.02,L-.02,2.74,2.92,.001,.17,shadow);
  if(id===4936 || id===2757){
    const y=id===4936?2.77:2.68;
    box(.02,L-.02,y,y+.14,.001,.21,shadow);
  }
  for(const q of bays){
    const {l,r,b:s,t}=q;
    if(id===1484)frame(f,q,.174,ochre);
    if(id===4936 || id===3046)frame(f,q,.075,shadow);
    if(id===1684 || id===1061)frame(f,q,.069,stone);
    if(id===4831 && s<3){
      for(const x of [l-.17,r+.17])box(x-.02,x+.02,s-.35,s+.84,.001,.185,steel);
      for(const y of [s-.3,s+.09,s+.46])box(l-.18,r+.18,y,y+.031,.176,.208,steel);
    }
    const parts=id===4831 || id===1143 ? 3 : r-l>.92 ? 2 : 1;
    for(let j=1;j<parts;j++){
      const x=l+(r-l)*j/parts;
      box(x-.036,x+.036,s+.02,t-.02,-.13,.034,id===4936 || id===1698 ? oak : pale);
    }
  }
}
