import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
import {yardShell63} from '../src/engine/yard63.js';
const dem=new DemField(get('rimavska-sobota-dem'));
const b=get('rs-buildings-3d').find(q=>q.i===2753);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let pass=0;pass<3;pass++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(b.p,original);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.surveyRidge,5.16);
  const updated=yardShell63(b);
  assert.equal(updated.kupelna2753,true);
  assert.strictEqual(yardShell63(updated),updated);
  const moved={...b,p:Array.from(b.p,([x,z])=>[x+1,z])};
  assert.strictEqual(yardShell63(moved),moved);
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
assert.deepEqual(b.p,original);
const base=b.yg+.14,L=Math.hypot(-3.4,6.2),a=-3.4/L,c=6.2/L;
const pt=(u,d)=>[193.9+a*u-c*d,468.3+c*u+a*d];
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
for(let u=.16;u<10.43;u+=.13){
  for(let v=-3.82;v<0;v+=.24){
    assert.ok(grid.contains(...pt(u,v)));
    const h=7-distance(u,v,7,[0,-1,0]);
    assert.ok(h>3.47&&h<5.17,[u,v,h]);
  }
}
assert.ok(!grid.contains(...pt(10.55,-1.7)));
assert.ok(grid.contains(...pt(14.32,-.455)));
assert.ok(!grid.contains(...pt(13.5,-1.72)));
for(const u of [11.53,14.4,17.41])for(const v of [-1.4,-3.6]){
  const h=7-distance(u,v,7,[0,-1,0]);
  assert.ok(Math.abs(h-2.55+.248*v)<.019,[u,v,h]);
}
for(const v of [1,3,5.2,6.4,7.94])assert.ok(grid.contains(...pt(0,v)));
assert.ok(distance(8.81,1,1.77,[c,0,-a])>1.1);
assert.ok(distance(8.81,1,1.77,[c,0,-a])<1.17);
assert.ok(Math.abs(distance(7.46,1,1.8,[c,0,-a])-1)<.01);
console.log('2753: court extension, third aperture, street screen, open lean-to and closed roof');
