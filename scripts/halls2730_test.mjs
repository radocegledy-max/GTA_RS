import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {addHalls2730} from '../src/engine/halls2730.js';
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
addOutbuildings(all,raw,dem);
const before=structuredClone(raw);
addHalls2730(all,raw,dem);
assert.deepEqual(raw,before);
const centres=[6541,6542,4119,4121];
assert.equal(all.filter(q=>centres.includes(q.i)).length,4);
const originals=read('rs-buildings-3d');
const links=read('rs-building-parcels');
const parcels=read('rs-parcels');
useMeasuredHeights(all,bu,atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),hit=buildingQuery(all,new THREE.Group());
const down=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0));
const area=p=>p.reduce((s,[x,,z],i)=>{
  const [u,,v]=p[(i+1)%p.length];return s+x*v-z*u;
},0)/2;

const flat=p=>-area(p.map(([x,z])=>[x,0,z]));

let covered,high,slopes,gables;
function check(key,p,n){
  assert(p.flat().every(Number.isFinite));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  const normal=y.sub(x).cross(z.sub(x));
  assert(normal.length()>1e-8 && normal.normalize().dot(new THREE.Vector3(...n))>.999);
  if(n[1]>.8){
    covered-=area(p);slopes++;
    assert(n[1]<.999);
  }else if(p.length===3)gables++;
  high=Math.max(high,...p.map(q=>q[1]));
}
for(const [i,num,source] of [[6541,115,6],[6542,116,7],[4119,58,7],[4121,57,7]]){
  const b=all.find(q=>q.i===i);
  assert.equal(b.c,'industrial');
  assert.equal(bu[i].ref,b.zbgis);
  assert.equal(bu[i].h,source);
  assert.deepEqual(map.buildings[i].p,b.p);
  assert.deepEqual(links[i],['852422_2730/'+num+'.C']);
  assert.deepEqual(parcels.filter(q=>q.buildings.includes(i)).map(q=>q.id),links[i]);
  if(i<6541)assert.deepEqual(b.buFootprint,originals.find(q=>q.i===i).p);
  high=-Infinity;covered=0;slopes=0;gables=0;
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(){},
    addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
    addQuad(k,a,c,d,e,u,v,w,q,n){check(k,[a,c,d,e],n);}
  },grid,atlas);
  assert(Math.abs(covered-flat(b.p))<.001);
  assert.equal(gables,2);
  assert.equal(slopes,i===4119?18:4);
  assert(Math.abs(high-.14-b.y0-source)<.001);
  const x=b.p.reduce((s,p)=>s+p[0],0)/b.p.length,z=b.p.reduce((s,p)=>s+p[1],0)/b.p.length;
  assert.equal(hit(down(x,z)),i);
  assert(grid.contains(x,z));
  console.log({i,covered,source,gables,slopes});
}
for(const {x,z}of roadsideSlots)assert(!grid.contains(x,z));
for(const [x,z]of [...osm.trees,...cityTrees,...extraTrees])assert(!grid.contains(x,z));
for(const id of [745,746,747,748]){
  const road=map.roads[id].p;
  for(let j=1;j<road.length;j++){
    const [x,z]=road[j-1],[u,v]=road[j],len=Math.hypot(u-x,v-z);
    for(let f=0;f<=1;f+=.01)for(const d of [-2.1,0,2.1])
      assert(!grid.contains(x+f*(u-x)-d*(v-z)/len,z+f*(v-z)+d*(u-x)/len));
  }
}
