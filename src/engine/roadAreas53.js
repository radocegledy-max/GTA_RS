// v53. Paved ground checked against the 2024 orthophoto.
import data from '../data/road-areas53.json' with {type:'json'};
import paved from '../data/paved-lots53.json' with {type:'json'};

// Closed OSM lines that are surfaces (a court, a yard, the asphalt circle),
// not ring roads. The ribbon along the outline is dropped and the outline
// is filled by the same apron code that draws turning areas.
export function applyRoadAreas53(osm){
  for(const {id,x,z} of data.areas){
    const road=osm.roads[id],p=road?.p;
    if(!p||p.length<4||road.area53||Math.hypot(p[0][0]-x,p[0][1]-z)>.5)continue;
    const [a,b]=p.at(-1);
    if(Math.hypot(p[0][0]-a,p[0][1]-b)>.5)continue;
    osm.roads[id]={...road,area53:true,apron:p.slice(0,-1)};
  }
}

// Same tuple as the lots in city.js: centre, size, rotation, material, tile, canopy.
export const lots53=paved.lots.map(({x,z,w,d,rot,surface})=>
  [x,z,w,d,rot,surface==='asphalt'?'roadPlain':'sidewalk',6.5,false]);
