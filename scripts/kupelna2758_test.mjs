import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
import {courtCollision2758} from '../src/engine/kupelna2758.js';
const dem=new DemField(get('rimavska-sobota-dem'));
const b=get('rs-buildings-3d').find(q=>q.i===2758);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let pass=0;pass<3;pass++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(b.p,original);
  assert.equal(b.surveyRidge,8.44);
  assert.equal(courtCollision2758({...b,h:4.7}),false);
  assert.equal(courtCollision2758({...b,p:b.p.slice(1)}),false);
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
assert.deepEqual(b.p,original);
const base=b.yg+.14,L=Math.hypot(4.9,8.9),a=4.9/L,c=-8.9/L;
const pt=(u,d)=>[181.8+a*u-c*d,473.1+c*u+a*d];
const tris=[];
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!/sash|balcony|roofTerra|gateSteel/i.test(key));
  const point=i=>new THREE.Vector3().fromArray(q.pos,q.idx[i]*3);
  for(let i=0;i<q.idx.length;i+=3)tris.push([point(i),point(i+1),point(i+2)]);
}
function distance(u,v,h,dir){
  const [x,z]=pt(u,v),ray=new THREE.Ray(new THREE.Vector3(x,base+h,z),new THREE.Vector3(...dir));
  let d=99;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)d=Math.min(d,p.distanceTo(ray.origin));
  }
  return d;
}
assert.ok(!grid.contains(...pt(3.47,.36)));
assert.ok(grid.contains(...pt(3.47,-.15)));
for(const x of [2.19,4.36])assert.ok(grid.contains(...pt(x,1.22)));
for(const [u,y,v] of [[3.48,5.08,-.16],[3.56,1.59,-.16],[6.15,5.2,-1.21],[7.54,4.94,-1.21],
                      [5.26,4.88,-1.05],[8.49,4.58,-1.05],[7.54,1.81,-.16],[2.5,5.23,0]]){
  const found=2-distance(u,2,y,[c,0,-a]);
  assert.ok(Math.abs(found-v)<.008,[u,y,found,v]);
}
const above=(u,v)=>10-distance(u,v,10,[0,-1,0]);
for(let u=.16;u<10.01;u+=.17)for(let v=-10.89;v<-.08;v+=.21)
  assert.ok(above(u,v)>4.88,[u,v,above(u,v)]);
assert.ok(Math.abs(above(4.74,-2.635)-9.48)<.01);
assert.ok(Math.abs(above(3.38,1.31)-3.98)<.01);
assert.ok(Math.abs(above(5.47,.24)-4.362)<.01);
console.log('2758: recessed loggia, projecting entry canopy, closed rear roof and chimney cap');
