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
    const top=ridges[b.i];
    if(!top || b.zbgis || !['hip','mansard'].includes(b.rf?.m))continue;
    const rise=top-b.h;
    if(rise<.75 || rise>5.4)continue;
    b.rise=Math.round(rise*100)/100;
    b.surveyRidge=top;
  }
}
