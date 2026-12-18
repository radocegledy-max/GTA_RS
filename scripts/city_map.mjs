// Vector snapshot for the three standalone and online map viewers. Preserve
// the original OSM extract for importers and historical geometry checks.
import {readFileSync,writeFileSync} from 'node:fs';
import {addRsPaths} from '../src/engine/rsPaths.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {applyRoadFits} from '../src/engine/roadFits.js';
import west from '../src/data/sobotka-roads.json' with {type:'json'};

const path=name=>new URL('../public/data/'+name+'.json',import.meta.url);
const read=name=>JSON.parse(readFileSync(path(name)));
const osm=read('rimavska-sobota-osm');
const {origin,roads,parks,waterAreas,waterways,railways}=osm;
for(const {id,p} of west.adjustments)roads[id].p=p;
roads.push(...west.roads);
waterways.push(...west.waterways);
applyRoadFits(osm);
osm.walks=west.walks;
addRsPaths(osm);
addOutbuildings(read('rs-buildings-3d'),osm.buildings,new DemField(read('rimavska-sobota-dem')));
const buildings=osm.buildings.map(({p,n,zbgis})=>({p,n,zbgis}));
const walks=osm.walks.map(({p})=>({p}));
const out=JSON.stringify({origin,buildings,parks,waterAreas,waterways,railways,walks,roads:roads.map(({p,n})=>({p,n}))})+'\n';
if(process.argv.includes('--check')){
  if(readFileSync(path('rs-city-map'),'utf8')!==out)throw Error('Rebuild with node scripts/city_map.mjs');
}else writeFileSync(path('rs-city-map'),out);
console.log('Map:',buildings.length,'structures and',roads.length,'ways');
