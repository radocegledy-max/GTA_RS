import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addRimavaCanopy} from '../src/engine/rimavaCanopy.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildingQuery} from '../src/engine/buildingPicker.js';
import {roadsideSlots} from '../src/engine/roadsideBoards.js';

import cityTrees from '../src/data/rs-city-trees.json' with {type:'json'};
import extraTrees from '../src/data/rs-extra-trees.json' with {type:'json'};
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),osm=read('rimavska-sobota-osm'),raw=osm.buildings;
const dem=new DemField(read('rimavska-sobota-dem')),bu=read('rs-bu');
const atlas=read('rs-scan-facades'),map=read('rs-city-map');
const ref='E1460BF2-FBB9-48AC-BBF0-974CB7BACA67',i=6540;
addOutbuildings(all,raw,dem);
const before=structuredClone(raw.slice(0,i)),b=all.find(q=>q.i===i);
assert(b?.rimavaCanopy);
const isolated=before.slice(),existing=all.filter(q=>q.i!==i);
addRimavaCanopy(existing,isolated,dem);
addRimavaCanopy(existing,isolated,dem);
assert.deepEqual(isolated.slice(0,i),before);
assert.deepEqual(existing.filter(q=>q.i===i),[b]);
assert.equal(raw[i].zbgis,ref);
assert.equal(raw.filter(b=>b.zbgis===ref).length,1);
assert.deepEqual(bu[i],{ref,h:3,iou:1,use:'trade'});
const links=['852422_1670/13.C'];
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

const flat=p=>-area(p.map(([x,z])=>[x,0,z]));

assert.equal(b.c,'canopy');
assert.equal(b.p.length,4);
assert(Math.abs(flat(b.p)-45.29663)<.001);
let high=-Infinity,covered=0,under=0;
function check(key,p,n){
  assert(p.flat().every(Number.isFinite));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  const normal=y.sub(x).cross(z.sub(x));
  assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.999);
  if(n[1]>.01)covered-=area(p);
  if(n[1]<-.01)under+=area(p);
  high=Math.max(high,...p.map(q=>q[1]));
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
  addQuad(k,a,c,d,e,u,v,w,q,n){check(k,[a,c,d,e],n);}
},grid,atlas);
assert(Math.abs(covered-flat(b.p))<.001);
assert(Math.abs(under-covered)<.001);
assert(Math.abs(high-b.y0-b.h)<.001);
const [a,c,d,e]=b.p;
const mix=(p,q,t)=>p.map((x,j)=>x+t*(q[j]-x));
const at=(u,t)=>mix(mix(a,e,t),mix(c,d,t),u/Math.hypot(c[0]-a[0],c[1]-a[1]));
for(const [u,t] of [[1.50,.018],[5.82,.018],[10.67,.018],[1.60,.982],[6,.982],[10.69,.982]])
  assert(grid.contains(...at(u,t)));
for(const u of [2,4,6,8,10]){
  const [x,z]=at(u,.5);
  assert(!grid.contains(x,z));
  assert.equal(hit(down(x,z)),i);
  assert(Number.isFinite(grid.ceilingAlong({x,z},{x,z})));
}
const [x,z]=at(6,1.08),[X,Z]=at(6,.5);
const eye=new THREE.Vector3(x,high-1.6,z);
const aim=new THREE.Vector3(X-x,0,Z-z).normalize();
assert.equal(hit(new THREE.Raycaster(eye,aim,0,1.1)),i);
assert.notEqual(hit(new THREE.Raycaster(eye.setY(high-2.25),aim,0,1.1)),i);
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
for(const [x,z]of [...osm.trees,...cityTrees,...extraTrees])assert(!grid.contains(x,z));
console.log({id:i,covered,peak:high-b.y0,links});
