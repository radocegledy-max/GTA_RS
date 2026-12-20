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
addKrala124(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addKrala124} from '../src/engine/krala124.js';
import records from '../src/data/krala124.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addKrala124([fresh],osm);
  assert.equal(fresh.krala124,undefined);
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
  assert.equal(b.c,'house');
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
  ray(4,1.32,3.21,'winGlassModern',-.15);
  ray(4,3.02,3.21,'winGlassModern',-.16);
  ray(4,4.91,3.19,'winGlassModern',-.17);
  ray(4,6.35,2.25,'winGlassModern',-.70);
  ray(4,9.33,1.71,'plasterClean',-.515);
  ray(4,9.20,3.25,'winGlassModern',-.16);
  ray(4,3.30,6.15,'winGlassModern',-.31);
  ray(4,7.63,6.12,'winGlassModern',-.34);
  ray(4,5.97,6.12,'plasterClean',.32);
  ray(3,6.51,2.91,'winGlassModern',-.19);
  ray(3,3.91,3.46,'plasterClean',.42);
  ray(3,8.82,3.47,'plasterClean',.42);
  ray(3,3.94,6.29,'plasterClean',.42);
  ray(3,8.50,6.29,'plasterClean',.42);
  ray(2,1.57,5.81,'winGlassModern',-.225);
  const height=(e,u,v)=>{
    const a=at(e,u,12,v);
    return 12-new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0].distance;
  };
  assert.ok(Math.abs(height(3,4.83,-10.88)-9.43)<.003);
  assert.ok(Math.abs(height(3,4.97,-2.34)-10.30)<.003);
  const step=v=>{
    const a=at(4,6.5,1.2,v);
    return 1.2-new THREE.Raycaster(a,new V(0,-1,0)).intersectObject(scene,true)[0].distance;
  };
  for(const [v,h] of [[.06,.61],[.22,.45],[.8,.29]])assert.ok(Math.abs(step(v)-h)<.003);
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('J. Kráľa 1286/22: timber gate, arched transom, full street bay, four side units, stacks and entrance steps.');
