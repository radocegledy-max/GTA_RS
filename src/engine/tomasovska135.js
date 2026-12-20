import {Color} from 'three';
import sections from '../data/tomasovska135.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();

import {compositeFronts93} from './compositeFronts93.js';
const ref=compositeFronts93['829_6'];
const pale=rgb(ref.plaster),plinth=rgb(ref.plinth),trim=rgb(ref.trim);
const metal=rgb('5e5350'),cap=rgb('a9988c'),wood=rgb('6f4a41');

// Tomašovská 1220/6. BU 342905 and the orthophoto show a gabled
// house with covered bays on both sides. Only the walls, steps and
// two posts are solid at street level. The tiled roof has two layers
// in SRF1, so the fitted height remains approximate.
export function addTomasovska135(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),tomasovska135:rec,
    rf:{m:'gable',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#'+ref.plaster,r:'roofTerra'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground135(b){
  if(b.i===rec.i&&b.tomasovska135&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}



// The camera for 829_6 is orthographic. Its U axis follows the
// archived edge. Map the original four measured window rectangles
// onto the surveyed wall at d = -.27556 - .015636 U.
const along=u=>(u-.91)*Math.hypot(1,.015636);
const cells=ref.windows.map(([l,b,r,t,bar],j)=>
  [along(l),b,along(r),t,ref.reveals[j][0],rgb(ref.reveals[j][1]),bar]);
function opening(f,[l,b,r,t,d,rim,bar]){
  f.side(l,b,t,-d,0,1,rim);
  f.side(r,b,t,-d,0,-1,rim);
  f.slab(l,r,b,-d,0,[0,1,0],rim);
  f.slab(l,r,t,-d,0,[0,-1,0],rim);
  f.face(l,r,b,t,-d-.009,trim);
  f.face(l+.058,r-.058,b+.058,t-.058,-d,undefined,'winGlassModern');
  if(bar){
    const u=l+(r-l)*bar;
    f.box(u-.034,u+.034,b,t,-d,-d+.045,trim);
  }
  f.box(l-.044,r+.044,b-.049,b,-d+.061,.078,trim);
}
function facade(f){
  // Keep the plinth clear of the two basement openings.
  let start=0;
  for(const [l,b,r,t] of cells.filter(([,b])=>b<ref.line)){
    f.face(start,l,-3,ref.line,.009,plinth);
    f.face(l,r,-3,b,.009,plinth);
    f.face(l,r,t,ref.line,.009,plinth);
    start=r;
  }
  f.face(start,f.L,-3,ref.line,.009,plinth);
  f.box(along(5.43),along(5.79),1.00,1.54,.002,.123,rgb('a3bdb7'));
}
function stair(f){
  // The door is up the left side under the tiled canopy.
  f.box(.27,f.L,-1,1.55,0,.62,cap);
  const step=2.40/9;
  for(let j=0;j<9;j++){
    const d=.62+step*j,y=1.39-.16*j;
    f.box(.27,f.L,-1,y-.04,d,d+step,plinth);
    f.box(.27,f.L,y-.04,y,d,d+step+.012,cap);
    if(!(j%2))f.box(.36,.408,y,y+.92,d+.07,d+.112,metal);
  }
  for(const s of [.36,.408]){
    const a=.62,b=3.02,h=2.32,t=.88;
    f.builder.addQuad('plasterClean',f.p(s,h,a),f.p(s,t,b),f.p(s,t+.069,b),f.p(s,h+.069,a),
      [0,0],[1,0],[1,1],[0,1],[s<.39?-f.a:f.a,0,s<.39?-f.c:f.c],metal);
  }
}
export function renderTomasovska135(b,builder,baseY,key,roofTint,grid){
  if(!ground135(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    const cuts=e===3?cells:e===1?[[.70,1.55,1.72,3.47,.16,trim]]:[];
    surveyedWall122(f,rec.profiles[e],cuts,pale,e===1?undefined:opening);
    if(e===3)facade(f);
    else f.face(0,f.L,-3,ref.line,.009,plinth);
    if(e===1)stair(f);
  }
  for(const [i,p] of rec.posts.entries()){
    const f=localFacade47({p},0,builder,baseY);
    f.box(0,f.L,-2,i?4.13:4.04,-.24,0,wood);
    grid.addPolygon(p);
  }
  // The chimney is referenced to the same horizontal axis as 829_6.
  const g=localFacade47({p:rec.old},6,builder,baseY);
  g.box(5.60,6.55,9.24,10.80,-5.73,-5.22,plinth);
  g.box(5.55,6.60,10.80,10.88,-5.78,-5.17,metal);
  g.box(5.65,5.83,10.85,11.47,-5.66,-5.48,metal);
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
