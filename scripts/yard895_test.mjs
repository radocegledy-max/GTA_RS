import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addYard895} from '../src/engine/yard895.js';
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
const ref='351580F8-5080-45AC-9368-4C40ED69A4D1',i=6539;
addOutbuildings(all,raw,dem);
const before=structuredClone(raw.slice(0,i)),b=all.find(q=>q.i===i);
assert(b?.yard895);
const isolated=before.slice(),existing=all.slice();
addYard895(existing,isolated,dem);
addYard895(existing,isolated,dem);
assert.deepEqual(isolated,before);
assert.deepEqual(existing.filter(q=>q.i===i),[b]);
assert.equal(raw[i].zbgis,ref);
assert.equal(raw.filter(b=>b.zbgis===ref).length,1);
assert.deepEqual(bu[i],{ref,h:2,iou:.9341,use:'industrial'});
const links=['852473_895/3.C'];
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

const light=all.find(q=>q.i===60);
assert.equal(light.c,'industrial');
assert.equal(light.p.length,4);
assert.deepEqual(light.buFootprint,read('rs-buildings-3d').find(q=>q.i===60).p);
assert.deepEqual(light.p.slice(1,3),[b.p[5],b.p[4]]);
assert.deepEqual(map.buildings[60].p,light.p);
assert.equal(b.c,'canopy');
assert.equal(b.p.length,9);
assert(Math.abs(flat(b.buFootprint)-172.49)<.01);
assert(Math.abs(flat(b.p)-161.13327)<.001);
let high=-Infinity,covered=0,slopes=0,underside=0;
function check(key,p,n){
  assert(p.flat().every(Number.isFinite));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  const normal=y.sub(x).cross(z.sub(x));
  assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.999);
  if(n[1]>.8){
    covered-=area(p);slopes++;
    assert(n[1]<.999);
  }
  if(n[1]<-.8)underside+=area(p);
  high=Math.max(high,...p.map(q=>q[1]));
}
for(const model of [light,b]){
  high=-Infinity;covered=0;slopes=0;underside=0;
  buildLoD3Buildings([model],dem,mats,{
    antennaPass(){},
    addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
    addQuad(k,a,c,d,e,u,v,w,q,n){check(k,[a,c,d,e],n);}
  },grid,atlas);
  assert(Math.abs(covered-flat(model.p))<.001);
  assert(Math.abs(underside-covered)<.001);
  assert.equal(slopes,model===light?2:7);
  assert(Math.abs(high-(model===light?light.yg+.14+3.22:b.y0+b.h))<.001);
}
const uv=(u,v)=>{
  const [x,z]=b.p[5],[a,c]=b.p[6],l=Math.hypot(a-x,c-z);
  return [x+((c-z)*u+(a-x)*v)/l,z+((c-z)*v-(a-x)*u)/l];
};
for(const [u,v]of [[3,5.6],[12,10],[14,9],[7,2]]){
  const [x,z]=uv(u,v);
  assert(!grid.contains(x,z));
  assert.equal(hit(down(x,z)),i);
}
assert(grid.contains(...uv(4,-3)));
assert.equal(hit(down(...uv(4,-3))),60);
for(const [u,v]of [[8,8],[10,14],[7,11]])assert(!grid.contains(...uv(u,v)));
for(const j of [0,1,2,3,5]){
  const [x,z]=b.p[j],[a,c]=b.p[j+1],l=Math.hypot(a-x,c-z);
  assert(grid.contains((x+a)/2+.06*(c-z)/l,(z+c)/2-.06*(a-x)/l));
}
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
for(const [x,z]of [...osm.trees,...cityTrees,...extraTrees])assert(!grid.contains(x,z));
console.log({ids:[60,i],covered,source:flat(b.buFootprint),peak:high-b.y0,links});
