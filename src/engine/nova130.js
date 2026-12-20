import {Color} from 'three';
import sections from '../data/nova130.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('e9bda9'),plinth=rgb('83665a'),metal=rgb('595456');
const cream=rgb('ddd9d2'),glass=rgb('4a5265');

// Nová 908/10, C 1180/139. The official BU contains the street
// elevation but omits the rear steps of the house. The old model
// had these steps but missed most of the front. Keep the BU separate.
// The attached walls follow the parcel and three SRF1 elevations.
export function addNova130(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==8.32||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),nova130:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#e9bda9',r:'roofBrownTile'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground130(b){
  if(b.i===rec.i&&b.nova130&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}


const apertures={
  6:[[.67,2.54,2.61,3.87,.33],[4.31,2.54,6.25,3.87,.34],[8.73,2.54,10.67,3.87,.53]],
  7:[[2.14,2.55,4.16,3.90,.46],[6.96,2.55,8.98,3.90,.46]]
};

function details(f){
  // The dark sloping panel is also visible in the vertical ortho.
  // Its construction and purpose cannot be read from these returns.
  const pt=(s,d,offset)=>f.p(s,5.089+.0016*s-.721*d+offset,d);
  const panel=(l,r,b,t,h,col)=>f.builder.addQuad('plasterClean',
    pt(l,b,h),pt(r,b,h),pt(r,t,h),pt(l,t,h),[0,0],[1,0],[1,1],[0,1],
    [f.n[0]*.585,.811,f.n[2]*.585],col);
  panel(5.04,7.41,-2.53,-4.18,.076,metal);
  panel(5.10,7.35,-2.59,-4.12,.082,glass);
  for(const [u,h,col] of [[6.21,9.99,cream],[7.44,9.46,metal]]){
    f.box(u-.29,u+.29,8.28,h-.085,-5.91,-5.30,col);
    f.box(u-.34,u+.34,h-.085,h,-5.96,-5.25,metal);
  }
}
export function renderNova130(b,builder,baseY,key,roofTint){
  if(!ground130(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],apertures[e]??[],pale);
    f.face(0,f.L,-3,1.05,.008,plinth);
    if(e===6)details(f);
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
