import {Color} from 'three';
import sections from '../data/trzna125.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const copy=p=>p.map(q=>q.slice());
const rgb=h=>new Color('#'+h).toArray();
const sand=rgb('dbb67f'),pale=rgb('e5c597'),base=rgb('916b51'),brown=rgb('643a31');
const slate=rgb('5f514c'),red=rgb('804348'),trim=rgb('412627'),stone=rgb('b8a18e');

// Tržná 988/21. The original minor structure is part of the rear
// slope. Its identity and footprint remain available for selection.
// Both models use the same height datum and meet at the same planes.
// The double door is under the separate, lower street-facing gable.
export function addTrzna125(models,raw){
  const pair=sections.map(r=>models.find(b=>b.i===r.i));
  if(!pair.every((b,j)=>{
    const rec=sections[j];
    return b&&b.c===(j?'garage':'house')&&!b.zbgis&&!b.square&&!b.west&&!b.ho?.length&&
      b.h===rec.section.previous&&!b.roof46&&same(b.p,rec.old)&&same(raw?.[b.i]?.p,rec.raw);
  })||models.some(q=>q.zbgis===sections[0].ref))return;
  pair.forEach((b,j)=>{
    const rec=sections[j],p=copy(rec.p),s=rec.section;
    Object.assign(b,{p,f:p.map(()=>0),trzna125:rec,yg:pair[0].yg,
      rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,
      surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
      x:'#dbb67f',r:'roofTerra',w:'svHouse'});
    if(j){
      b.c='ancillary';
      b.attachedTo=pair[0].i;
    }else{
      b.zbgis=rec.ref;
      b.buFootprint=copy(rec.official);
      raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
    }
  });
}
function record(b){
  const r=b.trzna125;
  return r&&r.i===b.i&&b.h===r.section.h&&same(b.p,r.p)?r:null;
}
export function ground125(b){
  return record(b)?.ground;
}

// The registered 2727_4 crop fixes the gate colour, timber entry and
// narrow window. Widths and recesses come from the full SRF1 returns.
const openings={
  2:[[.85,.44,5.08,2.61,.43,'gate'],[2.71,3.54,3.43,4.14,.14,'vent']],
  4:[[.23,.87,1.15,3.32,.81,'door']],
  7:[[1.25,1.93,2.05,3.32,.34,'oak']]
};
function front(f){
  f.face(.85,5.08,.44,2.61,-.36,trim);
  for(let k=0;k<8;k++){
    const h=.45+.267*k;
    f.face(.87,5.06,h,h+.257,-.35,red);
  }
  f.box(.85,5.08,.37,.44,-.40,.03,stone);
  f.face(2.71,3.43,3.54,4.14,-.098,trim);
  for(let i=0;i<6;i++)f.face(2.75,3.39,3.58+i*.088,3.627+i*.088,-.076,brown);
  for(const u of [.11,5.98])f.box(u-.043,u+.043,.16,3.75,.002,.095,slate);
}
function porch(f){
  f.box(.11,1.70,-.31,.87,-.81,.035,stone);
  f.box(.11,1.70,-.31,.67,.035,.365,base);
  f.box(.11,1.70,-.31,.47,.365,.71,stone);
  f.box(.27,1.11,.90,3.25,-.79,-.72,brown);
  f.box(.36,.98,1.06,2.06,-.72,-.70,trim);
  f.box(.40,.94,1.10,2.02,-.70,-.69,brown);
  f.box(.94,1.035,1.94,1.989,-.69,-.61,stone);
  f.face(.40,.95,2.33,3.05,-.69,undefined,'winGlassModern');
  for(const u of [.25,1.08])f.box(u,u+.056,.88,3.33,-.80,-.65,trim);
}
export function renderTrzna125(b,builder,y,key,tint){
  const rec=record(b);
  if(!rec)return false;
  const annex=b.i===2721;
  for(let e=0;e<rec.body.length;e++){
    // The clipped CP boundaries coincide in reverse order here.
    if(annex ? e===1||e===2 : e===17||e===18)continue;
    const f=localFacade47({p:rec.body},e,builder,y);
    surveyedWall122(f,rec.profiles[e],annex?[]:openings[e]??[],e===4?pale:sand);
    f.face(0,f.L,-3,annex||e!==2 ? .88 : .38,.012,base);
    if(!annex){
      if(e===2)front(f);
      if(e===4)porch(f);
      if(e===7)f.box(.15,.43,2.85,3.25,.01,.093,trim);
    }
  }
  return pitchedRoof122(b,builder,y,key,tint,rec);
}
