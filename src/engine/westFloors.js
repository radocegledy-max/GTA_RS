import {prepareWestEntrances} from './westEntrances.js';

// Sídlisko Západ. The cadastral envelope includes the raised service level
// and, on some plans, the rooftop lift housings. Neither contributes a
// residential row. Heights below are the first residential sills relative
// to the renderer's wall base, from repeated dark bands in SRF1 sections.
// Footprints on the far side of the estate (944, 945) have different grids.
const eight={
  // first sill, approximate linear colour of the lower wall
  850:[4.66,[.38,.25,.24]], 853:[4.65,[.39,.33,.31]],
  854:[4.78,[.33,.25,.23]], 855:[4.39,[.40,.26,.23]],
  856:[4.58,[.40,.28,.25]], 927:[5.70,[.31,.24,.21]],
  928:[4.56,[.53,.39,.33]], 929:[4.56,[.57,.26,.21]],
  930:[5.12,[.45,.16,.13]], 931:[4.23,[.35,.34,.31]],
  932:[4.32,[.34,.40,.25]], 933:[5.13,[.43,.16,.11]],
  935:[5.25,[.45,.38,.28]], 936:[4.32,[.41,.33,.24]]
};

export function prepareWestFloors(models){
  // The Rybárska, Kollára, Bodona and Svobodu plans carry their own
  // surveyed sills, entrances and loggia stacks.
  prepareWestEntrances(models);
  for(const b of models){
    const row=eight[b.i];
    if(!row||!b.blockRoof)continue;
    const [sill,basement]=row;
    b.series={floors:8,pitch:2.8,sill,basement,family:'Sídlisko Západ'};
  }
}

// Where the LiDAR is obscured at street level, align smaller service
// windows to the visible columns. The narrower groups on Bodona have
// their own measured axes. Reserve all entrances and keep shafts blind.
export function serviceWindows(b,edge,ref,columns){
  if(b.series?.bartok78&&edge===14)return [];
  if(b.series?.rimava96)return ref.serviceLights??[];
  if(ref.cellar)return ref.cellar.map(x=>[x,.462]);
  const entrances=b.series.entrances?.filter(d=>d.edge===edge)??[];
  const result=[];
  for(const {x,width} of columns){
    const w=Math.min(width,1.56);
    if(entrances.some(d=>Math.abs(x-d.x)<w*.5+.76))continue;
    result.push([x,w]);
  }
  return result;
}
