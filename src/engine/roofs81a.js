// v81: roofs whose form on the street views of 2026 is another one than the
// game drew: hips and half-hips that were gables, gables that were hips,
// flat roofs under a drawn pitch, low annexes under the roof of the house.
// Every entry of roofs81a.json belongs to one building and was looked at on
// the photograph, the airborne scan and the 2024 orthophoto:
//   q      parts of the roof in the form of roofs77.json; one part t:'f' alone
//          is a flat roof with its wall head at y
//   h      wall head above the street datum of the building; the eave of the
//          main body where a low annex shares the plan
//   keep 1 h is the head measured from the street under the eaves: the roof
//          crosses the wall higher and its slope runs on past it (eaves73)
//   p0,np  first corner and number of corners of the plan it was read on
//   ch     stacks [x, z, top, width, depth] in place of the former ones
//   floors storeys, where the former number does not fit under the wall head
//   form, was, now, n   as in roofs77.json (was/now against the scan in cm)
//   est 1  built or rebuilt after the scan: read on the photograph
//   src    what the photograph shows and where the numbers come from
// Windows stay where the new wall still covers them; the ones of a gable that
// is gone are left out. Regenerate with scripts/tvarA81/. Scan: DMP 1.0 /
// DMR 5.0, ÚGKK SR, CC BY 4.0, flown 2019-2020.
import stored from '../data/roofs81a.json' with {type:'json'};
import {over,under} from './roofs77.js';
import {roofAt67} from './roofFixes67.js';
import {snap} from './floors73.js';

const data=()=>globalThis.__roofs81a??stored;
export const roofs81a=stored.roofs;

// Flags of earlier renderers that would draw their own roof.
const dropped=['roof46','roofMesh44','roofMesh45','cloudRoof90','airborneRoof','garageGable','roofFix53','roofMesh53','garageSlope','westRise','aerialShift','roof53','aerialRoof','sectionEave','surveyRidge','rise'];

// Just after useRoofs77().
export function useRoofs81a(models){
  let count=0;
  for(const b of models){
    const f=data().roofs[b.i];
    if(!f||b.partOf!=null||b.surveyWings||!b.p||b.p.length!==f.np)continue;
    if(Math.hypot(b.p[0][0]-f.p0[0],b.p[0][1]-f.p0[1])>.02)continue;
    count++;
    cover(b,f);
  }
  return count;
}

export function cover(b,f){
  const flat=f.q.length===1&&f.q[0].t==='f',mesh=flat?null:over(f.q,b.p),old=b.roofFix67;
  for(const key of dropped)delete b[key];
  delete b.roofFix67;
  b.roof81a=f;
  if(f.floors)b.floors73=f.floors;
  if(Math.abs(b.h-f.h)>1e-6){
    // Measured openings stay in metres above the street.
    if(b.sectionWindows)b.measuredEave47=f.h;
    b.calibrated=false;
    b.h=f.h;
    b.estimate={source:'aerial',h:f.h};
  }
  if(flat){
    b.rf={m:'flat'};
    delete b.body73;delete b.attic73;
    return;
  }
  snap(b.p,mesh.v);
  const low=Math.min(...mesh.v.map(v=>v[2])),top=Math.max(...mesh.v.map(v=>v[2]));
  b.roofMesh53=mesh;
  b.rf={m:'hip',e:b.p};
  b.sectionEave=b.h;
  b.surveyRidge=top;
  b.rise=top-b.h;
  b.body73=b.h>low+.02;
  const ch=(f.ch??old?.ch)?.map(([x,z,y,w,d])=>[x,z,Math.max(y,(roofAt67({q:f.q},x,z)||0)+.45),w,d]);
  const gw=old?.gw?.filter(o=>under(b,mesh,o));
  b.roofFix67={q:f.q,...f.keep&&{keep:1},...ch?.length&&{ch},...gw?.length&&{gw},...old?.wt&&{wt:old.wt}};
  if(b.attic73)b.attic73=b.attic73.filter(o=>under(b,mesh,o));
}
