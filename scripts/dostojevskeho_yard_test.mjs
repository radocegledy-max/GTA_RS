import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addDostojevskehoYard} from '../src/engine/dostojevskehoYard.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildingQuery} from '../src/engine/buildingPicker.js';
import {roadsideSlots} from '../src/engine/roadsideBoards.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),osm=read('rimavska-sobota-osm'),raw=osm.buildings;
const dem=new DemField(read('rimavska-sobota-dem')),bu=read('rs-bu');
const atlas=read('rs-scan-facades'),map=read('rs-city-map');
const ref='FC4C7CF2-5198-4623-86D3-B87128A76780',i=6537;
addOutbuildings(all,raw,dem);
const before=structuredClone(raw.slice(0,i)),b=all.find(q=>q.i===i);
assert(b?.dostojevskehoYard);
const isolated=before.slice(),existing=all.filter(q=>q.i!==i);
addDostojevskehoYard(existing,isolated,dem);
addDostojevskehoYard(existing,isolated,dem);
assert.deepEqual(isolated.slice(0,i),before);
assert.deepEqual(existing.filter(q=>q.i===i),[b]);
assert.equal(raw[i].zbgis,ref);
assert.equal(raw.filter(b=>b.zbgis===ref).length,1);
assert.deepEqual(bu[i],{ref,h:6,iou:1,use:'ancillary'});
const links=['852422_428.C'];
assert.deepEqual(read('rs-building-parcels')[i],links);
assert.deepEqual(read('rs-parcels').filter(q=>q.buildings.includes(i)).map(q=>q.id),links);
assert.equal(map.buildings[i].zbgis,ref);
assert.deepEqual(map.buildings[i].p,raw[i].p);
useMeasuredHeights(all,bu,atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),hit=buildingQuery(all,new THREE.Group());
const down=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0));
const area=p=>p.reduce((s,[x,,z],i)=>{
  const [u,,v]=p[(i+1)%p.length];return s+x*v-z*u;
},0)/2;
let high=-Infinity,covered=0,panels=0,gables=0;
function check(key,p,n){
  assert(p.flat().every(Number.isFinite));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  const normal=y.sub(x).cross(z.sub(x));
  assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.999);
  if(key==='roofTerra')covered-=area(p);
  if(n[1]<-.99)panels++;
  if(p.length===3)gables++;
  high=Math.max(high,...p.map(q=>q[1]));
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
  addQuad(k,a,c,d,e,u,v,w,q,n){check(k,[a,c,d,e],n);}
},grid,atlas);
assert(Math.abs(high-b.yg-.14-6.1)<.001);
assert(Math.abs(covered-123.05)<.01);
assert.equal(panels,4);
assert.equal(gables,2);
for(const [x,z]of [[37,-589],[43,-588],[47,-585]]){
  assert(grid.contains(x,z));
  assert.equal(hit(down(x,z)),i);
}
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
for(const [x,z]of osm.trees)assert(!grid.contains(x,z));
const [[x,z],[u,v]]=map.roads[835].p,len=Math.hypot(u-x,v-z);
for(let f=0;f<=1;f+=.001)for(const d of [-3,0,3])assert(!grid.contains(x+f*(u-x)-d*(v-z)/len,z+f*(v-z)+d*(u-x)/len));
console.log({i,covered,peak:high-b.yg-.14,gables,panels,links});
