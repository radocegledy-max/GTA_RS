import fucikova from '../data/fucikova67.json' with {type:'json'};
import sections from '../data/house-sections46.json' with {type:'json'};

// Street-facing and courtyard wings measured separately in SRF1.
// Absolute plan coordinates are tied to the source polygon. Leave earlier
// bespoke meshes, calibrated wall levels and subsequent local edits intact.
export function prepareHouseSections46(models){
  for(const b of models){
    const s=b.i===2937?fucikova:sections[b.i];
    if(b.i===2937 && (b.roof46 || b.sectionWindows || b.west || b.surveyRidge!==7.1 ||
       b.rf?.m!=='mansard' || b.p.some(([x,z],i)=>x!==s.v[i]?.[0]||z!==s.v[i]?.[1])))continue;
    if(!s || b.c!=='house' || b.zbgis || b.square || b.sectionEave || b.airborneRoof ||
       b.roofMesh44 || b.roofMesh45 || b.ringHeights || b.ho?.length ||
       !['hip','mansard'].includes(b.rf?.m) || b.p.length!==s.edges ||
       Math.abs(b.h-s.previous[0])>.01 ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002)))continue;
    if(s.h!==b.h){
      b.h=s.h;
      b.calibrated=false;
      b.estimate={source:'scan',h:s.h};
    }
    b.sectionEave=s.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.h;
    b.roof46=s;
  }
}
