import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {surveyedPanels} from '../src/engine/adstudio.js';
import {jobal2629 as sign,jobalPaint} from '../src/engine/jobal2629.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d').filter(q=>[2629,2634].includes(q.i));
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const dem=new DemField(read('rimavska-sobota-dem'));
const b=models.find(q=>q.i===2629),base=b.yg+.14;
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings(models,dem,mats,bucket,grid,atlas);
const V=THREE.Vector3,wall=bucket.buckets.get('plasterClean'),list=[];
assert.equal(surveyedPanels(2629).length,1);
assert.ok(Math.abs(dem.heightAt(sign.x,sign.z)+sign.yOff-base-8.83)<.001);
for(let i=0;i<wall.idx.length;i+=3){
  const vec=k=>[0,1,2].map(j=>new V().fromArray(wall[k],3*wall.idx[i+j]));
  list.push({points:vec('pos'),color:vec('col')[0]});
}
function wallColor(i,u,h,depth=0){
  const [x,z]=b.p[i],[X,Z]=b.p[(i+1)%b.p.length],len=Math.hypot(X-x,Z-z),a=(X-x)/len,c=(Z-z)/len;
  const eye=new V(x+a*u-c*depth,base+h,z+c*u+a*depth),ray=new THREE.Ray(eye,new V(c,0,-a));
  const hit=list.find(({points})=>ray.intersectTriangle(...points,false,new V())?.distanceTo(eye)<depth+.001);
  assert.ok(hit,[i,u,h]);
  return hit.color.x>hit.color.y*2;
}
for(const u of [1.13,2.98,4.83])for(const h of [6.53,8.83,11.13])assert.equal(wallColor(16,u,h,.018),false);
assert.equal(wallColor(16,6.11,7.23,.05),true);
assert.equal(wallColor(0,.35,7.23,.05),true);
assert.equal(wallColor(1,.17,7.23,.05),true);
assert.equal(wallColor(1,1.21,7.23,.05),false);
// Look up from the car side of the adjoining shop. Neither the low
// roof nor the return itself should obscure the name at the top.
const cam=new V(sign.viewX,base+2.35,sign.viewZ);
const centre=new V(sign.x,dem.heightAt(sign.x,sign.z)+sign.yOff,sign.z);
const normal=new V(Math.sin(sign.rotY),0,Math.cos(sign.rotY));
assert.ok(normal.dot(cam.clone().sub(centre))>15);
for(const dx of [-1.23,1.3]){
  const mark=centre.clone().add(new V(Math.cos(sign.rotY)*dx,1.22,-Math.sin(sign.rotY)*dx));
  const ray=new THREE.Ray(cam,mark.clone().sub(cam).normalize());
  for(const [key,q] of bucket.buckets)for(let k=0;k<q.idx.length;k+=3){
    const tri=[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]));
    const pt=ray.intersectTriangle(...tri,false,new V());
    if(pt)assert.ok(cam.distanceTo(pt)>cam.distanceTo(mark),[dx,key,cam.distanceTo(pt)]);
  }
}
const text=[];
const ctx=new Proxy({measureText:s=>({width:s.length*36}),fillText:s=>text.push(s)},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
try{
  assert.equal(jobalPaint({...sign,title:'iné'}),undefined);
  assert.equal(jobalPaint(sign).width,740);
  assert.deepEqual(text,['JOBAL','STAV','stavebné práce','komplexná obnova','bytových domov','úpravy interiérov']);
}finally{delete globalThis.document;}
console.log('Školská 10 · party wall above #2634, red return and replaceable painted text');
