import sections from '../data/house-sections52.json' with {type:'json'};

// SRF1 roof planes checked against the orthophoto. The constant eaves are
// retained on the ten core houses. Measured hips and the crossing wings
// of #70 and #5014 use the same roof renderer as the previous sections.
export function prepareHouseSections52(models){
  for(const b of models){
    if(b.c!=='house'||b.roof46||b.sectionEave||b.airborneRoof||b.roofMesh44||
       b.roofMesh45||b.ho?.length||b.ringHeights||!['hip','mansard'].includes(b.rf?.m))continue;
    if(b.i===6385){
      // Sobôtka: two passes disagree in altitude but not in slope.
      // Fits of .72 and .74 m/m with 423 and 262 supporting returns.
      // Keep the BU crest (8 m from the low datum), entrance and dormers.
      if(b.west!=='bu/C16CC3D4-457C-419D-B5AB-6F8A457EEED4'||b.h!==5.5||
         b.rise!=null||b.westRise!=null||!b.calibrated||b.p.length!==4)continue;
      const [[x,z],[u,v]]=b.p,span=Math.hypot(u-x,v-z);
      if(Math.abs(span-7.9)>.01)continue;
      b.rise=Math.round(.73*span/2*100)/100;
      b.h=Number((7.40-b.rise).toFixed(2));
      continue;
    }
    const s=sections[b.i];
    if(!s || b.zbgis || b.square || b.p.length!==s.edges ||
       Math.abs(b.h-s.h)>.001 ||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00002)))continue;
    b.sectionEave=s.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.h;
    b.roof46=s;
  }
}
