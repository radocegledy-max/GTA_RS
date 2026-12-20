import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {drawSection} from './industrialRoofs.js';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const chalk=paint('edece7'),ash=paint('98969b'),slate=paint('5a595b');
const clay=paint('945e52'),rust=paint('82594d'),brown=paint('684d43');

// Face direction follows the stored polygon, before any audit rewinding.
// [edge, oriented endpoints, previous eave, fitted eave, fitted crest].
// On 2864 the lawn reads +2.1 m and on 3186 the path reads +0.46 m
// relative to the existing model datum. Use the local wall-to-ground
// difference. The depth of the rear roof folds is approximate.
const houses={
  2864:[0,[303.9,832,298.7,841.8],10.27,5.28,9.56],
  3129:[2,[160.5,369.6,154.2,380.6],3.92,3.92,4.24],
  3186:[1,[203.7,760.7,201,757.5],5.9,2.88,4.02]
};

export function prepareMlynska55(models){
  for(const b of models){
    const row=houses[b.i];
    if(!row||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.sectionEave||
       b.p.length!==(b.i===2864?8:4)||Math.abs(b.h-row[2])>.01)continue;
    const [i,ends,,h,peak]=row;
    if(![...b.p[i],...b.p[(i+1)%b.p.length]].every((v,k)=>Math.abs(v-ends[k])<.001))continue;
    Object.assign(b,{h,r:'roofFlatWhite',rf:{m:'flat'},surveyRidge:peak,
      rise:+(peak-h).toFixed(2),calibrated:false,estimate:{source:'scan',h},mlynska55:true});
  }
}

// Mlynská 1B. 1776946918.213810, 1776946919.013311, 1778490999.641766.
// A strip of the parcel is the entrance to the yard along ATHENA / SFOS.
// Reuse the registered ring for selection, and this one for walls, roof
// and collision. The first and last corners stay on their original sides.
export function mlynskaShell55(b){
  if(b.i!==3129||!b.mlynska55||b.zbgis||b.ho?.length||b.airborneRoof||
    JSON.stringify(b.p)!=='[[163,385.7],[169.3,374.6],[160.5,369.6],[154.2,380.6]]')return b;
  const [a,c,d,e]=b.p;
  const inset=([x,z],[u,v])=>{
    const t=1.62/Math.hypot(u-x,v-z);
    return [x+t*(u-x),z+t*(v-z)];
  };
  return {...b,p:[inset(a,c),c,d,inset(e,d)],entry3129:true};
}

function flue(f,l,r,d,e,h,t){
  f.box(l,r,h,t-.09,d,e,clay);
  f.box(l-.035,r+.035,t-.09,t,d-.035,e+.035,slate);
}

function hip(b,f,key,rgb){
  // The scanning run recorded a short ridge, the fold towards the
  // back wing and the chimney. The front metal sheets end on the hips.
  const {p,builder}=f;
  const vertices=b.p.map(([x,z])=>[x,b.yg+.14+b.h,z]);
  vertices.push(p(2.92,9.56,-4.49),p(7.07,9.56,-4.49),p(8.65,7.94,-8.59));
  const uv=([x,,z])=>[x/4,z/4];
  for(const indices of [
    [0,1,9],[0,9,8],[1,2,9],[2,3,10],[3,4,10],[2,10,9],
    [4,5,10],[5,6,10],[6,8,10],[8,9,10],[6,7,8],[7,0,8]
  ]){
    const q=indices.map(i=>vertices[i]);
    builder.addTri(key,...q,...q.map(uv),[0,1,0],rgb,true);
  }
  const pitch=b.rise/4.49;
  for(let u=.48;u<f.L;u+=.63){
    const d=Math.min(4.49,u*4.49/2.92,(f.L-u)*4.49/(f.L-7.07))-.07;
    if(d<.1)continue;
    const left=u-.018,right=u+.018,low=b.h+.026,high=low+d*pitch;
    builder.addQuad('plasterClean',p(left,low,0),p(right,low,0),p(right,high,-d),p(left,high,-d),
      [0,0],[1,0],[1,1],[0,1],[-f.c*.69,.724,f.a*.69],rust);
  }
  flue(f,5.69,6.32,-5.56,-4.5,8.36,10.44);
  return true;
}

export function renderMlynskaRoof55(b,builder,top,key,rgb){
  if(!b.mlynska55)return false;
  b=mlynskaShell55(b);
  const f=localFacade47(b,houses[b.i][0],builder,top-b.h);
  if(b.i===2864)return hip(b,f,key,rgb);
  const angle=Math.atan2(f.c,f.a)*180/Math.PI;
  const points=b.i===3129?[[0,b.h],[5.55,b.surveyRidge],[b.entry3129?11.15:12.77,b.h]]
    :[[0,b.surveyRidge],[4.25,b.h]];
  if(b.i===3186)flue(f,.31,.77,-5.45,-5.01,3.53,6.38);
  return drawSection(b,builder,top,key,rgb,{angle,points});
}

// Local observations in wall metres. The horizontal transom is specified
// only where seen. On 3186 it crosses the left light and stops at the post.
const pane=(x,w,b,t,n=1,rail)=>({l:x-w/2,r:x+w/2,b,t,n,rail});
const fronts={
  '2864_0':[paint('ccc2be'),brown,.89,[pane(5.04,.46,3.19,3.96),pane(8.5,1.41,2.43,3.96,2)]],
  '2864_7':[paint('ccc2be'),brown,.89,[pane(2.96,1.74,2.41,3.94,2),pane(5.67,1.67,2.41,3.94,2)]],
  '3129_2':[paint('eee9e5'),slate,.44,[2.65,5.56,8.47].map(x=>pane(x,2.04,.94,3.03,3,2.32))],
  '3186_1':[paint('c39876'),brown,.35,[pane(2.6,2.22,1.03,2.24,2,1.56)]],
  // The low return at Mlynská 1030/4. Six upper lights continue to
  // the party wall. A closed leaf on the left, three lower vents.
  '2024_2':[paint('b9a7a4'),ash,.24,[1.6,3.1,4.6,6.1,7.6,9.05].map(x=>pane(x,.72,2.64,3.85))]
};

function windowFrame(f,s,id){
  const {l,r,b,t,n,rail}=s,d=-.143;
  f.side(l,b,t,d,0,1,ash);f.side(r,b,t,d,0,-1,ash);
  f.slab(l,r,t,d,0,[0,-1,0],ash);f.slab(l,r,b,d,0,[0,1,0],ash);
  f.face(l,r,b,t,d,id===2024?slate:chalk);
  const w=(r-l-.06)/n;
  for(let i=0;i<n;i++){
    const a=l+.07+w*i,c=l+w*(i+1)-.01;
    const cut=rail&&(id!==3186||i===0);
    const glass=(lo,hi)=>f.face(a,c,lo,hi,d+.012,undefined,'winGlassModern');
    if(cut){glass(b+.07,rail-.04);glass(rail+.04,t-.07);}
    else glass(b+.07,t-.07);
  }
  f.box(l-.045,r+.045,b-.058,b,-.01,.108,id===2024?slate:chalk);
  if(id===3129){
    f.box(l-.18,l,b+.25,t,.001,.052,chalk);
    f.box(r,r+.18,b+.25,t,.001,.052,chalk);
    f.box(l-.18,r+.18,t,t+.13,.001,.052,chalk);
    f.box(l-.18,r+.18,b-.18,b-.058,.001,.19,chalk);
  }
}

// Mlynská 1B, short return. The registered image shows two differently
// proportioned white frames and a continuous dark downpipe. SRF1 places
// the recesses at 0.8–1.8 and 3.6–4.9 m. The left sill is partly hidden.
function mlynskaReturn(f,b,base){
  const {x,z,a,c,n,L,face,box,slab,side,builder}=f;
  const white=paint('edeae7'),dark=paint('302c32');
  const cells=[pane(1.31,1.02,1.23,3.2),pane(4.09,1.24,.43,3.15)];
  if(L<9.9||L>10.32||b.h<3.86)return false;
  perforatedWall(builder,[x,z],[a,c],n,L,base,-2,b.h,cells,white);
  face(0,L,-2,.42,.009,dark);
  for(const [j,{l,r,b:bottom,t}] of cells.entries()){
    const depth=j?-.21:-.16,mid=(l+r)/2;
    side(l,bottom,t,depth,0,1,ash);
    side(r,bottom,t,depth,0,-1,ash);
    slab(l,r,t,depth,0,[0,-1,0],ash);
    slab(l,r,bottom,depth,0,[0,1,0],ash);
    face(l,r,bottom,t,depth,chalk);
    for(const [start,end] of [[l+.075,mid-.036],[mid+.036,r-.075]]){
      for(const [lo,hi] of [[1.285,2.4],[2.5,t-.075]]){
        face(start,end,lo,hi,depth+.011,undefined,'winGlassModern');
      }
    }
    if(!j)box(l-.046,r+.046,bottom-.062,bottom,depth,.065,ash);
    else box(l-.045,r+.045,.364,.43,depth,.133,slate);
  }
  box(3.19,3.255,1.46,1.59,0,.043,slate);
  box(2.51,2.79,1.11,1.58,0,.068,dark);
  face(2.55,2.75,1.42,1.455,.069,ash);
  box(0,L,3.49,b.h,.003,.085,dark);
  if(b.entry3129)box(0,L,3.65,b.h,.085,.45,dark);
  box(5.56,5.67,-.23,3.56,.014,.134,dark);
  for(const y of [.57,2.62])box(5.545,5.685,y,y+.044,.008,.148,slate);
  return true;
}

// Rear pair behind the fence and hedge. XGRIDS 1776946912.217539
// shows both lights. 1776946866.745840 confirms the solid right end.
function rear3129(f,b,base){
  const {x,z,a,c,n,L,face,box,slab,side,builder}=f;
  const cells=[pane(1.32,1.76,1.24,3.21),pane(4.27,1.76,1.24,3.21)];
  perforatedWall(builder,[x,z],[a,c],n,L,base,-2,b.h,cells,chalk);
  face(0,L,-2,.67,.006,slate);
  for(const q of cells){
    const {l,r,b:s,t}=q,m=(l+r)/2;
    side(l,s,t,-.32,0,1,ash);side(r,s,t,-.32,0,-1,ash);
    slab(l,r,s,-.32,0,[0,1,0],ash);slab(l,r,t,-.32,0,[0,-1,0],ash);
    face(l,r,s,t,-.32,chalk);
    for(const [a,c] of [[l+.07,m-.041],[m+.041,r-.07]]){
      face(a,c,s+.08,2.52,-.31,undefined,'winGlassModern');
      face(a,c,2.61,t-.08,-.31,undefined,'winGlassModern');
    }
    box(l-.02,r+.02,s-.062,s,-.32,.06,chalk);
  }
  box(0,L,3.68,b.h,0,.12,paint('302c32'));
  return true;
}

export function renderMlynskaFace55(b,i,builder,base){
  b=mlynskaShell55(b);
  if(b.entry3129&&i===1&&!(b.f?.[i]&1))return rear3129(localFacade47(b,i,builder,base),b,base);
  if(b.i===3129&&i===3&&b.mlynska55&&!(b.f?.[i]&1))
    return mlynskaReturn(localFacade47(b,i,builder,base),b,base);
  const row=fronts[b.i+'_'+i];
  if(!row||b.f?.[i]&1)return false;
  if(b.i===2024){
    if(b.c!=='industrial'||b.p.length!==6||b.h<4||b.p[i][0]!==23)return false;
  }else if(!b.mlynska55)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L,box}=f;
  const [col,plinth,h,openings]=row;
  if(openings.some(s=>s.l<.01||s.r>L-.01||s.t>b.h-.05))return false;
  perforatedWall(builder,[x,z],[a,c],n,L,base,h,b.h,openings,col);
  f.face(0,L,-3,h,0,plinth);
  for(const s of openings)windowFrame(f,s,b.i);
  if(b.i===2864&&i===0){
    box(0,L,b.h-.08,b.h+.025,-.03,.15,slate);
    for(const u of [.16,5.88])box(u-.055,u+.055,.16,b.h,.011,.106,slate);
    box(5.57,6.19,.08,.84,.114,.43,paint('be9c7d'));
  }
  if(b.i===3129){
    box(10.62,10.71,-.06,b.h,.002,.091,ash);
    box(5.44,5.7,3.5,3.87,.002,.095,chalk);
  }
  if(b.i===2024){
    box(.11,1.01,-.12,2.07,.003,.064,slate);
    f.face(.16,.96,-.11,2.02,.079,ash);
    for(const u of [3.13,6.1,8.34])box(u-.16,u+.16,.91,1.31,.003,.082,slate);
    box(5.33,5.43,.01,4.43,.003,.11,ash);
  }
  return true;
}
