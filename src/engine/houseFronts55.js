import {Color} from 'three';
import sections from '../data/house-sections55.json' with {type:'json'};
import fronts from '../data/house-openings55.json' with {type:'json'};
import {upperStrip} from './houseFronts58.js';
import {localFacade47} from './retail47.js';

// SRF1 roof sections. In 1570, 2042, 2806, 2990 and 4048 the returns
// resolve into separately sloping wings. Intersect their planes before
// clipping to the registered footprint. In partial scans the back pitch
// or termination is estimated. Retain the lower wall and its measured
// openings. Do not change the eave to chase sparse high tree returns.
// The section renderer precedes the older v44/45 silhouette fits.
function applySection(b,s){
  if(!s || (b.roof46!==s && (b.sectionEave || b.roof46)) || b.airborneRoof || b.ringHeights ||
     b.ho?.length || b.p.length!==s.edges || Math.abs(b.h-s.h)>.001 ||
     !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))return;
  b.sectionEave=b.h;
  b.rf={m:'hip',e:b.p};
  b.surveyRidge=s.crest;
  b.rise=s.crest-b.h;
  b.roof46=s;
}

// Height, openings in wall metres (l,b,r,t), entrance axis, evidence,
// registered endpoints and gates. 1863_1 has an atlas photo. Later views use independently calibrated panoramas.
// In particular, 4747 and 4749 use vertical SRF1 sections above the
// atlas crop, which only shows the lower storeys.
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

export function prepareHouseFronts55(models){
  for(const b of models){
    if(b.c!=='house'||b.zbgis||b.square||b.west)continue;
    applySection(b,sections[b.i]);
    // Nová 29, frame 1776946093.726974 resolves the roof tile profile.
    // roofTint uses originalRoof to conserve the measured albedo.
    if(b.i===2042&&b.roof46===sections[2042]&&b.r==='roofSlate'&&b.originalRoof==='roofSlate')
      b.r='roofTerra';
    const walls=byHouse.get(b.i);
    if(!walls)continue;
    for(const [i,wall] of walls){
      if(b.westGates?.[i] || !matches(b,i,wall))continue;
      // Supersede only the two exact older survey layouts, never a manual edit.
      const current=b.sectionWindows?.[i];
      if(current && (!wall[6] || current[2]!=null || current[0]!==wall[0] ||
        JSON.stringify(current[1])!==JSON.stringify(wall[6])))continue;
      (b.sectionWindows??={})[i]=wall;
      if(wall[5].length)(b.westGates??={})[i]=wall[5];
    }
  }
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('ede8e0'),stone=paint('bea998'),shadow=paint('5a4844');
const oak=paint('835446'),grey=paint('aaa6a7'),steel=paint('716c68');
const clay=paint('ac6047'),rose=paint('cc6489');

function frame(f,q,w,col){
  const {l,r,b,t}=q;
  f.box(l-w,l,b-.02,t,.001,.052,col);
  f.box(r,r+w,b-.02,t,.001,.052,col);
  f.box(l-w,r+w,t,t+w,.001,.051,col);
  f.box(l-w,r+w,b-w,b,.001,.142,col);
}

function portal(f,id,u,y){
  const {box,face}=f;
  if(id===4749){
    // Projecting hood under the central attic window.
    box(u-1.10,u+1.10,5.19,5.31,.001,.98,stone);
    box(u-1.18,u+1.18,5.31,5.4,.001,1.04,pale);
    box(u-1.04,u+1.04,5.13,5.19,.001,.93,shadow);
  }else if(id===4048){
    box(u-.81,u+.81,y+2.18,4.96,.002,.083,shadow);
    face(u-.69,u+.69,y+2.29,4.82,.087,undefined,'winGlassModern');
    box(u-.045,u+.045,y+2.18,4.96,.084,.114,oak);
    box(u-.79,u+.79,4.02,4.12,.084,.114,oak);
    for(const x of [u-.82,u+.82])box(x-.08,x+.08,y+.12,5.04,.001,.126,stone);
  }
}

export function renderHouseDetails55(b,i,builder,base,groundAt,bays,access){
  if(!byHouse.has(b.i))return;
  const wall=fronts[b.i+'_'+i],applied=b.sectionWindows?.[i];
  if(!applied || !matches(b,i,wall) || wall[5].length || applied[3]!==wall[3] ||
     bays.length!==wall[1].length || applied[2]!==wall[2] ||
     bays.some((q,j)=>[q.l,q.b,q.r,q.t].some((v,k)=>Math.abs(v-wall[1][j][k])>.02)))return;
  const id=b.i,f=localFacade47(b,i,builder,base),{box,L}=f;
  if(wall[3]==='pano+SRF1'){
    if(id===2042)return nova(f,bays,false);
    if(id===2634)return skolska(f,bays);
  }
  if(access && wall[2]!=null)portal(f,id,wall[2],groundAt(wall[2]));
  if(id===1570){
    // The high pink wing meets the unpainted lower wing near metre 9.
    box(.02,9.12,.68,2.25,.002,.015,rose);
    box(.02,9.12,2.98,3.49,.002,.015,rose);
    for(const [l,r] of [[.02,5.3],[5.94,6.77],[8.01,9.12]])box(l,r,2.25,2.98,.002,.015,rose);
    box(9.12,L-.02,.68,3.49,.002,.015,grey);
  }
  if(id===4747){
    const x=i===5?L-.24:.27;
    box(x-.056,x+.056,.2,11.76,.001,.127,oak);
    for(const y of [3.34,7.53,10.96]){
      box(.015,L-.015,y,y+.12,.001,.114,pale);
      box(.015,L-.015,y+.12,y+.18,.001,.14,stone);
    }
  }
  if(id===2825)return trhove(f,bays,i);
  if(id===30){
    box(1.33,L-.03,4.26,4.41,.001,.126,stone);
    box(1.33,L-.03,4.53,4.71,.001,.168,pale);
  }
  if(id===1863){
    box(.02,L-.02,3.04,3.17,.001,.29,shadow);
    box(.015,L-.015,3.17,3.28,.001,.31,steel);
    if(i===1){
      box(.71,.78,.28,2.94,.001,.082,steel);
      box(.76,3.45,1.34,1.39,.003,.052,grey);
    }
  }
  if(id===4048)box(.015,L-.015,6.36,6.52,.001,.176,pale);
  if(id===2042 || id===5016 || id===4979 || id===4995)
    box(.014,L-.014,b.h-.18,b.h-.045,.001,.154,id===4979?shadow:clay);
  for(const q of bays){
    const {l,r,b:s,t}=q;
    if(id===4995 || id===4747 || id===30 || id===4749)frame(f,q,.104,pale);
    if(id===1034 || id===1863 || id===2042)frame(f,q,.065,stone);
    if(id===4995 || id===4747)box(l+.025,r-.025,t-.38,t-.318,-.112,.024,pale);
    const parts=r-l>2.25?4:r-l>1.91?3:r-l>.9?2:1;
    for(let j=1;j<parts;j++){
      const x=l+(r-l)*j/parts;
      box(x-.036,x+.036,s+.02,t-.02,-.13,.034,id===1156 || id===1684 ? oak : pale);
    }
  }
}

// Independently rectified panorama pairs, with registered SRF1 returns to
// check the heads, sills and individual axes. For these five walls the
// camera ordinate is row[4] - 209.08 - (b.yg + .14), not a fixed 1.90 m.
// 2042_0 1776946098.623927 / 1776946276.912943 (2.51 / 2.50 m)
// 2042_1 1776946090.029277 (2.45 m), hedge covers part of the return.
// 2990_2 1776946884.834581 / 1776946896.527303 (2.84 / 2.88 m)
// 2634_7 1776946594.215461 (2.74 m)
// 2825_1 1778490454.680926 (1.72 m)
// Plaster bands are split at the actual reveals. No baked cars or signs.
function band(f,l,r,y,t,bays,col,d=.012){
  if(t-y<.001 || r-l<.001)return;
  const cuts=[y,t];
  for(const q of bays)for(const h of [q.b,q.t])if(h>y && h<t)cuts.push(h);
  cuts.sort((a,b)=>a-b);
  for(let j=1;j<cuts.length;j++){
    const s=cuts[j-1],h=cuts[j];
    if(h-s<.001)continue;
    let x=l;
    for(const q of [...bays].sort((a,b)=>a.l-b.l)){
      if(q.b>=h || q.t<=s || q.r<=x || q.l>=r)continue;
      if(q.l>x+.001)f.box(x,q.l,s,h,.001,d,col);
      x=Math.max(x,q.r);
    }
    if(x<r-.001)f.box(x,r,s,h,.001,d,col);
  }
}

function nova(f,bays,front){
  const {box,L}=f;
  band(f,.01,L-.01,1.42,2.32,bays,paint('bda48d'));
  band(f,.01,L-.01,2.32,3.85,bays,paint('d19683'));
  box(.01,L-.01,3.85,3.91,.001,.038,stone);
  for(const q of bays){
    frame(f,q,.066,pale);
    box(q.l-.062,q.r+.062,q.t+.058,q.t+.146,.002,.121,pale);
    if(!front){
      const x=(q.l+q.r)/2;
      box(x-.04,x+.04,q.b+.014,q.t-.014,-.13,.027,pale);
    }
  }
  if(front){
    box(.01,L-.01,.39,1.42,.001,.022,paint('978671'));
    for(const y of [.65,.91,1.17])box(.01,L-.01,y,y+.013,.022,.03,shadow);
    for(let n=0;n<4;n++){
      for(let x=n%2?.34:.69;x<L-.02;x+=.70)
        box(x,x+.012,.39+n*.26,.64+n*.26,.022,.03,shadow);
    }
    box(L-.33,L-.22,.21,4.42,.001,.137,steel);
    box(.01,L-.01,4.34,4.45,.002,.224,shadow);
  }
}

// Trhové námestie 788/4. The right edge of frame 1778490454.680926
// looks across the bevel. It is not a third window on the long wall.
// Runs 16, 26, 44 all show the two triples after matching pavement levels.
// See scripts/trhove_corner67_runs.py. Individual frame sections and
// plaster tones are estimates. Keep the existing survey roof vertices.
const peach=paint('edc2a8'),salmon=paint('ce937b');
function trhove(f,bays,i){
  const {box,L}=f;
  band(f,.005,L-.005,.04,1.08,bays,salmon);
  band(f,.005,L-.005,1.08,5.88,bays,peach);
  box(.005,L-.005,1.06,1.14,.012,.09,pale);
  box(.005,L-.005,4.65,4.86,.012,.052,salmon);
  const fields=i===1 ? [[1.12,9.84],[13.17,L-.005]] : [[.005,2.27],[4.32,L-.005]];
  for(const [l,r] of fields)band(f,l,r,1.98,3.95,bays,salmon,.026);
  for(const q of bays){
    frame(f,q,.102,pale);
    const x=(q.l+q.r)/2;
    box(x-.043,x+.043,q.b+.024,q.t-.014,-.13,.046,pale);
  }
  const gutter=i===1 ? 11.39 : 3.78;
  box(gutter,gutter+.11,.11,5.88,.001,.138,clay);
}

export function marketCorner67(b,i,builder,base,walls){
  if(b.i!==2825 || !walls || b.c!=='house'||b.zbgis||b.west||b.ho?.length||
    (i!==2 && i!==3)||b.p.length!==14||b.h!==5.9||b.sectionEave!==5.9||
    b.surveyRidge!==11.03||b.sectionWindows?.[2]||b.sectionWindows?.[3]||
    (b.f?.[2]&1)||(b.f?.[3]&1)||!matches(b,1,fronts['2825_1'])||
    !matches(b,4,fronts['2825_4'])||Math.hypot(b.p[3][0]-96.5,b.p[3][1]-217.7)>.001)return false;
  const f=localFacade47(b,i,builder,base),{face,box,L}=f;
  f.base=base;
  const l=i===2 ? .114 : 0,r=i===2 ? L : L-.114;
  const upper={l,r,b:6.14,t:8.06};
  walls[i]={exposed:true,street:false,tint:peach,
    cutStrip:(...args)=>upperStrip(f,[upper],peach,...args)};
  face(0,L,-3,1.08,0,salmon);
  face(0,L,1.08,1.98,0,peach);
  face(0,L,1.98,2.12,0,salmon);
  if(l>0)face(0,l,2.12,3.76,0,salmon);
  if(r<L)face(r,L,2.12,3.76,0,salmon);
  face(0,L,3.76,3.95,0,salmon);
  face(0,L,3.95,b.h,0,peach);
  box(.004,L-.004,1.06,1.14,0,.09,pale);
  box(.004,L-.004,4.65,4.86,0,.052,salmon);
  // One common frame per level behind the two shallow angled returns.
  // Both sections of the sill and soffit meet at the same seam.
  const g=localFacade47({p:[b.p[2],b.p[4]]},0,builder,base);
  const along=u=>{
    const [x,z]=f.at(u,0);
    return (x-g.x)*g.a+(z-g.z)*g.c;
  };
  if(i===2){
    // Isolated upright above the hip. The common tip is 12.00 m
    // above the pavement in all three runs. Its profile and finish
    // below the 16 cm voxel spacing are estimates.
    const dx=95.29-g.x,dz=214.57-g.z;
    const u=dx*g.a+dz*g.c,v=dz*g.a-dx*g.c;
    g.box(u-.142,u+.142,10.32,11.24,v-.124,v+.124,steel);
    builder.antennaPass?.(true);
    g.box(u-.057,u+.057,11.24,12,v-.057,v+.057,steel);
    builder.antennaPass?.(false);
  }
  const a=along(l),z=along(r);
  for(const [s,t,d] of [[2.12,3.76,-.154],[6.14,8.06,-.338]]){
    const fill=(A,B,C,D,n,col)=>builder.addQuad('plasterClean',A,B,C,D,[0,0],[1,0],[1,1],[0,1],n,col);
    for(const y of [s,t]){
      const points=[f.p(l,y,0),f.p(r,y,0),g.p(z,y,d),g.p(a,y,d)];
      if(y===t)points.reverse();
      fill(...points,[0,y===s?1:-1,0],pale);
    }
    const u=i===2?l:r,k=i===2?a:z;
    const points=[f.p(u,s,0),g.p(k,s,d),g.p(k,t,d),f.p(u,t,0)];
    if(i===3)points.reverse();
    const sign=i===2?1:-1;
    fill(...points,[sign*g.a,0,sign*g.c],pale);
    if(i===2){
      const [x,z]=b.p[3],[a4,c4]=b.p[4];
      const start=a,end=g.L-.114*((a4-x)*g.a+(c4-z)*g.c)/Math.hypot(a4-x,c4-z);
      g.face(start,end,s,t,d,pale);
      const step=(end-start)/3;
      for(let j=0;j<3;j++){
        const x=start+j*step;
        const depth=j===1 ? -.09 : d+.015;
        if(j===1)g.box(x+.052,x+step-.052,s+.071,t-.071,d+.001,depth-.008,pale);
        g.face(x+.062,x+step-.062,s+.081,t-.081,depth,undefined,'winGlassModern');
        if(j)g.box(x-.04,x+.04,s,t,d+.015,d+.058,pale);
      }
    }
  }
  return true;
}

function skolska(f,bays){
  const {box,L}=f;
  band(f,.018,L-.018,.41,.92,bays,shadow);
  band(f,.018,L-.018,.92,4.01,bays,paint('747681'));
  for(const q of bays)frame(f,q,.054,pale);
  box(7.21,7.27,1.04,3.98,.001,.098,shadow);
  box(7.06,7.37,1.73,2.18,.002,.124,steel);
  box(7.54,8.06,1.24,1.57,.002,.137,grey);
  box(7.51,8.09,1.56,1.62,.002,.166,pale);
}

// These two walls use the existing perforated street-house renderer.
// The panels below are fitted to its true door and window edges.
export function renderStreetPhoto55(b,i,builder,base,bays){
  if(b.c!=='house')return;
  const f=localFacade47(b,i,builder,base),{box,L}=f;
  if(b.i===2042 && i===0 && bays.length===2 && Math.abs(L-10.102)<.01 && Math.abs(b.h-4.47)<.01)
    return nova(f,bays,true);
  if(b.i!==2990 || i!==2 || bays.length!==5 || Math.abs(L-15.403)>.01 || Math.abs(b.h-5.38)>.01)return;
  const tint=paint('e98680'),trim=paint('edb3a1');
  band(f,.012,L-.012,.36,.91,bays,paint('ac5c56'));
  band(f,.012,L-.012,.91,4.26,bays,tint);
  box(.012,L-.012,4.26,4.36,.002,.142,shadow);
  for(const q of bays){
    const {l,r,b:s,t}=q;
    if(q.kind==='door'){
      const bottom=Math.max(s+.04,.65);
      box(l+.038,r-.038,bottom,2.41,-.16,-.079,oak);
      box(l+.105,r-.105,bottom+.17,1.53,-.079,-.055,paint('a46d48'));
      box(l+.105,r-.105,1.66,2.30,-.079,-.055,paint('a46d48'));
      box(l+.011,r-.011,3.15,3.23,-.14,-.07,oak);
      continue;
    }
    frame(f,q,.108,trim);
    box(l-.19,r+.19,s-.155,s-.079,.004,.197,trim);
    box(l-.13,r+.13,s-.21,s-.155,.003,.124,shadow);
  }
  box(L-.37,L-.26,.31,4.5,.001,.134,oak);
}
