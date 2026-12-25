// v53: glazing of the windows that wall-infill adds to unsurveyed walls.
// v50 gave every infilled wall of a commercial, industrial, civic or hall
// building display (shop) glass, also on upper floors and on buildings
// whose surveyed walls carry ordinary windows only. The list holds one
// entry per building, counted on that building's own surveyed walls:
// [ground floor ordinary, upper floors ordinary, then the counts it was
// read from: ground windows, ground displays, upper windows, upper displays].
// Buildings with no surveyed pane at all are not listed and stay as they were.
import glass from '../data/infill-glass53.json' with {type:'json'};

export const UPPER53=3.3;
export function infillGlass53(b,fallback,ordinary){
  const f=glass[b.i];
  if(!f||fallback===ordinary)return fallback;
  return y=>(y>UPPER53?f[1]:f[0])?ordinary:fallback;
}
