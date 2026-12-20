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
const raw=read('rimavska-sobota-osm').buildings;
addOutbuildings(models,raw,dem);
const original=models.length;
addMladeze131(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addMladeze131} from '../src/engine/mladeze131.js';
import records from '../src/data/mladeze131.json' with {type:'json'};
assert.equal(records.length,4);
const [main,yard,garage,small]=records;
assert.deepEqual(records.map(r=>r.i),[2724,2732,6576,6577]);
assert.ok(raw.length>=6578);
assert.equal(raw[garage.i].zbgis,garage.ref);
assert.equal(raw[small.i].zbgis,small.ref);
for(const r of [main,yard]){
  const fresh=read('rs-buildings-3d').filter(q=>[2724,2732].includes(q.i));
  const osm=read('rimavska-sobota-osm').buildings;
  osm.length=garage.i;
  osm[garage.i-1]={p:[]};
  fresh.find(q=>q.i===r.i).p[0][0]+=.09;
  addMladeze131(fresh,osm,dem);
  assert.equal(fresh.length,2);
  assert.equal(osm.length,garage.i);
  assert.equal(fresh.find(q=>q.i===r.i).mladeze131,undefined);
}
const report=[];
function render(model){
  const builder=new BucketBuilder(),rings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(args[5]===true&&args[3]?.[1]===1)roof.push([a,b,c]);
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

for(const rec of records){
  const id=rec.i,b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  assert.equal(models.filter(q=>q.i===id).length,1);
  assert.deepEqual(p,rec.p);
  assert.deepEqual(raw[id].p,p);
  assert.equal(b.zbgis,rec.ref);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.c,id===2724?'house':'ancillary');
  assert.deepEqual(b.buFootprint,rec.official);
  const {scene,panels,roof,rings}=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[rec.ground]);
  assert.equal(roof.length,rec.section.t.length);
  assert.ok(Math.abs(Math.max(...roof.flat().map(([,h])=>h-base))-b.surveyRidge)<.001);
  const at=(edge,s,h,d)=>{
    const [x,z]=rec.body[edge],[a,c]=rec.body[(edge+1)%rec.body.length],L=Math.hypot(a-x,c-z);
    return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(a-x)*d/L+(c-z)*s/L);
  };
  const ray=(edge,s,h,mat,depth)=>{
    const start=at(edge,s,h,1.75),normal=at(edge,s,h,0).sub(start).normalize();
    const hit=new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
    assert.equal(hit?.object.material.name,mat,[id,edge,s,h,hit?.object.material.name].join('/'));
    assert.ok(Math.abs(hit.distance-(1.75-depth))<.004,[id,edge,s,h,hit.distance,depth].join('/'));
  };
  if(id===2724){
    for(const u of [1.73,6.53])ray(0,u,2.52,'winGlassModern',-.29);
    for(const u of [3.42,4.81,5.75])ray(0,u,5.38,'winGlassModern',-1.218);
    ray(0,4.20,4.80,'plasterClean',-.114);
    ray(0,4.25,2.45,'plasterClean',0);
    ray(5,2.08,2.77,'winGlassModern',-.40);
    for(const u of [3.52,5.13])ray(6,u,5.67,'winGlassModern',-.14);
    for(const u of [.58,1.81,7.88])ray(7,u,2.78,'winGlassModern',-.14);
    const a=at(5,.48,12,-5.27);
    const hit=new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0];
    assert.ok(Math.abs(12-hit.distance-9.43)<.003);
  }else if(id===2732){
    ray(1,1.56,1.64,'winGlassModern',-.14);
    ray(1,3.56,1.64,'plasterClean',-.09);
    ray(1,6.63,1.78,'winGlassModern',-.13);
  }else if(id===6576){
    for(const u of [1.485,4.13]){
      ray(0,u,2.74,'plasterClean',.13);
      ray(0,u+.14,2.74,'plasterClean',0);
    }
    ray(0,2.76,.48,'plasterClean',.01);
    ray(0,1.485,3.52,'plasterClean',.299);
    for(const [u,d] of [[1.82,.21],[4.26,.20]])ray(0,u,1.38,'plasterClean',-d);
    for(const u of [1.72,3.64])ray(1,u,1.93,'winGlassModern',-.12);
    const a=at(1,6.25,5.7,-4.92);
    const hit=new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0];
    assert.ok(Math.abs(5.7-hit.distance-4.46)<.05);
  }else{
    for(const u of [.23,1.36,2.98])ray(1,u,1.52,'plasterClean',0);
  }
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Mládeže 30, four structures, loggia, stepped roof, doors, collision rings.');
