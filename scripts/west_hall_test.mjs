import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addWestHall} from '../src/engine/westRestaurant.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildingQuery,buildingLinks} from '../src/engine/buildingPicker.js';
import {addRsPaths} from '../src/engine/rsPaths.js';
import {applyRoadFits,streetProfile} from '../src/engine/roadFits.js';
import west from '../src/data/sobotka-roads.json' with {type:'json'};
import {roadsideSlots} from '../src/engine/roadsideBoards.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),osm=read('rimavska-sobota-osm'),raw=osm.buildings;
const dem=new DemField(read('rimavska-sobota-dem')),bu=read('rs-bu');
const atlas=read('rs-scan-facades'),map=read('rs-city-map');
const ref='6A9061C8-18FD-40C8-AC6C-F7535BE19FEF',i=6536;
const lots=['852473_833/142.C','852473_833/143.C'];
const source=all.find(b=>b.i===5942),p=structuredClone(source.p);
const prior=all.map(b=>b.i);
addOutbuildings(all,raw,dem);
assert.deepEqual(all.slice(0,prior.length).map(b=>b.i),prior);
assert.equal(new Set(all.map(b=>b.i)).size,all.length);
const len=raw.length,before=structuredClone(raw.slice(0,i)),existing=all.filter(b=>b.i!==i);
const registered=all.find(b=>b.i===i);
assert(registered && len>i);
const isolated=before.slice();
addWestHall(existing,isolated,dem);
addWestHall(existing,isolated,dem);
assert.equal(isolated.length,i+1);
assert.deepEqual(isolated.slice(0,i),before);
assert.deepEqual(existing.filter(b=>b.i===i),[registered]);
assert.deepEqual(raw[i],isolated[i]);
assert.equal(raw[6535].zbgis,'FF5E9FA8-3A47-4F4A-9270-6FDF24964AA7');
assert.equal(raw[5942].zbgis,'BAE9DA6B-3A03-423E-B12D-8ED7856092F5');
assert.equal(raw[i].zbgis,ref);
assert.equal(raw.filter(b=>b.zbgis===ref).length,1);
assert.deepEqual(bu[i],{ref,h:6,iou:1,use:'industrial'});
assert.deepEqual(read('rs-building-parcels')[i],lots);
assert.deepEqual(read('rs-parcels').filter(q=>q.buildings.includes(i)).map(q=>q.id).sort(),lots);
assert.equal(map.buildings.length,len,'Run node scripts/city_map.mjs');
for(let j of [5942,6534,6535,6536])assert.deepEqual(map.buildings[j].p,raw[j].p);
assert.equal(map.buildings[i].zbgis,ref);
useMeasuredHeights(all,bu,atlas.facades,read('rs-height-estimates'));
assert.equal(source.restaurant,true);
assert.deepEqual(source.p,p);
const b=all.find(q=>q.i===i);
assert.equal(b.c,'industrial');
assert.equal(b.use,'industrial');
assert.equal(b.restaurant,undefined);
assert.deepEqual([b.p[0],b.p[4]],[source.p[1],source.p[2]]);
const area=p=>p.reduce((s,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return s+x*v-z*u;
},0)/2;
assert(Math.abs(area(b.p)+174.6)<.001);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),hit=buildingQuery(all,new THREE.Group());
const down=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0));
let top=-Infinity,covered=0,lights=0;
function check(key,p,n){
  assert(p.flat().every(Number.isFinite));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  const normal=y.sub(x).cross(z.sub(x));
  assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.999);
  if(key==='roofFlatWhite')covered-=area(p.map(([x,,z])=>[x,z]));
  if(key==='shopGlass')lights++;
  top=Math.max(top,...p.map(q=>q[1]));
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
  addQuad(k,a,c,d,e,u,v,w,q,n){check(k,[a,c,d,e],n);}
},grid,atlas);
assert(Math.abs(top-b.y0-.14-6)<.001);
assert(Math.abs(covered-174.6)<.001);
assert.equal(lights,1);
for(const [x,z]of [[-1836,-86],[-1829,-82],[-1824,-78]]){
  assert(grid.contains(x,z));
  assert.equal(hit(down(x,z)),i);
}
assert.equal(hit(down(-1831.74,-100.23)),5942);
assert.equal(buildingLinks(i,'https://example.test/').editor,'https://example.test/?budovy=6536');
// Clearance for the entire width at the shared road/footway termination.
for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);
applyRoadFits(osm);
osm.walks=west.walks;
addRsPaths(osm);
for(const [list,id] of [[osm.walks,1443593419],[osm.roads,245328459]]) {
  const way=list.find(o=>o.sourceWay===id);
  const width=list===osm.walks?way.width:streetProfile(way)[1];
  for(let k=1;k<way.p.length;k++){
    const [x,z]=way.p[k-1],[u,v]=way.p[k],L=Math.hypot(u-x,v-z);
    for(let d=0;d<=L+.1;d+=.1)for(const edge of [0,-.5,.5]){
      const f=Math.min(1,d/L),g=edge*width/L;
      assert(!grid.contains(x+f*(u-x)-g*(v-z),z+f*(v-z)+g*(u-x)));
    }
  }
}
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
console.log({i,covered,top,lights,links:lots,previous:before.length});
