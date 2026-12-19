import sections from '../data/cloud-roofs90.json' with {type:'json'};
import {renderHouseSection} from './houseSections.js';

// Roof sections fitted strictly to registered SRF1 LiDAR returns
// (public/scan-tiles/), clipped to the exact cadastral footprints
// (symDiff < 0.0001 m², median vertical error < 12 cm on raw returns).
export function prepareCloudRoofs90(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || b.zbgis || b.square ||
       (b.sectionEave && b.cloudRoof90!==s) || b.roof46 || b.roofMesh44 ||
       b.roofMesh45 || b.airborneRoof || b.surveyedComplex || b.west ||
       b.ringHeights || b.ho?.length ||
       (Math.abs(b.h-s.previous)>1e-4 && !(b.cloudRoof90===s && b.h===s.h)) ||
       b.p.length!==s.ring.length ||
       !b.p.every(([x,z],i)=>Math.hypot(s.ring[i][0]-x,s.ring[i][1]-z)<.00001))continue;
    b.h=s.h;
    b.estimate={source:'scan',h:s.h};
    b.calibrated=false;
    b.sectionEave=s.h;
    b.rf=s.crest-s.h<.05 ? {m:'flat'} : {m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=+(s.crest-s.h).toFixed(4);
    if(s.mat)b.r=s.mat;
    b.cloudRoof90=s;
  }
}

export function renderCloudRoof90(b,yTop,builder,key,rgb,walls,ironPool){
  if(!b.cloudRoof90 || !b.sectionEave)return false;
  return renderHouseSection({...b,c:'house',roof46:b.cloudRoof90},yTop,builder,key,rgb,walls,ironPool);
}
