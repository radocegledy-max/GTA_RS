import sections from '../data/small-roofs52.json' with {type:'json'};
import {renderHouseSection,housePitch62} from './houseSections.js';
import {roofBox} from './rimava.js';

// Registered SRF1 roof sections, clipped to the original cadastral polygons.
// Pitches facing away from the scanner are estimates constrained by ridges
// in the orthophoto. All heights are measured above the local street datum.
const fronts={
  4738:{
    3:[10.64,[
      [1.01,5.64,2.38,7.88],[3.86,5.64,6.32,7.91],
      [7.56,5.64,10.05,7.91],[11.27,5.64,13.21,7.91],
      [3.86,2.98,6.32,4.35],[7.56,2.98,10.05,4.35],[11.27,2.98,13.21,4.35]
    ],1.68,'SRF1']
  },
  4752:{
    3:[5.81,[],null,'SRF1'],
    0:[5.81,[[1.54,2.54,3.52,4.08]],null,'SRF1'],
    7:[5.81,[[3.41,2.54,5.22,4.09]],null,'SRF1'],
    8:[5.81,[[.69,2.54,2.77,4.09]],null,'SRF1']
  },
};
export function prepareSmallRoofs52(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || !['house','commercial'].includes(b.c) || b.zbgis || b.square ||
       (b.sectionEave && b.roof52!==s) || b.roof46 || b.roofMesh44 || b.roofMesh45 || b.airborneRoof ||
       b.ringHeights || b.ho?.length ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))continue;
    if(b.h!==s.h){
      b.h=s.h;
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    if(fronts[b.i])b.sectionWindows={...b.sectionWindows,...fronts[b.i]};
    b.sectionEave=b.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    if(s.material)b.r=s.material;
    b.roof52=s;
  }
}

// The projecting two-storey corner of Gorkého 308/7 has a pair of upper
// windows at 6.2–7.8 m. Both lower wings have a much lower wall head.
function upperWindows(b,base,builder){
  for(const [edge,u,w] of [[7,4.315,1.81],[8,1.73,2.08]]){
    const [x,z]=b.p[edge],[a,c]=b.p[edge+1],len=Math.hypot(a-x,c-z);
    const f={x,z,dx:(a-x)/len,dz:(c-z)/len};
    const box=(s,v,lo,hi,width,d,k)=>roofBox(builder,f,s,v,base+lo,base+hi,width,d,k);
    box(u,.04,6.14,7.85,w+.14,.12,'trimWhite');
    box(u,.112,6.21,7.78,w,.054,'winGlassModern');
    for(const sign of [-1,1])box(u+sign*w/6,.155,6.18,7.81,.06,.044,'trimWhite');
    box(u,.106,6.08,6.16,w+.23,.26,'trimWhite');
  }
}
export function renderSmallRoofs52(b,yTop,builder,key,rgb,walls,ironPool){
  if(!b.roof52 || !b.sectionEave)return false;
  if(b.i===4731&&b.roof52.steps86){
    const s=b.roof52,flat=s.steps86.flat;
    // Keep the red tiled street pitch. The white roofs and lower deck
    // are distinct on the orthophoto, and stop before the exposed stairs.
    const roof46={...s,t:s.t.slice(0,flat)};
    renderHouseSection({...b,c:'house',roof46},yTop,builder,key,rgb,walls,ironPool);
    const points=s.v.map(([x,z,y])=>[x,yTop+(y-s.h),z]);
    for(const [a,d,c]of s.t.slice(flat))housePitch62(builder,'roofFlatWhite',undefined,points[a],points[d],points[c]);
    return true;
  }
  if(b.i===4752)upperWindows(b,yTop-b.sectionEave,builder);
  // Only share the triangulation and gable closure pass. Storefronts and
  // collision polygons still come from each original model.
  return renderHouseSection({...b,c:'house',roof46:b.roof52},yTop,builder,key,rgb,walls,ironPool);
}
