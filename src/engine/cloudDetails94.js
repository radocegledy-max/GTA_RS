import {roofBox} from './rimava.js';

// Registered SRF1, local plan frames (x,z,dx,dz), dimensions in metres.
// Each row is centre U/V, width, depth, embedded base and observed cap.
// Widths and finishes are approximate at the 22 cm scan resolution.
// The pole along the edge of 1199 and diagonal wire at 1414 are omitted.
const fittings={
  13:{crest:5.879256,frame:[-767.425,1423.525,.85716730,-.51503807],
    stacks:[[1.24,-1.16,.50,.69,4.87,6.25]]},
  1199:{crest:10.341794,frame:[-1318.65555556,394.35555556,.71933980,.69465837],
    stacks:[[-5.28,2.93,.53,.60,8.84,10.69],[-5.14,-.12,.55,.55,8.78,10.69],
      [.06,-2.52,.38,.50,6.63,8.49]]},
  1414:{crest:8.965106,frame:[-1050.3,798.96666667,.88294759,.46947156],
    stacks:[[-5,-.49,.53,.48,6.95,8.52],[-6.23,-4.71,.56,.47,7.53,8.96],
      [-1.68,-3.82,.38,.32,8.37,9.25],[.03,-2.98,.49,.50,8.41,9.40]]},
};

export function cloudDetails94(b,builder,top){
  const m=fittings[b.i],s=b.cloudRoof90;
  if(!m||b.c!=='house'||s?.crest!==m.crest||b.h!==s.h||b.sectionEave!==s.h||
     b.surveyRidge!==s.crest||b.rf?.m!=='hip'||b.p?.length!==s.ring.length||
     !s.ring.every(([x,z],j)=>b.p[j][0]===x&&b.p[j][1]===z))return false;
  const [x,z,dx,dz]=m.frame,frame={x,z,dx,dz},base=top-s.h;
  for(const [u,v,w,d,lo,hi] of m.stacks){
    roofBox(builder,frame,u,v,base+lo,base+hi-.07,w,d,'plasterClean',[.36,.32,.30]);
    roofBox(builder,frame,u,v,base+hi-.07,base+hi,w+.08,d+.08,'anthraciteMetal',[.10,.10,.11]);
  }
  if(b.i===1199){
    builder.antennaPass?.(true);
    roofBox(builder,frame,-5.07,1.48,base+10.20,base+11.48,.078,.078,'anthraciteMetal');
    builder.antennaPass?.(false);
  }
  if(b.i===1414&&!(b.f?.[8]&1)){
    // 1414_8: red soffit (median sRGB 146,25,43) projects in front of
    // the existing recessed window. Pink fascia returns at V=0.42 m.
    const [x,z]=b.p[8],[endX,endZ]=b.p[9],L=Math.hypot(endX-x,endZ-z);
    const edge={x,z,dx:(endX-x)/L,dz:(endZ-z)/L};
    roofBox(builder,edge,L/2,.21,base+3.40,base+3.52,L-.04,.46,'plasterClean',[.29,.010,.024]);
    roofBox(builder,edge,L/2,.20,base+3.52,base+3.77,L-.08,.44,'plasterClean',[.75,.41,.49]);
  }
  return true;
}
