import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=name=>JSON.parse(file(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===5045),base=b.yg+.14,before=structuredClone(b);
assert.equal(b.h,4.68);
assert.equal(b.surveyRidge,8.1552);
const mats=new Proxy({},{get:(m,k)=>m[k]??=new THREE.MeshStandardMaterial({name:k,side:THREE.DoubleSide})});
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
buildLoD3Buildings([b],dem,mats,builder,grid,scan);
const obj=builder.buildMeshes(mats),V=THREE.Vector3;
for(const batch of builder.buckets.values())
  assert.ok(batch.pos.every(Number.isFinite)&&batch.nrm.every(Number.isFinite));
const box=new THREE.Box3().setFromObject(obj);
assert.ok(Math.abs(box.max.y-base-9.67)<.002);
function edge(j){
  const [x,z]=b.p[j],[a,c]=b.p[j+1],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  return {L,P:(u,y,v)=>new V(x+u*dx-v*dz,base+y,z+u*dz+v*dx),N:new V(dz,0,-dx)};
}
for(const [j,xs] of [[26,[2.56,6.51,8.73]],[28,[edge(28).L/2]],[30,[1.21,3.43,7.40]]]){
  const {P,N}=edge(j);
  const ray=(u,h)=>new THREE.Raycaster(P(u,h,2),N).intersectObject(obj,true)[0];
  for(const u of xs){
    const glass=ray(u+.2,j===28?2.91:1.75);
    assert.equal(glass.object.material.name,'winGlassModern');
    assert.ok(Math.abs(glass.distance-2-(j===28?1.17:.26))<.002);
    assert.equal(ray(u+.2,j===28?1.45:3.37).object.material.name,'plasterClean');
    const p=P(u,1,-1.4);
    assert.ok(grid.contains(p.x,p.z));
  }
}
const {P}=edge(26);
for(const u of [4,6.7,16,19]){
  for(const v of [.33,1.3,2.1,2.6]){
    const hit=new THREE.Raycaster(P(u,20,-v),new V(0,-1,0)).intersectObject(obj,true)[0];
    assert.ok(hit.object.material.name.includes('roofBrownTile'));
    assert.ok(Math.abs(hit.point.y-base-4.68-v*1.66/2.64)<.11);
  }
}
assert.deepEqual(b,before);
console.log('2627 · measured front, three + three panes, recessed door and two hip sections');
