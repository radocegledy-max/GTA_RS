// Roofs and heights that three rounds of repairs left more than 2.5 m off
// the state airborne scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0, flown
// 2019–2020), checked on the 2024 orthophoto (Ortofotomozaika SR, GKÚ
// Bratislava, NLC). Continues roofFixes53.js, roofFixes54.js and
// handModels56.js; every entry of roof-fixes58.json belongs to one building
// and carries the numbers read on that building.
//   h      eave or flat roof above the street datum (yg + .14); the roof of
//          the building keeps its form and moves with the eave
//   q, b   parts of the roof or bodies with their own eave, as in
//          roof-fixes54.json
//   drop   flags of a hand renderer that drew the roof the scan contradicts
//   blank  no openings are invented above this height (the wall the scan
//          added is not documented by any photo); 0: none at all
//   lidar  n cells, fit and was: mean error in cm of the new and of the
//          former roof against the scan; eave and ridge above the datum
//   ortho  what the 2024 photo shows
// Regenerate with scripts/roofs58/make58.py.
import data from '../data/roof-fixes58.json' with {type:'json'};
import {applyRoofFix53} from './roofFixes53.js';
import {splitAerial} from './aerialBuildings.js';

export const roofFixes58=data.roofs;

export function useRoofFixes58(models){
  let count=0;
  for(const b of models){
    const f=data.roofs[b.i];
    if(!f||b.aerial||b.surveyWings||b.partOf!=null||!b.p||b.p.length<3)continue;
    count++;
    b.roofFix58=f;
    for(const key of f.drop??[])delete b[key];
    const was=b.h;
    const hand=f.blank!=null?{blankAbove:f.blank,layoutH:Math.min(was,f.blank||was)}:null;
    if(hand)b.hand56={...b.hand56,...hand};
    if(f.h!=null){
      const d=f.h-b.h;
      b.h=f.h;
      for(const key of ['surveyRidge','sectionEave','blockHeight'])if(Number.isFinite(b[key]))b[key]+=d;
      b.estimate={source:'aerial',h:b.h};
      b.calibrated=false;
    }
    if(f.q){applyRoofFix53(b,f);continue;}
    if(!f.b)continue;
    const photo=b.photoRoof;
    const bodies=f.b.map(q=>({p:q.p,e:q.e,h:q.q[0].y,...(q.m?{r:q.m,c:q.c}:{})}));
    splitAerial(b,bodies,(part,q)=>{
      const body=f.b[bodies.indexOf(q)];
      applyRoofFix53(part,{q:body.q});
      if(!body.m&&photo)part.photoRoof=photo;
      if(hand)part.hand56=hand;
      part.roofFix58=f;
    });
    const main=b.surveyWings.reduce((a,p)=>p.h>a.h?p:a);
    const top=Math.max(...b.surveyWings.map(p=>p.surveyRidge??p.h));
    Object.assign(b,{h:main.h,surveyRidge:top,rise:Math.max(0,top-main.h),rf:main.rf,
      estimate:{source:'aerial',h:main.h}});
  }
  return count;
}

// A roof mesh leaves the building loop early: pave its apron before.
export const apronFirst58=b=>!!(b.roofFix58&&b.roofMesh53);
