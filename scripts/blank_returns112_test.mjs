import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;
import {prepareHouseFronts50} from '../src/engine/houseFronts50.js';
for(const [id,i,front,centres] of [[1448,5,0,[3]],[1034,6,5,[2.26,6.78,11.3,15.81]]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  assert.deepEqual(b.sectionWindows[i][1],[]);
  assert.equal(b.sectionWindows[i][3],'SRF1');
  const stale=structuredClone(b);
  delete stale.sectionWindows[i];
  stale.p[i][1]+=.15;
  prepareHouseFronts50([stale]);
  assert.equal(stale.sectionWindows[i],undefined);
  const builder=new BucketBuilder(),rings=[];
  const instances=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}},scan);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[p]);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  const at=(edge,s,h)=>{
    const [x,z]=p[edge],[u,v]=p[(edge+1)%p.length];
    const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
    const start=new V(x+dx*s-dz*1.52,base+h,z+dz*s+dx*1.52);
    return new THREE.Raycaster(start,new V(dz,0,-dx)).intersectObject(scene,true)[0];
  };
  for(const s of centres)for(const d of [-.42,0,.42])for(const h of [1.32,1.8,2.4]){
    const q=at(i,s+d,h);
    assert.equal(q?.object.material.name,'plasterClean',[id,i,s,d,h]);
    assert.ok(Math.abs(q.distance-1.52)<.001);
  }
  // The actual street lights next door to each solid wall stay glazed.
  const openings=b.sectionWindows[front][1];
  assert.equal(openings.length,id===1448 ? 3 : 2);
  for(const [l,y,r,t]of openings){
    const q=at(front,l+.22*(r-l),y+.38*(t-y));
    assert.equal(q?.object.material.name,'winGlassModern',[id,front,l,q?.object.material.name]);
  }
}
console.log('Sedliacka 40 and J. Kráľa 12: 5 false windows removed, 5 street windows retained.');
