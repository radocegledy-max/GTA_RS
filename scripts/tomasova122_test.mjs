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
addTomasova122(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addTomasova122} from '../src/engine/tomasova122.js';
import records from '../src/data/tomasova122.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addTomasova122([fresh],osm);
  assert.equal(fresh.tomasova122,undefined);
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
    const [x,z]=rec.body[edge],[a,c]=rec.body[(edge+1)%p.length],L=Math.hypot(a-x,c-z);
    return new V(x+(a-x)*s/L-(c-z)*d/L,base+h,z+(a-x)*d/L+(c-z)*s/L);
  };
  const ray=(edge,s,h,mat,depth)=>{
    const start=at(edge,s,h,1.52),normal=at(edge,s,h,0).sub(start).normalize();
    const hit=new THREE.Raycaster(start,normal).intersectObject(scene,true)[0];
    assert.equal(hit?.object.material.name,mat,[id,edge,s,h,hit?.object.material.name].join('/'));
    assert.ok(Math.abs(hit.distance-(1.52-depth))<.004,[id,edge,s,h,hit.distance,depth].join('/'));
  };
  if(id===1425){
    ray(0,2.38,2.34,'plasterClean',-.091);
    ray(0,6.61,2.34,'winGlassModern',-.26);
    ray(0,7.44,2.34,'plasterClean',-.091);
    ray(0,5.08,5.70,'winGlassModern',-.53);
    ray(0,5.12,4.35,'plasterClean',.22);
    ray(2,10.05,2,'plasterClean',0);
  }else{
    ray(2,8.35,2.19,'winGlassModern',-.22);
    ray(3,5.32,2.22,'winGlassModern',-.22);
    ray(3,7.24,2.14,'winGlassModern',-.22);
    ray(3,2.15,4.82,'winGlassModern',-.29);
    ray(3,3.54,4.71,'winGlassModern',-.27);
    ray(3,5.19,4.71,'winGlassModern',-.24);
    ray(3,6.32,4.87,'winGlassModern',-.28);
    ray(3,4.11,7.25,'winGlassModern',-.15);
    ray(3,2.15,3.11,'plasterClean',.85);
    ray(3,2.15,4.23,'plasterClean',.788);
    ray(3,1.26,1.34,'plasterClean',.835);
  }
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Tomášová BU 1064715 and 1064207, exact roof profiles, 11 openings and both ground collisions.');
