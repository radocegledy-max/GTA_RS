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
const pair=models.filter(q=>q.i===2104||q.i===2107);
assert.equal(pair.length,2);
const original=pair.map(b=>structuredClone(b.p));
for(let pass=0;pass<3;pass++){
  useMeasuredHeights(models,...args);
  assert.deepEqual(pair.map(b=>b.p),original);
  for(const b of pair){
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.r,'roofBitumen');
    assert.equal(b.rf.m,'shed');
    assert.ok(Math.abs(b.surveyRidge+b.yg+.14-1.825)<1e-6);
  }
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings(pair,dem,mats,bucket,grid,atlas);
const roof=bucket.buckets.get('roofBitumen');
assert.equal(roof.idx.length,12);
const base=-2.193,L=Math.hypot(2.5,1.6),a=2.5/L,c=1.6/L;
const pt=(u,d)=>[175.1+a*u-c*d,343.1+c*u+a*d];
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
for(let u=-.13;u<6.7;u+=.12){
  for(const v of [-.04,-3.47,-3.94,-5.7,-6.99]){
    assert.ok(grid.contains(...pt(u,v)));
    const height=base+6-distance(u,v,6,[0,-1,0]);
    assert.ok(Math.abs(height-1.813-.12*v)<.001,u+' '+v+' '+height);
  }
  assert.ok(!grid.contains(...pt(u,-7.12)));
  assert.ok(!grid.contains(...pt(u,.2)));
}
for(const [u,h,d] of [[4.31,1.64,.32],[.80,1.93,.16],[2.12,1.13,0],[.8,1.31,0]])
  assert.ok(Math.abs(distance(u,-10,h,[-c,0,a])-2.98-d)<.005);
for(const [v,h,d] of [[-4.2,1.72,.25],[-.7,1.21,.11],[-1.99,1.22,0],[-.7,2.1,0]]){
  const wall=-.17+.39*v/7.02;
  assert.ok(Math.abs(distance(-4,v,h,[a,0,c])-4-wall-d)<.005);
}
assert.ok(distance(-.99,-4.30,6,[0,-1,0])<3.12,'curved canopy');
console.log('2104 and 2107: two source records, one measured roof, two inset doors, two windows');
