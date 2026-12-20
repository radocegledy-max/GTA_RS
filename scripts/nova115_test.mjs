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
import {addOutbuildings} from "../src/engine/outbuildings.js";
addOutbuildings(models,read("rimavska-sobota-osm").buildings,dem);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;
import {apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
const b=models.find(q=>q.i===2607),p=structuredClone(b.p),base=b.yg+.14;
const terrain=(x,z)=>dem.surfaceAt(x,z)-base;
const [x,z]=p[2],[a,c]=p[3],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const bays=apartmentLayout(b,2,s=>terrain(x+s*dx,z+s*dz));
assert.equal(bays.length,2);
assert.equal(apartmentLayout(b,3,()=>0).length,8);
assert.equal(b.series.entrances[0].edge,1);
const doors=blockEntrance(b,null,terrain);
assert.equal(doors.stairs.length,1);
const builder=new BucketBuilder(),rings=[];
const instances=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
assert.deepEqual(p,b.p);
assert.ok(rings.some(q=>JSON.stringify(q)===JSON.stringify(p)));
const scene=builder.buildMeshes(mats);
scene.add(instances);
scene.updateMatrixWorld(true);
const ray=(s,h)=>{
  const origin=new V(x+dx*s-dz*.72,base+h,z+dz*s+dx*.72);
  return new THREE.Raycaster(origin,new V(dz,0,-dx)).intersectObject(scene,true)[0];
};
for(const [row,q]of bays.entries()){
  assert.ok(q.source==='survey'&&!q.balcony&&q.kind==='window');
  assert.ok(Math.abs((q.l+q.r)/2-3.85)<.001);
  assert.ok(Math.abs(q.b-2.31-2.99*row)<.001);
  const h=q.b+.65;
  for(const s of [3.51,4.19])assert.equal(ray(s,h)?.object.material.name,'winGlassModern');
  for(const s of [1.63,4.89,8.15])assert.equal(ray(s,h)?.object.material.name,'plasterClean');
}
if(process.argv.includes('--report'))console.log(JSON.stringify({p,base,bays}));
else console.log('Nová 1: one pair on the return, all eight front windows and the rear entry retained');
