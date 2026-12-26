// v81: buildings whose roof on the owner's street views of 2026 is of another
// kind than the one drawn. Every entry of roofs81b.json belongs to one building
// that was looked at on the photograph, the airborne scan and the orthophoto:
//   q     parts of the roof in the form of roof-fixes53.json (as in roofs77.js)
//   h     wall head, where the storeys were wrong too; without it the head stays
//   flat  a level roof at h instead of the pitched one
//   b     the building is several bodies of their own height, as in
//         roof-fixes54.json: p ring, e plan edge of each side (-1 a cut), q roof
//   nod   the photograph shows no front door where the game would put one
//   p0,np first corner and number of corners of the plan it was fitted on
//   form  what the parts make together
//   was,now  median, 90th percentile and capped mean distance to the scan in cm
//   est   what was read off the photograph and not off the scan
//   src   evidence
// Regenerate with scripts/tvarB81/. Scan: DMP 1.0 / DMR 5.0, ÚGKK SR,
// CC BY 4.0, flown 2019-2020.
import stored from '../data/roofs81b.json' with {type:'json'};
import {applyRoofFix53} from './roofFixes53.js';
import {splitAerial} from './aerialBuildings.js';
import {cover,dropped} from './roofs77.js';

export const roofs81b=stored.roofs;
const data=()=>globalThis.__roofs81b??stored;
const older=[...dropped,'roofMesh53','roofFix67','attic73','body73','surveyRidge','sectionEave','rise'];

// Just after useRoofs77(); a start-up step, so a bare model keeps its roof.
export function useRoofs81b(models){
  let count=0;
  for(const b of models){
    const f=data().roofs[b.i];
    if(!f||b.partOf!=null||!b.p||b.p.length!==f.np)continue;
    if(Math.hypot(b.p[0][0]-f.p0[0],b.p[0][1]-f.p0[1])>.02)continue;
    count++;
    if(f.b)bodies(b,f);
    else if(f.flat)level(b,f);
    else for(const part of b.surveyWings??[b])cover(part,f);
    b.roof81b=f;
  }
  return count;
}

function level(b,f){
  const {calibrated,estimate}=b;
  for(const key of older)delete b[key];
  applyRoofFix53(b,{q:[{t:'f',o:b.p[0],y:f.h}]});
  if(calibrated===undefined)delete b.calibrated;else b.calibrated=calibrated;
  b.estimate={...estimate,h:f.h};
}

function bodies(b,f){
  const photo=b.photoRoof,own=f.b.map(q=>({p:q.p,e:q.e,h:q.q[0].y}));
  for(const key of older)delete b[key];
  splitAerial(b,own,(part,q)=>{
    applyRoofFix53(part,{q:f.b[own.indexOf(q)].q});
    if(photo)part.photoRoof=photo;
    if(f.nod)part.noEntry=true;
  });
  const main=b.surveyWings.reduce((a,p)=>p.h>a.h?p:a);
  Object.assign(b,{h:main.h,rf:main.rf,estimate:{source:'aerial',h:main.h}});
}
