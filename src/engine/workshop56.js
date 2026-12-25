import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const chalk=paint('e7e5df'),steel=paint('948e88'),slate=paint('4e5157'),ash=paint('b0aba6');
const oxide=paint('873e35'),wine=paint('753432'),ochre=paint('b49b69'),clay=paint('ac735c');
const concrete=paint('cdc2b7'),buff=paint('d9c6ac'),up=[0,1,0],down=[0,-1,0];

// The stepped wall and both roof levels continue through three cadastral
// rings. Use the same coordinates and absolute deck heights as 4099.
// SRF1 fixes each centreline and the elevation at its near end. The
// orthoimage provides the opposite ends and the glazing bar spacing.
const angle=140.528,theta=angle*Math.PI/180,tx=Math.cos(theta),tz=Math.sin(theta);
const origin=[-787.14398982,-925.74612528];
const datum=origin[0]*tx+origin[1]*tz;
const halls={
  4089:{x:-775.8,z:-873,ground:4.69,before:8.29,start:7.65,
    lights:[[-26.93,9.05,11.25],[-38.92,9.08,11.09]]},
  4092:{x:-806.1,z:-910.4,ground:4.70,before:8.31,start:7.49,
    lights:[[-3.05,8.80,11.08],[-14.93,8.86,11.08]]}
};

export function prepareWorkshop56(models){
  for(const b of models){
    const row=halls[b.i];
    if(!row||b.c!=='commercial'||b.ho?.length||b.zbgis||b.square||b.west||b.sectionEave||
       b.p.length!==4||b.p[0][0]!==row.x||b.p[0][1]!==row.z||
       Math.abs(b.h-row.before)>.01||Math.abs(b.yg-row.ground)>.01)continue;
    const h=+(7.84-b.yg).toFixed(2),peak=row.lights[0][2];
    Object.assign(b,{h,r:'roofBitumen',rf:{m:'flat'},surveyRidge:peak,
      rise:+(peak-h).toFixed(2),calibrated:false,estimate:{source:'scan',h},workshop56:true});
  }
}

function lantern(f,l,deck,[w,post,high]){
  const {p,box,builder}=f;
  const r=l+15.2,half=1.57,seat=deck+.49,ridge=deck+1.71;
  box(l,r,deck-.04,seat,w-half,w+half,ash);
  for(const [x,sign] of [[l,-1],[r,1]]){
    builder.addTri('plasterClean',p(x,seat,w-half),p(x,ridge,w),p(x,seat,w+half),
      [0,0],[.5,1],[1,0],[sign*tx,0,sign*tz],chalk);
  }
  for(const side of [-1,1]){
    const len=Math.hypot(half,ridge-seat);
    const normal=[-side*tz*(ridge-seat)/len,half/len,side*tx*(ridge-seat)/len];
    const panel=(a,b,key,col)=>builder.addQuad(key,
      p(a,seat,w+side*half),p(b,seat,w+side*half),p(b,ridge,w),p(a,ridge,w),
      [0,0],[1,0],[1,1],[0,1],normal,col);
    for(let i=0;i<19;i++){
      const a=l+.8*i;
      panel(a,a+.06,'plasterClean',chalk);
      panel(a+.06,a+.74,'winGlassModern');
      panel(a+.74,a+.8,'plasterClean',chalk);
    }
    const edge=w+side*half;
    box(l-.02,r+.02,seat-.085,seat+.04,edge-.045,edge+.045,chalk);
  }
  box(l-.015,r+.015,ridge-.07,ridge+.05,w-.065,w+.065,chalk);
  // Only short clusters at the front end exceed the glass crest.
  box(post-.105,post+.105,ridge-.18,high,w-.095,w+.095,steel);
}

export function renderWorkshopRoof56(b,builder,top,key,rgb){
  if(!b.workshop56)return false;
  const row=halls[b.i];
  const deck=13.44-b.yg;
  const ground=top-b.h;
  // Split each ring at the same physical seam, preserving the original
  // endpoints at all three shared edges. A single section per cadastral
  // object would wrongly put the low wing at the full height of the hall.
  const cuts=[];
  for(const sign of [-1,1]){
    const p=[],height=sign>0 ? ground+deck : top;
    for(let i=0;i<4;i++){
      const [x,z]=b.p[i],[u,v]=b.p[(i+1)%4];
      const a=x*tx+z*tz-datum-5.81,d=u*tx+v*tz-datum-5.81;
      if(sign*a>0)p.push([x,height,z]);
      if(a*d<0){
        const t=a/(a-d),X=x+t*(u-x),Z=z+t*(v-z);
        p.push([X,height,Z]);
        if(sign>0)cuts.push([X,Z]);
      }
    }
    const uv=([x,,z])=>[x/4,z/4];
    for(const j of [1,2])builder.addTri(key,p[0],p[j],p[j+1],uv(p[0]),uv(p[j]),uv(p[j+1]),up,rgb,true);
  }
  cuts.sort(([x,z],[u,v])=>(u-x)*tz+(z-v)*tx);
  const step=localFacade47({p:cuts},0,builder,ground);
  step.face(0,step.L,b.h,deck,0,ash);
  const f=localFacade47({p:[origin,[origin[0]+tx,origin[1]+tz]]},0,builder,top-b.h);
  for(const light of row.lights)lantern(f,row.start,deck,light);
  return true;
}

function flue(f,x,w,v,d,y,h,col){
  f.box(x-w/2,x+w/2,y,h-.08,v-d/2,v+d/2,col);
  f.box(x-w/2-.035,x+w/2+.035,h-.08,h,v-d/2-.035,v+d/2+.035,slate);
}

// Leave roof planes and adjacent sections intact. Model the compact
// vertical stacks, excluding power lines and unconnected high returns.
export function renderWorkshopDetails56(b,builder,base){
  if(b.i===5295&&b.p.length===10&&b.p[1][0]===-171.6&&b.surveyRidge===6.12){
    const f=localFacade47(b,1,builder,base);
    flue(f,2.46,.86,-3.15,.74,5.25,7.21,clay);
    flue(f,15.92,1.04,-3.10,.88,5.25,7.37,clay);
    flue(f,20.65,.24,-.97,.23,4.06,8.01,steel);
  }
  if(b.i===5070&&b.p.length===12&&b.p[3][0]===372.3&&b.surveyRidge===8.81){
    const f=localFacade47(b,3,builder,base);
    for(const x of [14.01,27.12])flue(f,x,.27,-8.77,.28,8.15,9.86,steel);
  }
}

function opening(l,r,b,t,n=1,paint){
  return {l,r,b,t,n,paint};
}

function infill(f,s,arched){
  const {p,face,side,slab,box}=f;
  const {l,r,b,t,n,paint:leaf}=s;
  const d=-.17;
  side(l,b,t,d,0,1,steel);side(r,b,t,d,0,-1,steel);
  slab(l,r,t,d,0,down,steel);slab(l,r,b,d,0,up,steel);
  face(l,r,b,t,d,leaf?slate:ash);
  const dx=(r-l-.06)/n;
  for(let i=0;i<n;i++){
    const a=l+.055+i*dx,c=a+dx-.05;
    if(leaf)face(a,c,b+.035,t-.06,d+.015,leaf);
    else face(a,c,b+.065,t-.06,d+.015,undefined,'winGlassModern');
  }
  if(!leaf)box(l-.035,r+.035,b-.05,b,-.035,.095,steel);
  else if(leaf===ochre){
    for(const y of [1,2.01])face(l,r,y,y+.06,d+.035,oxide);
    box(l-.19,r+.19,t,t+.12,-.015,.15,steel);
  }
  if(!arched)return;
  // Shallow segmental heads. Each strip spans the front and back of
  // the reveal. The pane stops behind the intrados.
  const arc=u=>t-.064-.27*(2*u-1)**2;
  for(let j=0;j<8;j++){
    const x=l+(r-l)*j/8,y=l+(r-l)*(j+1)/8;
    const A=arc(j/8),B=arc((j+1)/8);
    const quad=(a,b,c,e,N,col)=>f.builder.addQuad('plasterClean',a,b,c,e,
      [0,0],[1,0],[1,1],[0,1],N,col);
    quad(p(x,A,0),p(y,B,0),p(y,t,0),p(x,t,0),f.n,ash);
    quad(p(x,A,d),p(y,B,d),p(y,B,0),p(x,A,0),down,steel);
    quad(p(x,A,.02),p(y,B,.02),p(y,B+.11,.02),p(x,A+.11,.02),f.n,chalk);
  }
}

function wall(f,base,top,plinth,col,openings,arch=false){
  const {x,z,a,c,n,L}=f;
  perforatedWall(f.builder,[x,z],[a,c],n,L,base,plinth,top,openings,col);
  f.face(0,L,-3,plinth,0,steel);
  for(const s of openings)infill(f,s,arch);
}

function hallFace(b,i,f,base){
  const deck=13.44-b.yg;
  if((b.i===4089&&i===3)||(b.i===4092&&i===0)){
    // Shared high strip on the yard side. Its outer limits are
    // registered. Individual mullions on 4089 are poorly returned.
    const windows=b.i===4089?opening(6.23,17.68,4.16,6.83,10):opening(6.16,17.64,4.16,6.83,10);
    wall(f,base,deck,.45,concrete,[windows]);
    f.box(windows.l,windows.r,2.32,4.06,.002,.045,paint('899ba6'));
    f.box(0,f.L,deck-.13,deck+.015,-.015,.105,steel);
  }else if(b.i===4089&&i===0){
    const seam=(f.x*tx+f.z*tz-datum-5.81)/(-f.a*tx-f.c*tz);
    wall({...f,L:seam},base,deck,.45,concrete,[opening(2.07,5.04,2.09,3.98,4)]);
    f.box(0,seam,deck-.29,deck+.008,-.01,.087,clay);
    f.face(seam,f.L,-3,b.h,0,ash);
  }else{
    f.face(0,f.L,-3,b.h,0,ash);
  }
}

// 4061. The face is 1.45 m inside the roof edge. The observed platform
// is 1.54 m above datum. Its edge remains on the original collision ring.
function dock(f,base,h){
  const back=-1.45,g=localFacade47({p:[f.at(0,back),f.at(f.L,back)]},0,f.builder,base);
  const cells=[
    ...[5.13,12.12,19.28].map(x=>opening(x-.97,x+.97,1.58,4.48,2,wine)),
    ...[1.68,8.12,15.25,22.24,26.24,29.3,36.34].map(x=>opening(x-1.04,x+1.04,2.61,4.48,3)),
    opening(31.99,33.29,2.61,4.48,2),opening(33.44,34.35,1.58,4.35,1,oxide)
  ];
  wall(g,base,h,1.48,concrete,cells,true);
  f.side(0,-3,h,back,0,1,ash);f.side(f.L,-3,h,back,0,-1,ash);
  f.slab(0,f.L,h,back,0,down,ash);
  f.slab(0,f.L,1.54,back,0,up,ash);
  f.face(0,f.L,-3,1.54,0,steel);
  f.box(0,f.L,h-.23,h+.015,-.14,.074,clay);
  for(const x of [3.38,10.59,17.62,24.75,31.72])g.box(x-.078,x+.078,1.54,h,.003,.135,ash);
}

// 2648. Use the original surveyed outline. Registration of the yard
// run drifts in depth along this face, so take only wall-relative U and Y.
function bays(f,base,h){
  const cells=[7.72,13.69,19.67,25.64,31.61,37.57,43.53,49.51]
    .map(x=>opening(x-2.27,x+2.27,4.16,5.09,6));
  cells.push(opening(11.84,15.2,-.12,3.13,2,ochre),opening(41.96,45.34,-.4,3.13,2,ochre));
  wall(f,base,h,-.62,buff,cells);
  const {L,box}=f;
  box(4.67,L,h-.036,6.67,.008,.063,buff);
  box(4.67,L,6.67,6.84,-.015,.14,steel);
  for(const x of [4.67,10.68,16.63,22.65,28.65,34.61,40.58,46.54,52.47]){
    box(x-.113,x+.113,-.56,5.66,.002,.135,concrete);
  }
  for(const x of [22.82,28.7]){
    const cap=x===22.82?8.41:8.25;
    box(x-.085,x+.085,-.38,cap,.102,.247,slate);
    box(x-.117,x+.117,cap-.12,cap+.008,.079,.263,steel);
  }
}

export function renderWorkshopFace56(b,i,builder,base){
  if(b.f?.[i]&1)return false;
  if(b.workshop56)hallFace(b,i,localFacade47(b,i,builder,base),base);
  else if(b.i===5070&&i===3&&b.p.length===12&&b.p[i][0]===372.3&&b.h===5.54)
    dock(localFacade47(b,i,builder,base),base,b.h);
  else if(b.i===4206&&i===5&&b.p.length===8&&b.p[i][0]===-750.1&&b.h===5.6)
    bays(localFacade47(b,i,builder,base),base,b.h);
  else return false;
  return true;
}
