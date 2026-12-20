import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {localFacade47} from '../src/engine/retail47.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),scan=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(all,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const hotel=all.find(q=>q.i===2385),other=all.find(q=>q.i===2383),base=hotel.yg+.14;
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
const mats=new Proxy({},{get:(m,k)=>m[k]??=new THREE.MeshStandardMaterial({name:k})});
const prior=structuredClone([hotel.p,other.p]);
buildLoD3Buildings([hotel,other],dem,mats,builder,grid,scan);
assert.deepEqual([hotel.p,other.p],prior);
const f=localFacade47(hotel,3,builder,base);
const at=(u,v)=>{const [x,z]=f.at(u,v);return {x,z};};
for(const u of [3.95,5.97])for(const v of [.26,6.03]){
  assert.ok(grid.contains(...f.at(u,v)));
  assert.ok(grid.resolve(at(u,v<3?v+.245:v-.245),.1).hit);
}
for(let u=1;u<8;u+=.18){
  const pos=at(u,3.15);
  assert.ok(!grid.contains(pos.x,pos.z));
  assert.ok(!grid.resolve(pos,1.1).hit);
}
assert.ok(Math.abs(grid.ceilingAlong(at(2,3.15),at(7,3.15))-base-3.63)<.001);
assert.ok(!Number.isFinite(grid.ceilingAlong(at(1,3.15),at(3,3.15))));
const tris=[];
for(const [key,q] of builder.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let i=0;i<q.idx.length;i+=3)tris.push({key,points:[0,1,2].map(j=>new THREE.Vector3().fromArray(q.pos,3*q.idx[i+j]))});
}
for(const [u,dir] of [[3.69,-1],[6.24,1]]){
  for(const v of [2.135,3.155,4.175,5.195]){
    const origin=new THREE.Vector3(...f.p(u+dir,5.1,v));
    const ray=new THREE.Ray(origin,new THREE.Vector3(-dir*f.a,0,-dir*f.c));
    const hits=[];
    for(const tri of tris){
      const a=ray.intersectTriangle(...tri.points,true,new THREE.Vector3());
      if(a)hits.push([a.distanceTo(origin),tri.key]);
    }
    hits.sort((a,b)=>a[0]-b[0]);
    assert.equal(hits[0]?.[1],'winGlassModern');
    assert.ok(Math.abs(hits[0][0]-1.066)<.002);
  }
}
console.log('2385–2383, 8 panes, 4 piers, open street and 3.63 m ceiling');
