import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {dukel2770} from '../src/engine/dukel2770.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const b=read('rs-buildings-3d').find(q=>q.i===2770);
const atlas=read('rs-scan-facades'),args=[read('rs-bu'),atlas.facades,read('rs-height-estimates')];
const original=structuredClone(b.p);
for(let pass=0;pass<3;pass++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(b.p,original);
  assert.equal(b.surveyRidge,7.2829);
  assert.deepEqual(b.roof46.terrace,[8,11,14,16]);
  for(const override of [{i:2771},{h:4},{sectionWindows:null},{p:b.p.slice(1)},{roof46:null}])
    dukel2770({...b,...override},{addQuad(){assert.fail('stale survey');}},0);
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const base=b.yg+.14,L=Math.hypot(14.4,8.1),a=14.4/L,c=8.1/L;
const pt=(u,v)=>[83.6+a*u-c*v,557.9+c*u+a*v];
const tris=[];
for(const q of bucket.buckets.values()){
  assert.ok(q.pos.every(Number.isFinite));
  const point=i=>new THREE.Vector3().fromArray(q.pos,q.idx[i]*3);
  for(let i=0;i<q.idx.length;i+=3)tris.push([point(i),point(i+1),point(i+2)]);
}
function top(u,v){
  const [x,z]=pt(u,v),ray=new THREE.Ray(new THREE.Vector3(x,base+15,z),new THREE.Vector3(0,-1,0));
  let y=-20;
  for(const tri of tris){
    const hit=ray.intersectTriangle(...tri,true,new THREE.Vector3());
    if(hit)y=Math.max(y,hit.y-base);
  }
  return y;
}
for(let u=.16;u<16.51;u+=.13)for(let v=-7.84;v<-.05;v+=.27){
  const y=top(u,v);
  assert.ok(y>3.92,[u,v,y]);
  if(u>14.24&&u<16.31&&v<-.25&&v>-4.46)assert.ok(Math.abs(y-3.93)<.005,[u,v,y]);
}
for(const u of [14.68,15.78])assert.ok(Math.abs(top(u,-.055)-4.689)<.005);
for(const [u,v,h] of [[2.3,1.64,2.768],[4.32,4.2,2.484],[15,.96,3.095]])
  assert.ok(Math.abs(top(u,v)-h)<.01,[u,v,top(u,v)]);
for(const [u,v] of [[1.63,4.11],[5.32,3.99],[3.1,3.765+3.1*.343]])assert.ok(grid.contains(...pt(u,v)));
assert.ok(!grid.contains(...pt(3,3))&&!grid.contains(...pt(3,5.18)));
console.log('Dukelských hrdinov 3. Clear upper deck, rail, two awnings, gate and posts.');
