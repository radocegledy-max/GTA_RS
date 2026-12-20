import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
const get=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
import {addMinorStructures} from '../src/engine/minorStructures.js';
const dem=new DemField(get('rimavska-sobota-dem'));
const osm=get('rimavska-sobota-osm').buildings,models=[],atlas=get('rs-scan-facades');
const args=[get('rs-bu'),atlas.facades,get('rs-height-estimates')];
addMinorStructures(models,osm,dem);
const b=models.find(q=>q.i===3195),original=structuredClone(b.p);
for(let load=0;load<3;load++){
  addMinorStructures(models,osm,dem);
  useMeasuredHeights(models,...args);
  assert.deepEqual(original,b.p);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.h,6.39);
  assert.equal(b.surveyRidge,6.90);
  assert.equal(b.r,'roofBitumen');
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('roofBitumen');
const base=b.yg+.14,x=191,z=313.9,L=Math.hypot(8,14.5),a=-8/L,c=14.5/L;
const pt=(u,d)=>[x+a*u-c*d,z+c*u+a*d];
assert.equal(Math.max(...roof.pos.filter((_,k)=>k%3===1)).toFixed(2),(base+6.90).toFixed(2));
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
for(const [u,low,high] of [[4.25,.30,.16],[8.12,.25,.12],[12.95,.26,.20]]){
  assert.ok(Math.abs(depth(u,1.73)+low)<.005,u+' lower glass');
  assert.ok(Math.abs(depth(u,5.25)+high)<.005,u+' upper glass');
}
for(const [u,d] of [[.80,1.68],[11.17,.39],[15.51,.42]]){
  assert.ok(Math.abs(depth(u,1.6)+d-.011)<.005,u+' door');
  assert.ok(!grid.contains(...pt(u,-d+.07)));
  assert.ok(grid.contains(...pt(u,-d-.07)));
  assert.ok(above(u,.6)>2.58);
}
for(const u of [2.22,5.96,9.78,14.71,16.33])for(const h of [1.72,5.25]){
  assert.ok(Math.abs(depth(u,h))<.005,u+' wall');
  assert.ok(grid.contains(...pt(u,-.19)));
  assert.ok(!grid.contains(...pt(u,.19)));
}
for(let u=.48;u<16.45;u+=.34)for(let v=-4;v<-.3;v+=.21)
  assert.ok(Math.abs(above(u,v)-6.39)<.005,u+' '+v+' roof');
assert.ok(depth(6.91,4.14)>.38);
assert.ok(Math.abs(depth(1.87,4.14))<.005);
console.log('3195: low roof, three recessed entrances, canopies, six street windows and AC');
