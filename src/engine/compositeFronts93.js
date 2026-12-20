import sedliacka from '../data/sedliacka93.json' with {type:'json'};

// Street elevations recovered from the Colab projection cache. The photos
// stop at 3.80 m. The upper window heads on Sedliacka come from the SRF1
// wall section alone. Horizontal offsets stay on the original BU outline.
export const compositeFronts93={
  '829_6':{
    plan:[-916.4,269.4,-910.3,261.3],h:5.07,
    plaster:'cfc6a9',plinth:'918273',trim:'514239',line:1.13,
    windows:[[2.51,2.14,4.54,3.64,.5],[7.77,2.14,9.78,3.64,.5],
      [2.77,.42,4.39,.89],[8.25,.42,9.79,.89]],
    reveals:[[.39,'89947e','89947e'],[.41,'89947e','89947e'],
      [.33,'918273','918273'],[.29,'918273','918273']]
  },
  '1064_0':{
    plan:[-1131.4,251,-1136.6,261.6],h:5.47,
    plaster:'686a50',plinth:'493f3b',trim:'403337',line:.39,
    windows:[[1.96,.90,3.96,1.88],[6.54,.90,8.52,1.88],
      [1.97,3.47,3.98,4.75],[6.58,3.47,8.54,4.75]],
    reveals:[[.36,'635350','635350'],[.35,'635350','635350'],
      [.43,'635350','635350'],[.41,'635350','635350']]
  }
};

// Sedliacka 1130/5. Three visible hip slopes and the smaller projection
// above the first bay are fitted to the registered cloud. The far hip is
// interpolated between terminal returns on either side of the rear seam.
// Its interior is hidden in the street survey. No rear openings are added.
export function prepareSedliacka93(b){
  const s=sedliacka;
  if(b.i!==1064 || b.c!=='house' || b.west || b.zbgis || b.square ||
     b.h!==s.previous || b.rf?.m!=='mansard' || b.sectionEave || b.roof46 ||
     b.ringHeights || b.ho?.length || b.airborneRoof || b.p?.length!==s.ring.length ||
     !b.p.every(([x,z],j)=>s.ring[j][0]===x && s.ring[j][1]===z))return;
  b.h=b.sectionEave=s.h;
  b.estimate={source:'scan',h:s.h};
  b.calibrated=false;
  b.rf={m:'hip',e:b.p};
  b.surveyRidge=s.crest;
  b.rise=+(s.crest-s.h).toFixed(4);
  b.roof46=s;
}
