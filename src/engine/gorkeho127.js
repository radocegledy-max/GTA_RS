import {Color} from 'three';
import sections from '../data/gorkeho127.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('e5d6c6'),plinth=rgb('8d7971'),metal=rgb('655d59');
const stone=rgb('918b86'),rust=rgb('864a41'),post=rgb('c3bbb2'),deep=rgb('5d3935');

// Gorkého 328/28. BU 1395802 crosses C 386/1 and 386/2. The old
// outline ends in the left window bay. GKÚ/NLC imagery confirms one
// continuous hip. The SRF1 returns give a distinct street fence, three
// shaded recesses and a stack near the west end of the ridge.
export function addGorkeho127(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),gorkeho127:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#e5d6c6',r:'roofTerra'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground127(b){
  if(b.i===rec.i&&b.gorkeho127&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}

// The fence obscures the sills. Approximate their height, frame
// sections and finishes. Leave the occluded rear corner undecorated.
const apertures={
  0:[[.74,1.52,2.77,3.17,.30,'oak'],[5.46,1.52,7.53,3.17,.32,'oak'],[10.18,1.52,12.16,3.17,.31,'oak']],
  2:[[1.02,1.53,2.29,3.14,.28,'oak'],[4.54,1.53,5.71,3.14,.29,'oak']]
};
export function renderGorkeho127(b,builder,baseY,key,roofTint,grid){
  if(!ground127(b))return false;
  for(let e=0;e<4;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],apertures[e]??[],pale);
    f.face(0,f.L,-3,.54,.008,plinth);
    if(e===0){
      f.box(3.35,4.71,7.16,9.37,-6.02,-5.51,stone);
      f.box(3.29,4.77,9.37,9.48,-6.07,-5.46,metal);
    }
  }
  const f=localFacade47({p:rec.fence},0,builder,baseY);
  grid.addPolygon(rec.fence);
  const pier=[.16,3.65,6.69,9.77,12.89,15.95];
  for(const u of pier){
    f.box(u-.139,u+.139,-1,2.37,-.26,-.011,stone);
    f.box(u-.145,u+.145,2.37,2.44,-.27,0,post);
  }
  for(let j=1;j<pier.length;j++){
    const l=pier[j-1]+.139,r=pier[j]-.139;
    if(j===5){
      const m=(l+r)/2;
      for(const [a,c] of [[l,m-.01],[m+.01,r]]){
        f.box(a,c,-.15,2.31,-.235,-.19,rust);
        f.box(a,c,2.26,2.31,-.24,-.184,deep);
        f.box(a,a+.048,-.15,2.31,-.24,-.184,deep);
        f.box(c-.048,c,-.15,2.31,-.24,-.184,deep);
      }
    }else{
      f.box(l,r,-1,.58,-.235,-.035,stone);
      f.box(l,r,.58,2.27,-.174,-.094,rust);
      f.box(l,r,2.27,2.31,-.19,-.078,deep);
    }
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
