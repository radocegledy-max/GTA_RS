import {applyFrontSurvey} from './squareElevations.js';
import roofSections from '../data/roof-sections.json' with {type:'json'};
import ridges from '../data/ridge-survey.json' with {type:'json'};
import eaves from '../data/eave-survey.json' with {type:'json'};
import photoEaves from '../data/rs-photo-eaves.json' with { type: 'json' };

// ZBGIS heights refer to the top of construction measured from the lowest
// ground point. Only apply them where geometry and measurement agree.
function roofRise(b) {
  const roof=b.rf ?? {};
  if (roof.m === 'mansard' && roof.k?.length) return Math.min(2.4, Math.max(1.05, (roof.d || 1.2) * 1.18));
  if (roof.m !== 'hip') return b.c==='garage' ? .08 : .42;
  const pts=roof.e || b.p;
  let length=0, tx=1, tz=0;
  pts.forEach(([x,z],i) => {
    const [a,c]=pts[(i+1)%pts.length];
    const d=Math.hypot(a-x,c-z);
    if (d>length) { length=d; tx=(a-x)/d; tz=(c-z)/d; }
  });
  const span=(dx,dz)=>{
    const coords=pts.map(([x,z])=>x*dx+z*dz);
    return Math.max(...coords)-Math.min(...coords);
  };
  return Math.min(3.2, Math.max(1.45, Math.min(span(tx,tz),span(-tz,tx))*.24));
}

// Reviewed after counting SRF1 returns in metre cells >60 cm inside the
// footprint. The game has a single roof per ID. Match the main roof rather
// than extending the tallest tower to every wing. Values are street-relative.
// For a BU top, subtract yg-y0 and the model rise. Scan-only flat surfaces
// are the median of the observed roof minus the cap thickness (8 cm).
const reviewedSections = {
  // Swimming pool: 562 of 800 interior cells around the 8.1 m roof.
  908: { h: 8.02, source: 'scan' },
  // Long hall: the main slope ends at 6.9 m, with a higher end bay.
  // Inset the actual footprint 3.2 m to keep the notches at both ends.
  1123: { h: 4.6, source: 'scan', crest: 6.9, deck: [
    [-1174.61,411.21],[-1138.95,444.36],[-1138.87,444.29],[-1113.80,467.20],
    [-1114.39,467.99],[-1106.09,475.51],[-1104.74,474.07],[-1173.75,410.30],
  ] },
  // Median 8.9 m in 323 cells on the main 9 m public-service building.
  1278: { h: 8.24, source: 'peak', ref: 'E95B61F3-913B-4A9B-807D-5C6C6CF212FA' },
  // Three classroom wings have a repeatable 9.7 m top above street level.
  1280: { h: 9.62, source: 'scan' },
  // Two adjoining footprints cover the same 21 m housing block. Preserve
  // a common absolute ridge. The 70th cell percentiles are 20.1 and 20.5 m.
  2230: { h: 18.44, source: 'bu_group', ref: 'F2BBBAD2-BFBD-4401-BE2E-42BC6E6B771C' },
  2232: { h: 18.48, source: 'bu_group', ref: 'F2BBBAD2-BFBD-4401-BE2E-42BC6E6B771C' },
  // Two 12 m office wings cover 69% of this plan. Do not copy the 21 m
  // centre tower across the entire building. Cell median 10.8 m.
  4083: { h: 10.71, flat: true, source: 'bu_group', ref: '5E04A640-77D1-4345-81B6-EC9AC60D49DB',
    refs: ['5E04A640-77D1-4345-81B6-EC9AC60D49DB','DA797D02-CF8E-4D5B-AA50-5F9BB2BF7E36'] },
  // Both 16 m records agree. The upper decile begins at 16.2 m.
  4709: { h: 13.10, source: 'bu_group', ref: '5687DAED-E7B6-4275-BB2B-197ED955A2C0',
    refs: ['5687DAED-E7B6-4275-BB2B-197ED955A2C0','9B4E116E-421F-413D-9740-B063A3085E5F'] },
  // School: the main 20 m roof covers 67% of the plan. Its 744 interior
  // cells have a median of 18.8 m. The 13 m annex is a separate BU.
  4801: { h: 17.07, source: 'peak', ref: '63306213-74EA-4CA4-9BEE-BBE6EAD226AA' },
};

// Only sections with support from registered SRF1 returns are present.
// Keep the full measured links and the inferred secondary links distinct.
function applyRoofSections(models) {
  for (const b of models) {
    const section = roofSections[b.i] ?? reviewedSections[b.i];
    if (!section || !b.rf || b.i === 2182) continue;
    if (section.block) {
      b.c = 'cinziak';
      b.use = 'residential';
    }
    if (b.zbgis) continue;
    if (section.h && !b.estimate && (!b.calibrated || section.flat)) {
      // The eave of a flat block is below its parapet. Keep the official
      // top unchanged when replacing an inferred factory roof.
      b.h = section.h;
      if (!b.calibrated) {
        b.estimate = { h: section.h, source: section.source };
        if (section.ref) b.estimate.ref = section.ref;
        if (section.refs) b.estimate.refs = section.refs;
      }
      if (section.flat) {
        b.rf = { m: 'flat' };
        delete b.rise;
        delete b.surveyRidge;
      } else if (section.crest) {
        if (b.rf.m === 'flat') {
          b.rf = section.deck ? { m: 'mansard', e: b.p } : { m: 'hip', e: b.p };
        }
        b.surveyRidge = section.crest;
        b.rise = Math.round((section.crest - section.h) * 100) / 100;
      }
    }
    // Changing only the upper ring keeps every measured wall and cornice.
    if (section.deck && b.rf.m === 'mansard' && b.surveyRidge) {
      b.rf = { ...b.rf, k: [[section.deck, []]] };
    }
  }
}

export function useMeasuredHeights(models,survey,facades,estimates={}) {
  const observed=new Set(Object.keys(facades||{}).map(k=>Number(k.split('_')[0])));
  for(const b of models) {
    b.referenceHeight??=b.h;
    b.use=survey[b.i]?.use;
    const bu=survey[b.i];
    if(bu?.iou>=.70 && bu.use==='residential' && bu.h>=15 && b.c==='commercial') b.c='cinziak';
    if (b.zbgis) continue;
    // Manually reviewed rooflines of the new panoramas. The assumed camera
    // height is 1.9 m. Keep these out of the measured ZBGIS data.
    const eave=photoEaves[b.i];
    const info=eave && observed.has(b.i) ? {h:eave,source:'photo'} : eaves[b.i] ?? estimates[b.i];
    if (info && Number.isFinite(info.h) && info.h >= 1 && info.h <= 100 && !b.calibrated) {
      // At the two gables on 2972, use the upper measured break (5.03 m)
      // for a common cornice shared by the two intersecting ridges.
      b.estimate=b.i===2972 ? {h:5,source:'wall'} : info;
      b.h=b.estimate.h;
      const peak=survey[b.i];
      if (peak?.iou>=.75 && ['hip','mansard'].includes(b.rf?.m)) {
        const rise=peak.h-Math.max(0,b.yg-b.y0)-b.h;
        if (rise>=.65 && rise<=4.2) b.rise=rise;
      }
      continue;
    }
    // A second pass must not promote a secondary estimate to a direct link.
    if (b.estimate && roofSections[b.i]?.h) continue;
    const m=survey[b.i];
    if (!m || b.c==='canopy' || !Number.isFinite(b.yg)) continue;
    // In blocks with the same plan and number of floors, partial scan
    // returns can stop several storeys below the highest occupied floor.
    const block=m.use==='residential' && m.h>=16 && (b.c==='cinziak'||b.c==='tower');
    if(m.iou < (block?.7:.75))continue;
    const peak=m.h-Math.max(0,b.yg-b.y0);
    // A tall default hip on a 2–4 m outbuilding can leave no usable wall.
    // Use a low parapet if the measured total rules that roof out.
    if (m.iou>=.8 && m.h<=4 && peak>=1.8 && peak-roofRise(b)<2.1 &&
        !ridges[b.i] && b.c!=='garage') b.rf={m:'flat'};
    const h=peak-roofRise(b);
    // Original atlas proportions do not constrain the new geometry.
    const delta=Math.abs(b.h-h);
    if (h<1.38 || h>60 || (delta>Math.max(2,b.h*.55) && m.iou<.8 && !block)) continue;
    b.h=Math.round(h*100)/100;
    b.calibrated=true;
  }
  for(const b of models) {
    // Already fitted against both slopes on a previous call.
    if (b.surveyRidge && b.surveyRidge === roofSections[b.i]?.crest) continue;
    const top=ridges[b.i];
    if(!top || b.zbgis || !['hip','mansard'].includes(b.rf?.m))continue;
    const rise=top-b.h;
    if(rise<.75 || rise>5.4)continue;
    b.rise=Math.round(rise*100)/100;
    b.surveyRidge=top;
  }
  applyRoofSections(models);
  applyFrontSurvey(models);
}
