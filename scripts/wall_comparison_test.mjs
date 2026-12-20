import {wallCamera} from '../src/engine/wallComparison.js';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=k=>JSON.parse(readFileSync(new URL('../public/data/'+k+'.json',import.meta.url)));
const originals=new Map(data('rs-buildings-3d').map(b=>[b.i,b]));
const atlas=data('rs-scan-facades'),photos=new Set(atlas.photoKeys);
let checked=0,withPhoto=0;
for(const [key,rect] of Object.entries(atlas.facades)){
  const [id,edge]=key.split('_').map(Number),b=originals.get(id);
  const [i,left,low,right,high]=rect;
  assert.ok(atlas.atlases[i] && left>=0 && right<=1 && low>=0 && high<=1 && high>low && right>left,key);
  if(!b || id===2795)continue;
  const view=wallCamera(b,edge);
  assert.ok(view?.aspect>0,key);
  for (const k of [0,1]) for(const j of [0,1]){
    const [x,z]=b.p[(edge+k)%b.p.length];
    const v=new THREE.Vector3(x,b.yg+.14+j*b.h,z).project(view.camera);
    assert.ok(Math.abs(v.x-(2*k-1))<1e-6 && Math.abs(v.y-(2*j-1))<1e-6 && Math.abs(v.z)<1,key);
  }
  ++checked;
  if(photos.has(key))++withPhoto;
}
assert.ok(checked>4200 && withPhoto>1900);
console.log({checked,withPhoto});

// For new panoramic crops verify both axes of the real model's orthographic
// camera. A crop can include the gable above the original eave.
const reviews=JSON.parse(readFileSync(new URL('../src/data/wall-reviews.json',import.meta.url)));
import {addOutbuildings} from '../src/engine/outbuildings.js';
const surveyPlans=data('rs-buildings-3d');
addOutbuildings(surveyPlans,data('rimavska-sobota-osm').buildings,new DemField(data('rimavska-sobota-dem')));
const plans=captureWallPlans(surveyPlans, new Map(originals));
const blends=JSON.parse(readFileSync(new URL('../src/data/wall-blends.json',import.meta.url)));
const report=new Map(data('rs-city-audit').buildings.map(r=>[r.id,r]));
function pointOnPhotoPlane(p,x,z,u,v,t,crop){
  if(!crop.modelPlane)return p;
  const [slope,offset]=crop.modelPlane,L=Math.hypot(u-x,v-z);
  const normal=new THREE.Vector3(z-v,0,u-x).normalize();
  return p.addScaledVector(normal,offset+t*L*slope);
}
assert.ok(Object.keys(reviews).length>=16);
for(const [key,crop] of Object.entries({...reviews,...blends})){
  const [id,edge]=key.split('_').map(Number),b=plans.get(id);
  const {left,right,base,top}=crop;
  const [x,z]=b.p[edge],[u,v]=b.p[(edge+1)%b.p.length];
  const view=wallCamera(b,edge,crop);
  assert.ok(report.get(id).photoCrops.includes(edge),key);
  assert.ok(view?.aspect>0,key);
  if(blends[key]){
    assert.ok(!reviews[key] && crop.composite && crop.correlation>.45 && !crop.eye,key);
    assert.ok(report.get(id).blendedCrops.includes(edge),key);
  }else assert.ok(Math.abs(crop.slope)<=.16,key);
  const image=readFileSync(new URL('../public/textures/wall-reviews/'+key+'.jpg',import.meta.url));
  assert.equal(image.readUInt16BE(),0xffd8,key);
  // JPEG dimensions from the baseline/extended frame, independent of EXIF.
  let j=2;
  while(j+9<image.length && ![0xc0,0xc1,0xc2].includes(image[j+1])){
    assert.equal(image[j],0xff,key);
    j+=2+image.readUInt16BE(j+2);
  }
  const h=image.readUInt16BE(j+5),w=image.readUInt16BE(j+7);
  if(key==='5759_2')assert.equal(h,50,'Retain the native resolution of the short wall');
  assert.ok(w>50 && (h>50 || key==='5759_2') && Math.abs(view.aspect*h-w)<(1+view.aspect)*.501,key);
  for(const [xu,t] of [[-1,left],[1,right]]) for(const [yv,h] of [[-1,base],[1,top]]){
    const location=t+(crop.shiftAlong??0)/Math.hypot(u-x,v-z);
    const pt=new THREE.Vector3(x+(u-x)*location,b.yg+.14+h,z+(v-z)*location);
    const p=pointOnPhotoPlane(pt,x,z,u,v,location,crop).project(view.camera);
    assert.ok(Math.abs(p.x-xu)<1e-6 && Math.abs(p.y-yv)<1e-6 && Math.abs(p.z)<1,key);
  }
  assert.equal(wallCamera(b,edge,{...crop,base:top}),null);
  assert.equal(wallCamera(b,edge,{...crop,left:right}),null);
}
console.log({panoramicCrops:Object.keys(reviews).length});

// The Cukrovarská 38 gate is beside the replacement building footprint.
// Keep both its side and the three windows in the same comparison frame.
import {captureWallPlans} from '../src/engine/wallComparison.js';
import {prepareHousesBu60} from '../src/engine/housesBu60.js';
import {DemField} from '../src/engine/dem.js';
{
  const b=structuredClone(originals.get(4272)),plans=captureWallPlans([b]);
  const before=wallCamera(b,3);
  assert.ok(photos.has('4272_3'));
  prepareHousesBu60([b],[],new DemField(data('rimavska-sobota-dem')));
  captureWallPlans([b],plans);
  assert.equal(b.p.length,5);
  assert.equal(plans.get(4272).p.length,8);
  assert.ok(Math.abs(wallCamera(b,3).aspect-before.aspect)>.1);
  const kept=wallCamera(plans.get(4272),3);
  assert.equal(kept.aspect,before.aspect);
  assert.deepEqual(kept.camera.matrixWorld,before.camera.matrixWorld);
}

// Even if the scanner stood beyond the left end of the facade, all
// objects intersected by one camera ray must land on the same pixel.
for(const [key,crop] of Object.entries(reviews)){
  if(!crop.eye) continue;
  const [id,edge]=key.split('_').map(Number),b=plans.get(id);
  const [x,z]=b.p[edge],[u,v]=b.p[(edge+1)%b.p.length];
  const {camera}=wallCamera(b,edge,crop);
  assert.ok(camera.isPerspectiveCamera,key);
  const mid=(crop.left+crop.right)/2;
  const p=new THREE.Vector3(x+(u-x)*mid,b.yg+.14+(crop.base+crop.top)/2,z+(v-z)*mid);
  pointOnPhotoPlane(p,x,z,u,v,mid,crop);
  const direction=p.clone().sub(camera.position).normalize();
  for(const d of [-.4,0,1.85]){
    const q=p.clone().addScaledVector(direction,d);
    const uv=q.clone().project(camera);
    assert.ok(Math.hypot(uv.x,uv.y)<1e-6 && Math.abs(uv.z)<1,key);
    assert.ok(q.distanceTo(uv.unproject(camera))<1e-6,key);
  }
  assert.equal(wallCamera(b,edge,{...crop,eye:[0,1,0]}),null);
  assert.ok(wallCamera(b,edge,{...crop,eye:null}).camera.isOrthographicCamera);
}
assert.ok(reviews['2757_0'].eye[0]<0);

// A wider crop must be supported by an explicit surveyed extension.
{
  const face=reviews['2793_7'],b=originals.get(2793);
  assert.ok(face.left<0 && face.extensionBefore===3.24);
  for(const before of [0,-1,3.2,Infinity,NaN]) {
    assert.equal(wallCamera(b,7,{...face,extensionBefore:before}),null);
  }
  assert.equal(wallCamera(b,7,{...face,modelPlane:[NaN,0]}),null);
}

// The Mlynská rear elevation spans two records. The neighbouring door
// blocks the left part of the gate. Retain the visible right-hand jamb.
{
  const face=reviews['2107_2'],b=plans.get(2107);
  assert.ok(face.left>=.63 && face.right>1 && face.extensionAfter===.66);
  for(const after of [0,-1,.65,3,Infinity,NaN]) {
    assert.equal(wallCamera(b,2,{...face,extensionAfter:after}),null);
  }
  assert.ok(wallCamera(b,2,face).camera.isPerspectiveCamera);
}
