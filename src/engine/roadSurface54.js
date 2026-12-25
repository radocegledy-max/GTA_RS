// v54. Carriageway surface read road by road from the 2024 orthophoto
// (scripts/roads54/road_surfaces54.py): asphalt stays as it was, concrete
// panels and pale paving are drawn light, unbound tracks as gravel or earth.
import {MeshStandardMaterial} from 'three';
import data from '../data/road-surfaces54.json' with {type:'json'};

const KEYS={light:'roadLight54',gravel:'roadGravel54',earth:'roadEarth54'};
// Factors above 1: the shared asphalt texture is dark, and these surfaces
// measure 1.3-1.5 times brighter than asphalt on the photo.
const COLORS={roadLight54:[1.55,1.56,1.47],roadGravel54:[1.32,1.28,1.14],roadEarth54:[1.3,1.16,.92]};

function ensure(mats){
  for(const [key,color] of Object.entries(COLORS)){
    if(mats[key])continue;
    mats[key]=new MeshStandardMaterial({roughness:key==='roadLight54'?.9:.98,
      map:mats.roadPlain?.map??null,normalMap:mats.roadPlain?.normalMap??null});
    mats[key].color.setRGB(...color);
  }
}

// Returns a function: metres along the road -> material key, or null when
// the road is plain asphalt (or was measured on another geometry).
export function roadSurface54(mats,roadIdx,road){
  const entry=data.roads[roadIdx];
  if(!entry||!road?.p?.length||Math.hypot(road.p[0][0]-entry.x,road.p[0][1]-entry.z)>.5)return null;
  const base=KEYS[entry.surface]||null,runs=(entry.runs||[]).filter(r=>r[2]==='asphalt'||KEYS[r[2]]);
  if(!base&&!runs.length)return null;
  ensure(mats);
  return s=>{
    for(const [a,b,surface] of runs)if(s>=a&&s<=b)return KEYS[surface]||'roadPlain';
    return base||'roadPlain';
  };
}
