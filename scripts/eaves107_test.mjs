import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const b=models.find(q=>q.i===3666),p=structuredClone(b.p);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
assert.equal(b.surveyRidge,7.17);
assert.equal(b.h,5.02);
const base=b.yg+.14,bucket=new BucketBuilder(),rings=[];
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(q){rings.push(q);}},survey);
assert.deepEqual(p,b.p);
assert.ok(rings.some(q=>JSON.stringify(q)===JSON.stringify(p)));
const scene=bucket.buildMeshes(mats),V=THREE.Vector3;
const {x,z,tx,tz,outer}=b.publicRoof52;
const ax=Math.min(...outer.map(q=>q[0])),az=Math.max(...outer.map(q=>q[1]));
const pos=(u,v,h)=>new V(x+tx*(u+ax)+tz*(az-v),base+h,z+tz*(u+ax)-tx*(az-v));
const hit=(u,v,d=-1)=>new THREE.Raycaster(pos(u,v,d<0?12:3.72),new V(0,d,0))
  .intersectObject(scene,true)[0];
const close=(a,q)=>assert.ok(Math.abs(a-q)<.002,[a,q]);
close(hit(5.74,7.3).point.y-base,7.17);
close(hit(5.74,2.1).point.y-base,5.9732);
close(hit(2.74,8).point.y-base,6.24);
close(hit(8.74,8).point.y-base,6.24);
for(const [u,v]of [[-.77,5.9],[12.25,4.8],[5.3,-.44],[8.3,11.58]]){
  const above=hit(u,v),below=hit(u,v,1);
  assert.equal(above.object.material.name,'rs_roofSlate');
  assert.equal(below.object.material.name,'trimWhite');
  close(above.point.y-below.point.y,.14);
}
for(const [u,v]of [[-1.08,5.9],[12.65,4.8],[5.3,-.74],[8.3,11.92]])
  assert.equal(hit(u,v),undefined);
const roof=bucket.buckets.get('rs_roofSlate'),triangles=[];
for(let i=0;i<roof.idx.length;i+=3)triangles.push([0,1,2].map(j=>
  new V().fromArray(roof.pos,3*roof.idx[i+j]).toArray()));
assert.equal(triangles.length,5);
if(process.argv.includes('--report'))console.log(JSON.stringify({triangles,p,base}));
else console.log('3666 roof, gable, hip, four soffits, polygon and collider OK');
