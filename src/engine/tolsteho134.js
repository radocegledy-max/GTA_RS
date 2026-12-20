import {Color} from 'three';
import sections from '../data/tolsteho134.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('e2ddd9'),plinth=rgb('917e75'),metal=rgb('545151');
const cap=rgb('928379'),cream=rgb('dad4d0'),trim=rgb('504447'),glass=rgb('708193');

// Tolstého 516/6. BU 2048843 and the vertical ortho show a large
// gabled roof with an open bay below the balcony. The eaves reach
// further than the walls and must not extend the collision polygon.
export function addTolsteho134(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),tolsteho134:rec,
    rf:{m:'gable',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#e2ddd9',r:'roofTerra'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground134(b){
  if(b.i===rec.i&&b.tolsteho134&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}


// The two lower lights in 4964_4, the side entrance at the top
// of the exterior stair, and the small opening in the end wall.
const apertures={
  0:[[2.14,1.93,3.58,3.44,.53],[6.26,1.91,7.66,3.31,.53]],
  2:[[.19,1.34,1.28,3.43,.24]],
  3:[[.88,1.82,1.76,3.08,.35]]
};
function porch(builder,baseY,grid){
  const f=localFacade47({p:rec.body},1,builder,baseY);
  // SRF1 risers at .22, .38, .54, .70, .86, 1.02, 1.18, 1.34.
  const span=(f.L-2.93)/8;
  for(let j=0;j<8;j++){
    const s=2.93+j*span,t=s+span,y=.22+j*.16;
    f.box(s,t,-1,y-.04,-.01,1.55,cap);
    f.box(s-.012,t,y-.04,y,-.01,1.58,cream);
    if(j%2===0)f.box(s+.04,s+.077,y,y+.92,1.48,1.519,metal);
  }
  for(const d of [1.476,1.523]){
    const a=2.95,b=f.L,h=1.09,t=2.36;
    builder.addQuad('plasterClean',f.p(a,h,d),f.p(b,t,d),f.p(b,t+.059,d),f.p(a,h+.059,d),
      [0,0],[1,0],[1,1],[0,1],d>1.5?f.n:f.n.map(x=>-x),metal);
  }
  const pier=localFacade47({p:rec.post},0,builder,baseY);
  // Clockwise ring. Its interior lies at negative depth.
  pier.box(0,pier.L,-2,3.95,-.37,0,pale);
  grid.addPolygon(rec.post);
  grid.addCeiling?.(rec.deck,baseY+3.83);
  f.box(-.07,f.L,3.83,4.08,0,1.76,cream);
  f.box(-.07,f.L,4.08,5.08,1.62,1.77,plinth);
  f.box(-.07,f.L,5.08,5.14,1.60,1.80,metal);
  f.box(-.07,.06,4.08,5.08,0,1.62,plinth);
}
function details(f){
  // The roof plane in the local front-wall coordinates was fitted
  // independently of the five bright rectangles. Two rising strips
  // and three lower roof lights have visibly different setbacks.
  const point=(s,d,h)=>f.p(s,5.786+.002332*s-.763211*d+h,d);
  const N=[.607*f.n[0],.795,.607*f.n[2]];
  const panel=(l,r,b,t,h,col)=>f.builder.addQuad('plasterClean',
    point(l,b,h),point(r,b,h),point(r,t,h),point(l,t,h),[0,0],[1,0],[1,1],[0,1],N,col);
  for(const [l,r,b,t,h] of [
    [1.55,5.17,-2.83,-3.76,.16],[6.13,10.22,-2.84,-3.83,.19],
    [2.04,2.95,-.33,-1.47,.07],[3.02,3.93,-.33,-1.47,.07],[7.02,7.85,-.35,-1.42,.09]]){
    panel(l,r,b,t,h,metal);
    panel(l+.046,r-.046,b-.046,t+.046,h+.008,glass);
    for(const [u,v] of [[l,r],[r,l]]){
      const d=u<v?b:t;
      f.builder.addQuad('plasterClean',point(u,d,0),point(v,d,0),point(v,d,h),point(u,d,h),
        [0,0],[1,0],[1,1],[0,1],u<v?f.n:f.n.map(x=>-x),metal);
      const n=[f.a,0,f.c].map(x=>u<v?-x:x);
      f.builder.addQuad('plasterClean',point(u,b,0),point(u,t,0),point(u,t,h),point(u,b,h),
        [0,0],[1,0],[1,1],[0,1],n,metal);
    }
  }
  // The bright roof reflector was measured above the gap between
  // the two long panels. Local axes follow the return cluster.
  f.box(6.16,6.22,8.52,9.78,-3.84,-3.78,metal);
  const c=f.p(6.19,9.78,-3.81),normal=[.518*f.a+.854*f.n[0],.034,.518*f.c+.854*f.n[2]];
  const edge=a=>{
    const x=.52*Math.cos(a),y=.405*Math.sin(a);
    return f.p(6.19+.829*x+.21*y,9.78-.266*x+.964*y,-3.81-.493*x-.165*y);
  };
  for(let i=0;i<20;i++){
    const a=edge(i*Math.PI/10),b=edge((i+1)*Math.PI/10);
    f.builder.addTri('plasterClean',c,a,b,[0,0],[1,0],[0,1],normal,cream);
    f.builder.addTri('plasterClean',c,b,a,[0,0],[1,0],[0,1],normal.map(x=>-x),cap);
  }
  f.box(3.21,4.27,9.17,10.93,-6.61,-5.85,cream);
  f.box(3.16,4.32,10.93,11.02,-6.65,-5.80,cap);
  f.box(4.09,4.22,10.99,12.27,-6.16,-6.03,metal);
  f.box(1.05,1.13,8.95,12.22,-4.55,-4.46,metal);
  f.box(.61,1.73,11.94,12.00,-4.55,-4.46,metal);
  f.box(1.05,1.13,11.95,12.01,-4.87,-4.18,metal);
}
export function renderTolsteho134(b,builder,baseY,key,roofTint,grid){
  if(!ground134(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],apertures[e]??[],pale);
    f.face(0,f.L,-3,1.02,.008,plinth);
    if(e===0)details(f);
  }
  porch(builder,baseY,grid);
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
