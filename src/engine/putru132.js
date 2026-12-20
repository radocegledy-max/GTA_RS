import {Color} from 'three';
import sections from '../data/putru132.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('efd4af'),plinth=rgb('98786a'),metal=rgb('534348');
const cap=rgb('968580');

// E. Putru 1290/11. BU 1064717 and the two C parcels cover the
// street wing missed by the former partial map shape. Keep the rear
// connector from parcel 685/1. Returns there are sparse. Use only
// the measured front elevations for openings.
export function addPutru132(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),putru132:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#efd4af',r:'roofTerra'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground132(b){
  if(b.i===rec.i&&b.putru132&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}


// The former 1507_4 photo shows two windows. Reproject them
// on the new street face and use the measured depths. 1507_6
// shows the narrow window just past the splayed corner.
const apertures={
  0:[[1.89,1.56,2.82,3.34,.23],[6.26,1.56,7.19,3.34,.25]],
  1:[[.55,1.61,1.36,3.25,.13]],
  2:[[1.56,1.59,2.52,3.31,.26],[5.98,1.58,7.61,3.34,.33],[11.54,1.57,12.79,3.34,.30]]
};

function details(f){
  // Separate shafts. Both are visible in orthophoto and in
  // vertical SRF1 returns. The narrower top rises above the ridge.
  f.box(2.26,3.19,7.02,7.87,-6.02,-5.43,cap);
  f.box(2.22,3.23,7.87,7.94,-6.06,-5.39,metal);
  f.box(2.85,3.11,7.91,8.84,-5.84,-5.58,metal);
  f.box(12.81,13.23,5.91,7.33,-4.41,-4.02,cap);
  f.box(12.78,13.26,7.33,7.40,-4.44,-3.99,metal);
}
export function renderPutru132(b,builder,baseY,key,roofTint){
  if(!ground132(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    const profile=rec.profiles[e];
    surveyedWall122(f,profile,apertures[e]??[],pale);
    f.face(0,f.L,-3,.82,.008,plinth);
    if(e<=2){
      f.box(0,f.L,3.97,4.07,-.005,.082,metal);
      // The octagonal corner roof has a skirt down to the
      // same cornice as the two street wings.
      for(let j=1;j<profile.length;j++){
        const [l,h]=profile[j-1],[r,t]=profile[j];
        if(Math.max(h,t)<5)continue;
        const uv=(a,b)=>[a/3.5,b/3.5];
        builder.addQuad(key,f.p(l,4.06,.01),f.p(r,4.06,.01),f.p(r,t-.136,.01),f.p(l,h-.136,.01),
          uv(l,4.06),uv(r,4.06),uv(r,t-.136),uv(l,h-.136),f.n,roofTint);
      }
    }
    if(e===2)details(f);
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
