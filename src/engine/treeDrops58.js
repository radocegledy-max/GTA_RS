// v58. Airborne-scan "trees" that are street-lamp poles (one checked entry per
// tree in src/data/tree-drops58.json). They are left out of the scanned trees.
import data from '../data/tree-drops58.json' with {type:'json'};

const keys=new Set(data.trees.map(t=>Math.round(t.x*10)+','+Math.round(t.z*10)));
// x, z in decimetres, as stored in aerial-trees.json
export const dropped58=(xdm,zdm)=>keys.has(xdm+','+zdm);
