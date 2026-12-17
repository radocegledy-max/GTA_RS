// ZBGIS heights refer to the top of construction measured from the lowest
// ground point. Only apply them where geometry and measurement agree.
function roofRise(b) {
  const roof=b.rf ?? {};
  if (roof.m === 'mansard' && roof.k?.length) return Math.min(2.4, Math.max(1.05, (roof.d || 1.2) * 1.18));
  if (roof.m !== 'hip') return .42;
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
export function useMeasuredHeights(models,survey,facades) {
  const observed=new Set(Object.keys(facades||{}).map(k=>Number(k.split('_')[0])));
  for(const b of models) {
    const m=survey[b.i];
    if (!m || m.iou<.75 || b.c==='canopy' || !Number.isFinite(b.yg)) continue;
    const h=m.h-roofRise(b)-Math.max(0,b.yg-b.y0);
    // Keep scanned facade proportions if the other source differs substantially.
    const delta=Math.abs(b.h-h);
    if (h<2.5 || h>60 || delta>Math.max(2,b.h*.55) || (observed.has(b.i) && delta>1.1)) continue;
    b.h=Math.round(h*100)/100;
    b.calibrated=true;
  }
}
