import {Color} from 'three';
import sections from '../data/krala124.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('f2e4df'),stone=rgb('967773'),plinth=rgb('80615f'),brick=rgb('b26d52');
const oak=rgb('965942'),walnut=rgb('523430'),tile=rgb('a35847'),steel=rgb('707278');
const white=rgb('ece5dc'),sill=rgb('b6aba0'),charcoal=rgb('474646');

// J. Kráľa 1286/22. One building crossing C 651 and 652. The old
// registered front 1476_4 shows the gate and transom at the right.
// The higher-resolution colour returns also show the recessed entrance,
// additional windows to the left, the dormer and the west-facing units.
export function addKrala124(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),krala124:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#f2e4df',r:'roofTerra'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground124(b){
  if(b.i===rec.i&&b.krala124&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}
const apertures={
  2:[[1.18,2.03,4.23,3.83,.08]],
  3:[[5.95,2.28,7.85,3.74,.19,'oak']],
  4:[
    [1.01,2.91,2.10,3.79,.15,'arch'],[2.72,2.91,3.82,3.79,.16,'arch'],
    [4.78,2.94,5.29,3.76,.17,'arch'],[5.90,.61,7.48,3.59,.70,'door'],
    [8.62,.45,10.96,2.34,.59,'gate'],[8.64,3.02,10.94,3.71,.16,'arch'],
    [2.79,5.60,4.52,6.70,.31,'oak'],[7.16,5.61,8.94,6.70,.34,'oak']
  ]
};
function arch(f,l,r,b,t){
  const rad=(r-l)*.5,mid=(l+r)*.5,rise=Math.min(.41,rad*.66),start=t-rise;
  const panel=(a,b,c,d,colour)=>f.builder.addQuad('plasterClean',a,b,c,d,
    [0,0],[1,0],[1,1],[0,1],f.n,colour);
  for(let k=0;k<12;k++){
    const a=k*Math.PI/12,c=(k+1)*Math.PI/12;
    const point=(v,w,d)=>f.p(mid+(rad+w)*Math.cos(v),start+(rise+w)*Math.sin(v),d);
    const cap=v=>f.p(mid+rad*Math.cos(v),t+.009,.012);
    panel(point(a,0,.012),point(c,0,.012),cap(c),cap(a),pale);
    panel(point(a,-.045,.04),point(c,-.045,.04),point(c,.087,.04),point(a,.087,.04),brick);
  }
  for(const u of [l,r])f.box(u-.047,u+.047,b-.01,start,0,.052,brick);
}
function unit(f,u,h,d){
  f.box(u-.37,u+.37,h-.29,h+.29,.006,d,sill);
  f.face(u-.32,u+.134,h-.22,h+.22,d+.009,steel);
  for(let n=0;n<8;n++)f.face(u-.314,u+.126,h-.207+n*.054,h-.184+n*.054,d+.012,white);
  for(const x of [u-.264,u+.264])f.box(x-.034,x+.034,h-.348,h-.291,0,d-.02,charcoal);
}
function entrance(f){
  // Five horizontal timber panels remain separate behind the jambs.
  f.face(8.62,10.96,.45,2.34,-.53,walnut);
  for(let n=0;n<5;n++){
    const h=.45+n*.378;
    f.face(8.648,10.932,h+.01,h+.367,-.515,oak);
  }
  f.box(8.64,10.94,.37,.45,-.58,.08,plinth);
  f.box(5.83,7.53,-.42,.61,-.7,.11,stone);
  f.box(5.83,7.53,-.42,.45,.11,.52,stone);
  f.box(5.83,7.53,-.42,.29,.52,1.10,stone);
  f.box(5.96,7.43,.68,1.35,-.69,-.59,oak);
  for(const u of [5.92,6.67,7.43])f.box(u-.039,u+.039,.61,3.58,-.70,-.575,walnut);
  f.box(5.93,7.47,2.91,2.99,-.69,-.57,walnut);
  f.box(5.57,7.90,3.79,3.97,.012,.72,tile);
  for(const u of [5.68,7.74])f.box(u-.032,u+.032,3.57,3.87,0,.52,walnut);
}
function chimneys(f){
  // Two rectangular stacks straddle the clipped hips. Positive depth
  // is away from the wall. Both bases continue into the roof.
  for(const [u,d,h] of [[4.83,10.88,9.43],[4.97,2.34,10.30]]){
    f.box(u-.34,u+.34,7.91,h-.08,-d-.32,-d+.32,pale);
    f.box(u-.39,u+.39,h-.08,h,-d-.37,-d+.37,steel);
  }
}
function garden(f){
  // Short dormer behind the rear rail. This is attached to the near
  // vertical cheek of the measured roof, above the ground glazing.
  f.box(1.05,2.55,5.32,6.71,-.42,-.237,white);
  f.face(1.11,2.49,5.42,6.63,-.225,undefined,'winGlassModern');
  f.box(1.76,1.83,5.4,6.64,-.23,-.19,steel);
  f.box(.27,3.71,4.12,4.24,-.51,.27,stone);
  f.box(.29,3.69,5.20,5.25,.17,.24,steel);
  for(let k=0;k<21;k++){
    const u=.31+k*.166;
    f.box(u,u+.024,4.24,5.21,.19,.227,steel);
  }
}
export function renderKrala124(b,builder,base,key,tint){
  if(!ground124(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,base);
    const cells=apertures[e]??[];
    surveyedWall122(f,rec.profiles[e],cells,pale);
    if(e===4){
      for(const [l,y,r,t,,kind] of cells)if(kind==='arch')arch(f,l,r,y,t);
      for(const [l,r] of [[0,5.90],[7.48,8.62],[10.96,f.L]])f.face(l,r,-3,.99,.012,plinth);
      entrance(f);
      unit(f,5.80,6.12,.32);
    }else{
      f.face(0,f.L,-3,1,.012,plinth);
      if(e===3){
        for(const [u,h] of [[3.65,3.46],[8.56,3.47],[3.67,6.29],[8.24,6.29]])unit(f,u,h,.42);
        chimneys(f);
      }else if(e===2)garden(f);
    }
  }
  return pitchedRoof122(b,builder,base,key,tint,rec);
}
