import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {localFacade47} from '../src/engine/retail47.js';

const read=k=>JSON.parse(readFileSync(new URL('../public/data/'+k+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),scan=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const b=all.find(p=>p.i===4736),p=structuredClone(b.p);
useMeasuredHeights(all,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.deepEqual(p,b.source4736);
const base=b.yg+.14,builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
const mats=new Proxy({},{get:(m,k)=>m[k]??=new THREE.MeshStandardMaterial({name:k})});
buildLoD3Buildings([b],dem,mats,builder,grid,scan);
const f=localFacade47({p:[b.p[4],b.p[0]]},0,builder,base);
const at=(u,d)=>{const [x,z]=f.at(u,d);return {x,z};};
for(const [u,d] of [[5.67,2.46],[7.63,2.44],[11.69,2.39],[5.49,7.25],[7.54,7.23],
  [5.49,9.66],[7.54,9.66],[5.42,12.01]])assert.ok(grid.contains(...f.at(u,d)));
for(const [u,d] of [[7.35,1],[9.1,2.1],[6.71,4.27],[6.59,8.52],[6.39,11.17]]){
  assert.ok(!grid.contains(...f.at(u,d)));
  assert.ok(Math.abs(grid.ceilingAlong(at(u,d),at(u,d))-base-2.97)<.001);
}
assert.ok(!Number.isFinite(grid.ceilingAlong(at(6.6,14),at(6.6,14))));
const tris=[];
for(const [key,q] of builder.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let i=0;i<q.idx.length;i+=3)tris.push({key,points:[0,1,2].map(j=>new THREE.Vector3().fromArray(q.pos,3*q.idx[i+j]))});
}
for(const [u,h,key,d] of [[6.5,5.47,'plasterClean',0],[7.4,5.47,'winGlassModern',-.19],
  [8.17,8.52,'winGlassModern',-.19],[7.63,2,'plasterClean',-.19],[7.68,6.91,'plasterClean',.24]]){
  const origin=new THREE.Vector3(...f.p(u,h,1.5));
  const ray=new THREE.Ray(origin,new THREE.Vector3(...f.n).negate());
  const hits=[];
  for(const tri of tris){
    const a=ray.intersectTriangle(...tri.points,true,new THREE.Vector3());
    if(a)hits.push([a.distanceTo(origin),tri.key]);
  }
  hits.sort((a,b)=>a[0]-b[0]);
  assert.equal(hits[0][1],key);
  assert.ok(Math.abs(hits[0][0]-1.5+d)<.012);
}
console.log('4736 front, coping, recessed windows, 8 posts and open clearance');
