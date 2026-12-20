import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const city=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(city,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=city.filter(b=>b.i===2485||b.i===3322);
assert.equal(blocks.length,2);
const b=blocks.find(b=>b.i===2485),base=b.yg+.14,before=structuredClone(blocks);
const queue=new BucketBuilder(),grid=new SpatialCollisionGrid();
buildLoD3Buildings(blocks,dem,mats,queue,grid,scan);
assert.deepEqual(blocks,before);
const model=queue.buildMeshes(mats,false,true);
const [[x,z],[a,c]]=b.p,len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
const pt=(u,d,y=0)=>new THREE.Vector3(x+dx*u-dz*d,base+y,z+dz*u+dx*d);
const ray=new THREE.Raycaster();
const check=(u,d,y,dir,depth,key)=>{
  ray.set(pt(u,d,y),dir);
  const hits=ray.intersectObject(model,true);
  const message=[u,d,y,hits[0]?.object.material.name,hits[0]?.distance].join(' ');
  assert.equal(hits[0]?.object.material.name,key,message);
  assert.ok(Math.abs(hits[0].distance-depth)<.002,message);
};
for(const [u,sign,s] of [[15,1,16.01],[20,-1,19.19]]){
  for(const d of [1.01,2.14,3.8,4.76,5.75,7.03,7.67]){
    const dir=new THREE.Vector3(dx*sign,0,dz*sign);
    check(u,d,1.63,dir,Math.abs(s-u),'shopGlass');
    check(u,d,3.32,dir,Math.abs(s-u),'shopGlass');
  }
}
for(const v of [3.53,5.08,6.63]){
  check(17.91,v,7,new THREE.Vector3(0,-1,0),.89,'plasterClean');
}
for(const d of [9.05,11,13,14.9,17]){
  check(17.53,d,2,new THREE.Vector3(0,1,0),1.77,'plasterClean');
  assert.ok(Math.abs(grid.ceilingAlong(pt(14,d),pt(21,d))-base-3.66)<.00001);
}
for(const [u,d] of [[17.5,4.4],[16.18,10.43],[19.1,11.58],[17.5,17.29]]){
  const p=pt(u,d);assert.ok(grid.contains(p.x,p.z));
}
for(const [u,d] of [[15.48,4.4],[19.65,4.4],[15.48,10.43],[19.48,11.58]]){
  assert.ok(grid.resolve(pt(u,d),.8).hit);
}
// Cross the covered section on both sides of the centre line. Check
// camera and vehicle clearance with the other building also loaded.
let clear=0;
for(let u=13;u<22;u+=.16)for(const d of [14.2,15,15.8]){
  const p=pt(u,d);
  assert.ok(!grid.contains(p.x,p.z)&&!grid.resolve(p,1.1).hit);
  assert.ok(base+3.66-dem.surfaceAt(p.x,p.z)>3.6);
  clear++;
}
console.log('Družstevná 833/5',clear,'clear samples between the two buildings');
