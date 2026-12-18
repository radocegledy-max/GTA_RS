import paths from '../data/rs-paths.json' with {type:'json'};

// Install after the western road import and road fits. Never append to the
// shared Sobôtka walks array: other consumers may use that snapshot again.
export function addRsPaths(osm) {
  if (osm.walks?.some(w=>w.sourceWay===paths.walks[0].sourceWay)) return osm;
  for (const {id,sourceWay,separate} of paths.roadSources) {
    const road=osm.roads[id];
    // Mapped crossings supersede automatically placed zebra stripes.
    osm.roads[id]={...road,sourceWay,...(separate?{sidewalk:false}:{})};
  }
  osm.roads.push(...paths.roads);
  osm.walks=[...(osm.walks??[]),...paths.walks];
  return osm;
}
