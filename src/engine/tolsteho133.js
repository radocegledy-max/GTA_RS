import {Color} from 'three';
import finishes from '../data/house-roofs44.json' with {type:'json'};
import sections from '../data/tolsteho133.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('e6ddd3'),plinth=rgb('9e8d85'),metal=rgb('55474a');
const cap=rgb('968580'),cream=rgb('e2ddd9'),trim=rgb('5a4444');

// Tolstého 522/18. The two-plane hipped link to the garage was
// missing in the model. The same part also crosses the line into
// parcel 439 on the BU. Preserve the registered association with
// 440 separately from the geometric intersection.
export function addTolsteho133(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),tolsteho133:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#e6ddd3',r:finishes[b.i].finish.key,roofFinish44:finishes[b.i].finish});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground133(b){
  if(b.i===rec.i&&b.tolsteho133&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}


// Grouping from 4977_1. Positions and depths follow the SRF1
// returns in the new frame. No street doors through the fence.
const apertures={
  0:[[1.03,2.19,2.16,3.67,.12],[2.65,2.19,3.76,3.67,.11],
     [5.66,2.19,6.82,3.67,.13],[7.28,2.19,8.38,3.67,.19],
     [9.68,1.76,11.67,3.52,.20]],
  1:[[.24,1.79,2.97,3.56,.16],
     [4.23,5.43,6.81,6.89,1.04,'recess']],
  7:[[.66,.47,3.39,2.74,.32,'garage']],
  9:[[3.73,4.84,4.71,5.54,.21],
     [7.28,3.09,8.51,4.01,.15],
     [7.28,4.73,8.74,6.13,.15]]
};

function insert(f,[l,b,r,t,d,k]){
  f.side(l,b,t,-d,0,1,trim);f.side(r,b,t,-d,0,-1,trim);
  f.slab(l,r,b,-d,.035,[0,1,0],cap);f.slab(l,r,t,-d,0,[0,-1,0],cap);
  if(k==='garage'){
    f.face(l,r,b,t,-d,cream);
    for(let i=1;i<5;i++){
      const y=b+(t-b)*i/5;
      f.face(l,r,y,y+.014,-d+.01,cap);
    }
    return;
  }
  if(k==='recess'){
    // Recessed upper terrace. The back is 1.04 m inside the
    // wall. Returns do not resolve the interior glazing.
    f.face(l,r,b,t,-d,plinth);
    return;
  }
  f.face(l,r,b,t,-d-.008,trim);
  f.face(l+.052,r-.052,b+.049,t-.06,-d,undefined,'winGlassModern');
  const parts=r-l>2?3:2;
  for(let i=1;i<parts;i++){
    const u=l+(r-l)*i/parts;
    f.box(u-.023,u+.023,b,t,-d,-d+.034,trim);
  }
  if(t-b>1.3)f.box(l,r,t-.43,t-.39,-d,-d+.033,trim);
  f.box(l-.03,r+.03,b-.061,b,-.05,.08,cap);
}
function details(f){
  for(const [u,v,h] of [[5.14,-2.77,8.50],[10.47,-2.21,8.72]]){
    f.box(u-.34,u+.34,6.53,h-.08,v-.35,v+.35,cap);
    f.box(u-.39,u+.39,h-.08,h,v-.39,v+.39,metal);
  }
  // Slim ridge mast with short crosspieces above the roof.
  f.box(10.39,10.48,8.6,11.05,-5.95,-5.86,metal);
  for(const h of [10.47,10.80]){
    f.box(10.22,10.95,h,h+.047,-5.94,-5.88,metal);
    f.box(10.39,10.46,h,h+.05,-5.98,-5.26,metal);
  }
}
export function renderTolsteho133(b,builder,baseY,key,roofTint){
  if(!ground133(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],apertures[e]??[],pale,insert);
    f.face(0,f.L,-3,e===7?.44:.68,.008,plinth);
    if(e===9)details(f);
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
