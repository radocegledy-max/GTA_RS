import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {surveyedPanels} from '../src/engine/adstudio.js';
import {prepareWorkshop2800} from '../src/engine/workshop2800.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(q=>q.i===2800),source=structuredClone(b.p);
for(const q of [{square:true},{zbgis:true},{p:b.p.slice(1)},{ho:[[]]}]){
  const other={...b,use:'industrial',...q},before=structuredClone(other);
  assert.equal(prepareWorkshop2800(other),false);
  assert.deepEqual(other,before);
}
const args=[read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates')];
useMeasuredHeights([b],...args);
const once=structuredClone(b);
for(let load=0;load<2;load++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(once,b);
}
assert.deepEqual(source,b.source2043);
assert.equal(b.h,4.4);
assert.equal(b.surveyRidge,6.57);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const V=THREE.Vector3,grid=new SpatialCollisionGrid(),bucket=new BucketBuilder(),tris=[];
const base=b.yg+.14,L=Math.hypot(34.9,59.2),a=34.9/L,c=-59.2/L;
const at=(u,v)=>[108.2-a*u+c*v,340.3-c*u-a*v];
buildLoD3Buildings([b],dem,mats,bucket,grid);
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
const hit=(u,v,y,dir,mat,d)=>{
  const [x,z]=at(u,v);
  const ray=new THREE.Ray(new V(x,base+y,z),new V(...dir));
  let best=Infinity,key='';
  for(const candidate of tris){
    const p=ray.intersectTriangle(...candidate.t,false,new V());
    if(p&&p.distanceTo(ray.origin)<best){best=p.distanceTo(ray.origin);key=candidate.key;}
  }
  assert.equal(key,mat);
  assert.ok(Math.abs(best-d)<.016,[u,v,y,d,best]);
};
for(const [u,v,h] of [[1,1.28,4.4],[32,7.9,6.57],[65,14.52,4.4],[72,12,4.61]]){
  hit(u,v,10,[0,-1,0],'rs_roofFlatWhite',10-h);
}
for(const [u,d] of [[5.88,.19],[9.2,.2],[12.52,.24],[15.84,.16]]){
  hit(u-.22,.28,2.1,[c,0,-a],'sashPane',1+d);
}
for(const [v,y,d] of [[4.24,2.56,.16],[6.92,1.75,.19],[8.68,2.56,.16],[11.05,2.56,.16]]){
  hit(-1,v,y,[-a,0,-c],'sashPane',1+d);
}
for(const v of [2.35,3.56,4.79,5.86,6.96,8.08])assert.ok(grid.contains(...at(68.84,v)));
assert.ok(grid.contains(...at(64,5)));
assert.ok(!grid.contains(...at(67,5)));
assert.ok(!grid.contains(...at(30,.48)));
assert.ok(grid.contains(...at(30,1.68)));
const panels=surveyedPanels(2800);
assert.equal(panels.length,2);
for(const [j,u,v,h] of [[0,-.23,7.9,5.32],[1,3.1,1.12,2.95]]){
  const [x,z]=at(u,v),p=panels[j];
  assert.ok(Math.hypot(x-p.x,z-p.z)<.001);
  assert.ok(Math.abs(dem.heightAt(x,z)+p.yOff-base-h)<.001);
}
console.log('2800: three loads, both roof slopes, eight inset panes, six upright colliders and two editable signs.');
