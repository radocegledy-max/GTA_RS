import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addChapel} from '../src/engine/chapel.js';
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
const ref='5C645957-8C1E-4F7F-B3FF-50A4E4D510F1',i=6538;
addOutbuildings(all,raw,dem);
const before=structuredClone(raw.slice(0,i)),b=all.find(q=>q.i===i);
assert(b?.chapel);
const isolated=before.slice(),existing=all.filter(q=>q.i!==i);
addChapel(existing,isolated,dem);
addChapel(existing,isolated,dem);
assert.deepEqual(isolated.slice(0,i),before);
assert.deepEqual(existing.filter(q=>q.i===i),[b]);
assert.equal(raw[i].zbgis,ref);
assert.equal(raw.filter(b=>b.zbgis===ref).length,1);
assert.deepEqual(bu[i],{ref,h:11,iou:.5161,use:'publicServices'});
const links=['852422_494/36.C','852422_502.E'];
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
assert.equal(b.p.length,17);
assert.equal(b.buFootprint.length,6);
assert(Math.abs(flat(b.buFootprint)-39.41)<.01);
assert(Math.abs(flat(b.p)-60.01345)<.001);
const ground=b.yg+.14;
let high=-Infinity,covered=0,spire=0,slope=0;
function check(key,p,n){
  assert(p.flat().every(Number.isFinite));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  const normal=y.sub(x).cross(z.sub(x));
  assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.999);
  const max=Math.max(...p.map(q=>q[1]))-ground;
  const min=Math.min(...p.map(q=>q[1]))-ground;
  if(Math.abs(max-9.66)<.001 && Math.abs(min-5.94)<.001 && Math.abs(area(p))>.001){
    assert(n[1]>0);
    covered-=area(p);slope++;
  }
  if(Math.abs(max-15.48)<.001){assert(n[1]>0);spire++;}
  high=Math.max(high,max);
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
  addQuad(k,a,c,d,e,u,v,w,q,n){check(k,[a,c,d,e],n);}
},grid,atlas);
assert(Math.abs(high-15.48)<.001);
assert(Math.abs(covered-flat(b.p))<.001);
assert.equal(slope,16);
assert.equal(spire,4);
for(const [x,z]of [[580,-638],[584,-639],[588.8,-641]]){
  assert(grid.contains(x,z));
  assert.equal(hit(down(x,z)),i);
}
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
for(const [x,z]of [...osm.trees,...cityTrees,...extraTrees])assert(!grid.contains(x,z));
const lane=map.roads[889].p;
for(let j=1;j<lane.length;j++){
  const [x,z]=lane[j-1],[u,v]=lane[j],len=Math.hypot(u-x,v-z);
  for(let f=0;f<=1;f+=.01)for(const d of [-2.1,0,2.1])
    assert(!grid.contains(x+f*(u-x)-d*(v-z)/len,z+f*(v-z)+d*(u-x)/len));
}
console.log({i,covered,source:flat(b.buFootprint),peak:high,slope,spire,links});
