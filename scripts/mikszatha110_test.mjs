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
const id=5018;
const b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
const builder=new BucketBuilder(),rings=[];
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}},scan);
assert.deepEqual(p,b.p);
assert.deepEqual(rings,[p]);
const scene=builder.buildMeshes(mats);
assert.ok(['5018_3','5018_7'].every(key=>survey.photoKeys.includes(key)));
assert.ok(['5018_4','5018_5'].every(key=>survey.facades[key]));
assert.equal(b.sectionWindows[3][2],2.67);
assert.deepEqual(b.sectionWindows[7][1],[[1.04,2.21,3.26,3.64]]);
for(const i of [3,4,5,7]){
  const [x,z]=p[i],[u,v]=p[i+1];
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
  const at=(s,h,material='plasterClean')=>{
    const start=new V(x+dx*s-dz*1.52,base+h,z+dz*s+dx*1.52);
    const q=new THREE.Raycaster(start,new V(dz,0,-dx)).intersectObject(scene,true)[0];
    assert.equal(q?.object.material.name,material,[i,s,h,material,q?.object.material.name]);
    return q;
  };
  const paint=(s,h)=>{
    const hit=at(s,h);
    return new THREE.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  };
  assert.equal(paint(1.13,1.17),'c7a89c');
  assert.equal(paint(1.13,1.48),'a19a76');
  if(i===4){
    for(let s=1.2;s<2.93;s+=.07)for(const h of [1.73,2.14,2.64])at(s,h);
  }
  if(i===5){
    for(const s of [1.79,2.35,3.26,3.91])for(const h of [2.33,2.81,3.53])
      assert.ok(Math.abs(at(s,h,'sashPane').distance-1.68)<.001);
    for(const s of [1.58,2.84,4.1])at(s,2.97);
    for(const h of [2.01,3.81])at(2.42,h);
  }
  if(i===3)at(2.67,2.58,'winGlassModern');
  if(i===7)assert.ok(at(2.16,.65).distance<1.50);
}
console.log('K. Mikszátha 71: clear side return, two lights, vent, transom and continuous plinth.');
