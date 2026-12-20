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
import {renderTrzna117} from '../src/engine/trzna117.js';
import profiles from '../src/data/house-sides67.json' with {type:'json'};
const b=models.find(q=>q.i===2723),base=b.yg+.14,p=structuredClone(b.p);
assert.ok(Math.abs(b.surveyRidge-10.01)<.03);
for(const change of [m=>m.p[6][0]+=.08,m=>m.h+=.07,m=>m.sectionWindows[6]=[6.74,[],null],m=>m.zbgis=true]){
  const stale=structuredClone(b);
  change(stale);
  assert.equal(renderTrzna117(stale),false);
}
function render(model){
  const builder=new BucketBuilder(),rings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(key.toLowerCase().includes('roof'))roof.push([a,b,c]);
    tri(key,a,b,c,...args);
  };
  builder.addPanel=(key,P,...args)=>{
    if(key==='plasterClean')panels.push(P);
    panel(key,P,...args);
  };
  const instances=buildLoD3Buildings([model],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  return {scene,panels,roof,rings};
}
const {scene,panels,roof,rings}=render(b);
assert.deepEqual(p,b.p);
assert.deepEqual(rings[0],p);
assert.equal(rings.length,3);
assert.equal(roof.length,12);
assert.equal(panels.length,p.length);
assert.equal(panels[3].length,4+12*4);
assert.equal(panels[6].length,4+4*4);
const at=(edge,s,h,d)=>{
  const [x,z]=p[edge],[a,c]=p[(edge+1)%p.length],L=Math.hypot(a-x,c-z);
  return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(c-z)*s/L+(a-x)*d/L);
};
const ray=(edge,s,h,d=.65)=>{
  const start=at(edge,s,h,d),normal=at(edge,s,h,0).sub(start).normalize();
  return new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
};
for(const [l,y,r,t]of profiles['2723_3'].openings){
  const hit=ray(3,l+.31*(r-l),y+.38*(t-y));
  assert.equal(hit?.object.material.name,'winGlassModern',[l,y]);
  assert.ok(Math.abs(hit.distance-.81)<.003);
}
for(const [edge,s,h]of [[1,2.1,2.65],[5,3.35,2.55],[6,2.76,3.12],[6,4.4,3.12],
                         [9,1.96,5.55],[9,5.84,5.55],[9,9.85,5.55],[9,13.89,5.55]]){
  assert.equal(ray(edge,s,h)?.object.material.name,'winGlassModern',[edge,s,h]);
}
for(const [j,s]of [1.08,6.12].entries()){
  const hit=ray(6,s,2.03);
  assert.equal(hit?.object.material.name,j?'plasterClean':'winGlassModern');
  assert.ok(Math.abs(hit.distance-.86)<.002);
  const ring=rings[j+1];
  assert.ok(Math.abs(Math.hypot(...ring[0].map((x,i)=>x-ring[1][i]))-2.57)<.001);
  const step=d=>new THREE.Raycaster(at(6,s,2.4,d),new V(0,-1,0)).intersectObject(scene,true)[0]?.point.y-base;
  let previous=step(.51);
  assert.ok(Math.abs(previous-1.16)<.001);
  for(let n=0;n<7;n++){
    const y=step(.83+(n+.5)*1.74/7);
    assert.ok(previous-y>.13&&previous-y<.22,[n,y,previous]);
    previous=y;
  }
}
assert.equal(ray(6,3.46,5.53)?.object.material.name,'plasterClean');
const heights=roof.map(t=>Math.max(...t.map(P=>P[1]-base)));
assert.equal(heights.filter(y=>Math.abs(y-6.36)<.03).length,8);
assert.equal(heights.filter(y=>Math.abs(y-10.01)<.03).length,4);
// Exercise the original mansard fallback by adding a local override on
// the blind party wall. This does not change the building plan.
const legacy=structuredClone(b);
legacy.surveyRidge=9.88;
legacy.rise=3.14;
legacy.sectionWindows[0]=[b.h,[],null];
const previous=render(legacy);
assert.ok(previous.roof.length>0);
if(process.argv.includes('--report'))console.log(JSON.stringify({p,base,roof,legacy:previous.roof}));
else console.log('Tržná 5: three gables, four stacks, two raised doorways, 16 steps, 12 original and eight newly located windows.');
