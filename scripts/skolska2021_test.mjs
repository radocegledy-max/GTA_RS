import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2021);
const atlas=get('rs-scan-facades'),args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
const original=structuredClone(b.p);
for(let load=0;load<3;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,6.47);
  assert.equal(b.surveyRidge,10.26);
}
const dem=new DemField(get('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('rs_roofTerra');
assert.equal(b.c,'commercial');
const base=b.yg+.14,x=210.7,z=335.5,L=Math.hypot(18.1,13.2),a=-18.1/L,c=-13.2/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
assert.equal(Math.max(...roof.pos.filter((_,k)=>k%3===1)).toFixed(2),(base+10.26).toFixed(2));
const tris=[];
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  assert.ok(!/sash|balcony|roofSlate|door/i.test(key));
  const point=i=>new THREE.Vector3().fromArray(q.pos,q.idx[i]*3);
  for(let i=0;i<q.idx.length;i+=3)tris.push([point(i),point(i+1),point(i+2)]);
}
function depth(u,h){
  const [x,z]=pt(u,4);
  const ray=new THREE.Ray(new THREE.Vector3(x,base+h,z),new THREE.Vector3(c,0,-a));
  let d=99;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)d=Math.min(d,p.distanceTo(ray.origin));
  }
  return 4-d;
}
function above(u,v){
  const [x,z]=pt(u,v),ray=new THREE.Ray(new THREE.Vector3(x,base+16,z),new THREE.Vector3(0,-1,0));
  let value=-Infinity;
  for(const tri of tris){
    const p=ray.intersectTriangle(...tri,false,new THREE.Vector3());
    if(p)value=Math.max(value,p.y-base);
  }
  return value;
}
for(const [x,low,high] of [[-3.79,.41,.33],[4.81,.29,.41],[10.34,.30,.43],[18.95,.28,.34]]){
  assert.ok(Math.abs(depth(x+.15,1.73)+.42+low)<.005,x+' lower glass');
  assert.ok(Math.abs(depth(x+.15,4.87)+.42+high)<.005,x+' upper glass');
}
for(const x of [.47,14.53]){
  assert.ok(Math.abs(depth(x,1.5)+.32)<.005);
  assert.ok(Math.abs(depth(x+.18,3.54)+.36)<.005);
  assert.ok(Math.abs(depth(x+.18,5.63)+.34)<.005);
  assert.ok(Math.abs(depth(x+1.23,4.14)+.11)<.005);
  assert.ok(Math.abs(above(x,-2.36)-9.19)<.005);
  assert.ok(Math.abs(above(x,.84)-2.79235)<.005);
  assert.ok(!grid.contains(...pt(x,-.25)));
  assert.ok(grid.contains(...pt(x,-.42)));
}
for(const x of [-5.98,-2.1,3.07,6.43,11.86,17.33,20.78]){
  assert.ok(Math.abs(depth(x,1.94)+.42)<.005);
  assert.ok(grid.contains(...pt(x,-.49)));
  assert.ok(!grid.contains(...pt(x,-.31)));
  assert.ok(grid.contains(...pt(x,-9.21)));
  assert.ok(!grid.contains(...pt(x,-9.44)));
}
for(let u=-7.19;u<22.26;u+=.34)for(let v=-9.67;v<-.03;v+=.21)
  assert.ok(above(u,v)>6.38,u+' '+v+' roof');
for(const [u,v] of [...[-5.20,-3.32,3.40,5.23,9.14,11.02,18.75,20.72].map(x=>[x,-2.81]),
    ...[-4.3,4.38,10.07,18.6].map(x=>[x,-7.34])]){
  assert.ok(Math.abs(above(u,v)-10.333+Math.abs(v+4.87)*3.79/4.87)<.005,'skylight '+u);
}
assert.ok(Math.abs(above(22.32,-4.87)-9.19)<.013);
assert.ok(Math.abs(above(17.27,-5.01)-11.36)<.005);
console.log('2021: double entrance, stair projections, hip, twelve rooflights and cut-back walls');
