import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderStation67} from '../src/engine/station67.js';

const read=name=>JSON.parse(file(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===5069),base=b.yg+.14,before=structuredClone(b);
assert.equal(b.h,11.41);
assert.equal(b.surveyRidge,18.79);
for(const patch of [{zbgis:true},{p:b.p.slice(1)},{p:[...b.p.slice(1),b.p[0]]},{rf:{m:'flat'}}])
  assert.equal(renderStation67({...b,...patch}),false);
const mats=new Proxy({},{get:(m,k)=>m[k]??=new THREE.MeshStandardMaterial({name:k,side:THREE.DoubleSide})});
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
const addTri=builder.addTri.bind(builder);
const dormerLights=[];
builder.addTri=(key,a,b,c,...args)=>{
  if(key==='winGlassModern'&&Math.abs(c[1]-base-10.71)<1e-4){
    for(const p of [a,b])assert.ok(Math.abs(p[1]-base-9.62)<1e-4);
    dormerLights.push(c);
  }
  addTri(key,a,b,c,...args);
};
buildLoD3Buildings([b],dem,mats,builder,grid,scan);
assert.equal(dormerLights.length,6);
assert.equal(new Set(dormerLights.map(p=>p.join(','))).size,6);
const obj=builder.buildMeshes(mats),V=THREE.Vector3;
for(const batch of builder.buckets.values())
  assert.ok(batch.pos.every(Number.isFinite)&&batch.nrm.every(Number.isFinite));
const [x,z]=b.p[3],[a,c]=b.p[4],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const P=(u,v,h)=>new V(x+u*dx+v*dz,base+h,z+u*dz-v*dx);
const ray=(from,dir)=>new THREE.Raycaster(from,dir).intersectObject(obj,true)[0];
const close=(v,w,e=.025)=>assert.ok(Math.abs(v-w)<e,v+' vs '+w);
const depth=(u,h,key,d)=>{
  const hit=ray(P(u,-6,h),new V(dz,0,-dx));
  assert.equal(hit.object.material.name,key,u+' '+h+' '+hit.object.material.name);
  close(hit.distance-6,d,.085);
};
for(const [u,v,h] of [[-2.99,8.8,18.79],[2,1.4,16.84],[9.65,1.64,5.9],[14,-1.62,3.61],
  [21.48,-.1,13.07],[33,13,4.72],[22,17,4.32],[16,8.82,15.11],[29,2.7,8.84]]){
  const hit=ray(P(u,v,25),new V(0,-1,0));
  close(hit.point.y-base,h,.055);
}
depth(1.63,8.75,'winGlassModern',.19);
depth(1.66,14.74,'plasterClean',-.117);
depth(5.25,2.28,'winGlassModern',.19);
depth(8.44,6.82,'winGlassModern',2.76);
depth(12.88,1.52,'winGlassModern',-2.02);
depth(20.96,9.21,'winGlassModern',-2.16);
depth(25.15,7.17,'winGlassModern',2.77);
depth(37.56,3.44,'winGlassModern',10.18);
for(const u of [3.7,9,20,30,39,42]){
  const inside=P(u,14,1.6),open=P(u,17.4,1.6);
  assert.ok(grid.contains(inside.x,inside.z));
  const pos={x:open.x,z:open.z};
  assert.ok(!grid.contains(pos.x,pos.z));
  assert.equal(grid.resolve({...pos},.87).hit,false);
  close(grid.ceilingAlong(pos,pos)-base,4.02);
  close(ray(open,new V(0,1,0)).point.y-base,4.02);
}
// Inspect the browser-only name board and keep a single texture on reload.
const orig=globalThis.document,labels=[];
try{
  globalThis.document={createElement:()=>({
    getContext:()=>({fillRect(){},fillText:text=>labels.push(text)}),
  })};
  for(let i=0;i<2;i++){
    const labelsBuilder=new BucketBuilder();
    buildLoD3Buildings([b],dem,mats,labelsBuilder,new SpatialCollisionGrid(),scan);
    const sign=labelsBuilder.buckets.get('railStationName67');
    assert.equal(sign.pos.length,18);
    assert.ok(sign.pos.some((y,k)=>k%3===1&&Math.abs(y-base-5.89)<1e-5));
  }
  assert.equal(mats.railStationName67.map.colorSpace,THREE.SRGBColorSpace);
  assert.deepEqual(labels,['RIMAVSKÁ  SOBOTA']);
}finally{
  if(orig===undefined)delete globalThis.document;
  else globalThis.document=orig;
}
assert.deepEqual(b,before);
console.log('Železničná 16/45 · 8 roofs, clocks, measured openings and open platform');
