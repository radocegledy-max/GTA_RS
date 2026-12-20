import {Color,Vector3} from 'three';
import {rod} from './mastRod91.js';
import sections from '../data/zahradnicka128.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('f1d2b2'),plinth=rgb('85685e'),metal=rgb('655d59');

// Záhradnícka. A low side extension in the courtyard and an
// intersecting street gable are visible on the GKÚ/NLC image.
// Preserve BU 341863 separately. The roof follows the measured
// SRF1 return envelope inside C 2612/1. Wall 4626_4 stays blank.
export function addZahradnicka128(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),zahradnicka128:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#f1d2b2',r:'roofTerra'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground128(b){
  if(b.i===rec.i&&b.zahradnicka128&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}


const apertures=[
  [1.50,2.09,3.21,3.45,.39],[5.40,2.09,7.14,3.45,.35],
  [2.03,4.70,2.65,5.08,.17,'oak']
];
export function renderZahradnicka128(b,builder,baseY,key,roofTint){
  if(!ground128(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],e===0?apertures:[],pale);
    f.face(0,f.L,-3,1.21,.008,plinth);
    if(e===0){
      // A continuous upright through the near pitch. The scan
      // resolves two different transverse runs, not the fine wires.
      const pt=(u,d,y)=>new Vector3(...f.p(u,y,d));
      const pole=y=>pt(5.28,-2.14,y);
      builder.antennaPass?.(true);
      rod(builder,pole(5.55),pole(9.36),.065,metal);
      rod(builder,pt(4.79,-1.69,7.85),pt(5.79,-2.60,7.85),.046,metal);
      rod(builder,pt(4.95,-2.71,8.94),pt(5.78,-1.28,8.72),.046,metal);
      builder.antennaPass?.(false);
    }
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
