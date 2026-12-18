import roofs from '../data/house-review45.json' with {type:'json'};

// Individually reviewed cross sections of registered SRF1 returns. The
// photographed wall is retained wherever a street measurement exists.
// The fitted offsets are above the building datum, not the DEM per vertex.
export function prepareHouseReview45(models){
  for(const b of models){
    const r=roofs[b.i];
    if(!r || b.c!=='house' || b.zbgis || b.square || b.sectionEave || b.airborneRoof ||
       b.roofMesh44 || b.ringHeights || b.ho?.length || !['hip','mansard'].includes(b.rf?.m) ||
       b.rf.e?.length!==r.edges || b.p.length!==r.edges)continue;
    if(r.mesh){
      b.rf={...b.rf,m:'mansard'};
      b.roofMesh45=r.mesh;
    }else{
      b.rf={m:'mansard',e:b.rf.e,k:r.decks.map(ring=>[ring,[]])};
    }
    if(r.h!==b.h){
      b.h=r.h;
      b.calibrated=false;
      b.estimate={source:'scan',h:r.h};
    }
    b.rise=Math.round((r.crest-r.h)*100)/100;
    b.surveyRidge=r.crest;
  }
}
