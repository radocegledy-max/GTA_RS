import survey from '../data/photo-gates.json' with {type:'json'};

// Local gate order runs from the first point on the edge to its neighbour.
// Never override the separate Západ 4 scan, the court roof orientation or
// a neighbouring unit. Leave unmeasurable colours to the normal finish.
const byBuilding=new Map();
for(const [key,colors] of Object.entries(survey.colors)) {
  const [id,edge]=key.split('_').map(Number);
  if(!byBuilding.has(id))byBuilding.set(id,{});
  byBuilding.get(id)[edge]=colors;
}
export function preparePhotoGates(models) {
  for(const b of models) {
    if(b.c!=='garage'||b.west||b.square||b.surveyedComplex)continue;
    const valid=i=>b.p[i] && !(b.f?.[i]&1);
    const entries=survey.entries[b.i];
    if(entries?.every(valid)&&!b.garageSlope) {
      b.garageEntry=entries[0];
      if(entries.length>1)b.garageEntries=entries;
    }
    const colors=byBuilding.get(b.i);
    if(!colors)continue;
    for(const [edge,values] of Object.entries(colors)) {
      if(!valid(+edge))continue;
      const spans=survey.spans[b.i+'_'+edge];
      if(spans) {
        (b.photoGateSpans??={})[edge]=spans;
        (b.gateCounts??={})[edge]=spans.length;
      }
      (b.photoGates??={})[edge]=values;
    }
  }
}
