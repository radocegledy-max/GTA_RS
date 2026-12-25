// v54. Mapped walks that lay on fences confirmed by the airborne lidar,
// replaced by the measured pieces from scripts/roads54/walk_fits54.py.
import data from '../data/walk-fits54.json' with {type:'json'};

export function walkFits54(walks){
  if(!walks?.length)return walks;
  const byWay=new Map();
  for(const fit of data.walks){
    if(!byWay.has(fit.sourceWay))byWay.set(fit.sourceWay,[]);
    byWay.get(fit.sourceWay).push(fit);
  }
  const out=[];
  for(const walk of walks){
    // The first point ties the entry to the geometry it was measured on.
    const fit=byWay.get(walk.sourceWay)?.find(f=>Math.hypot(walk.p[0][0]-f.x,walk.p[0][1]-f.z)<.05);
    if(!fit){out.push(walk);continue;}
    for(const piece of fit.pieces)out.push({...walk,p:piece.p,width:piece.width,fit54:true});
  }
  return out;
}
