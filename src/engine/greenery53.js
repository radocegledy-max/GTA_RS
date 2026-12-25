// v53: per-tree corrections of the older tree lists (plaza, amphitheatre,
// rs-city-trees, sobotka-trees, rs-extra-trees) against the airborne lidar
// (DMP − DMR, ÚGKK SR) and the 2024 orthophoto (GKÚ, NLC).
// Every entry is a measurement of that one tree, see scripts/greenery53/.
// Key: the tree's original "x,z" in its list. Value 0: nothing taller than
// 2 m stands there. Otherwise [x, z, height, crown width factor].
import fixes from '../data/tree-fixes53.json' with {type:'json'};

const map=new Map(Object.entries(fixes.trees));

export function treeFix53(x,z){
  const f=map.get(x+','+z);
  return f===undefined ? null : f===0 ? [x,z,0,1] : f;
}
