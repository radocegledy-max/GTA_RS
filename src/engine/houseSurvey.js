// Fixed metric edges. See scripts/house_survey.py for acquisition and review.
import measured from '../data/house-openings.json' with {type:'json'};

const knownEntrances = new Set(Object.keys(measured)
  .filter(key=>measured[key][2]!=null)
  .map(key=>Number(key.split('_')[0])));

// undefined delegates to the original entrance plan. null keeps a surveyed
// wall clear and prevents a second inferred door on the same house.
export function houseEntry(b,edge) {
  if(b.c!=='house') return undefined;
  const wall=measured[b.i+'_'+edge];
  if(wall) return wall[2];
  return knownEntrances.has(b.i) ? null : undefined;
}

export function houseLayout(b,edge,length,groundAt) {
  if(b.c!=='house') return null;
  const wall=measured[b.i+'_'+edge];
  if(!wall) return null;
  const [height,openings]=wall;
  const scale=b.h/height;
  const bays=[];
  for(const [left,bottom,right,top] of openings) {
    const l=Math.max(.14,left), r=Math.min(length-.14,right);
    if(r-l<.36) continue;
    const sill=Math.max(.4,groundAt((l+r)*.5)+.12,bottom*scale);
    const t=Math.min(b.h-.26,top*scale);
    if(t-sill<.36) continue;
    if(bays.every(q=>Math.max(l-q.r,q.l-r,sill-q.t,q.b-t)>.095)) {
      bays.push({kind:'window',l,r,b:sill,t,source:'survey'});
    }
  }
  // An empty array describes a measured blank wall. No procedural fill.
  return bays;
}
