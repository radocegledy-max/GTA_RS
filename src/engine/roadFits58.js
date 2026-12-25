// v58. Service and residential roads whose axis or carriageway width could be
// read off the 2024 orthophoto (src/data/road-fits58.json, one measured entry
// per road). Runs after the older fits; junction nodes stay where they were.
import data from '../data/road-fits58.json' with {type:'json'};

export function applyRoadFits58(osm){
  for(const {id,x,z,p,width} of data.roads){
    const road=osm.roads[id],first=(road?.sourceP??road?.p)?.[0];
    if(!road||road.fit58||!first||Math.hypot(first[0]-x,first[1]-z)>.5)continue;
    osm.roads[id]={...road,fit58:true,sourceP:road.sourceP??road.p,p:p??road.p,
      ...(width?{width}:{})};
  }
}
