// Fixed metric edges. See scripts/house_survey.py for acquisition and review.
import measured from '../data/house-openings.json' with {type:'json'};
import roofs from '../data/house-roof-review.json' with {type:'json'};

import roofs45 from '../data/house-review45.json' with {type:'json'};

const knownEntrances = new Set(Object.keys(measured)
  .filter(key=>measured[key][2]!=null)
  .map(key=>Number(key.split('_')[0])));

// undefined delegates to the original entrance plan. null keeps a surveyed
// wall clear and prevents a second inferred door on the same house.
export function houseEntry(b,edge) {
  if(b.c!=='house') return undefined;
  const wall=b.sectionWindows?.[edge] ?? measured[b.i+'_'+edge];
  if(wall) return wall[2];
  return knownEntrances.has(b.i) || b.sectionWindows && Object.values(b.sectionWindows).some(q=>q[2]!=null) ? null : undefined;
}

export function houseLayout(b,edge,length,groundAt) {
  if(b.c!=='house') return null;
  const wall=b.sectionWindows?.[edge] ?? measured[b.i+'_'+edge];
  if(!wall) return null;
  const [height,openings]=wall;
  // The roof review may raise the eave above the frame visible in a
  // street photo. Its window sills stay in metres. Only subsequent height
  // changes in the building editor rescale the measured architecture.
  const scale=b.h/(b.measuredEave47 ?? b.sectionEave ?? roofs45[b.i]?.h ?? roofs[b.i]?.h ?? height);
  const bays=[];
  for(const [left,bottom,right,top] of openings) {
    const l=Math.max(.14,left), r=Math.min(length-.14,right);
    if(r-l<.36) continue;
    const sill=Math.max(.4,groundAt((l+r)*.5)+.12,bottom*scale);
    const t=Math.min((b.top73??b.h)-.26,top*scale); // top73: a wall that runs up to a higher roof
    if(t-sill<.36) continue;
    if(bays.every(q=>Math.max(l-q.r,q.l-r,sill-q.t,q.b-t)>.095)) {
      bays.push({kind:'window',l,r,b:sill,t,source:'survey'});
    }
  }
  // An empty array describes a measured blank wall. No procedural fill.
  return bays;
}
