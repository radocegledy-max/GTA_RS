import sections from '../data/commercial-roofs.json' with {type:'json'};

// Local visual fits to the registered cloud. Preserve the source building
// record, its ground reference and the original perimeter. The roof builder
// triangulates the space between the eave and each upper outline.
export function prepareCommercialRoofs(models) {
  for (const b of models) {
    const roof=sections[b.i];
    if (!roof || (b.c!=='commercial' && b.c!=='historic') ||
        b.centreRoof49 || b.services49 || b.centreRoof48 || b.services48 || b.retail47 || b.bartok46 || b.publicRoof46 || b.zbgis || b.square || b.ho?.length || !b.rf) continue;
    if (b.surveyRidge && b.estimate?.source==='scan') continue;
    b.h=roof.h;
    b.calibrated=false;
    b.estimate={h:b.h,source:'scan'};
    if (roof.crest) {
      b.rf={m:'mansard',e:b.p,k:roof.rings.map(points=>[points,[]])};
      b.surveyRidge=roof.crest;
      b.rise=Math.round((roof.crest-b.h)*100)/100;
      if (roof.material) b.r=roof.material;
    } else {
      b.rf={m:'flat'};
      b.r='roofFlatWhite';
      delete b.rise;
      delete b.surveyRidge;
    }
  }
}
