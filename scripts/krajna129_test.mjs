import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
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
addKrajna129(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addKrajna129} from '../src/engine/krajna129.js';
import records from '../src/data/krajna129.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addKrajna129([fresh],osm);
  assert.equal(fresh.krajna129,undefined);
}
const report=[];
function render(model){
  const builder=new BucketBuilder(),rings=[],ceilings=[],panels=[],roof=[];
  const tri=builder.addTri.bind(builder),panel=builder.addPanel.bind(builder);
  builder.addTri=(key,a,b,c,...args)=>{
    if(args[5]===true&&args[3]?.[1]===1)roof.push([a,b,c]);
    tri(key,a,b,c,...args);
  };
  builder.addPanel=(key,P,...args)=>{
    if(key==='plasterClean')panels.push(P);
    panel(key,P,...args);
  };
  const instances=buildLoD3Buildings([model],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){},addCeiling(p,y){ceilings.push([p,y]);}},scan);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  return {scene,panels,roof,rings,ceilings};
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
  const {scene,panels,roof,rings,ceilings}=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[rec.ground,...rec.posts]);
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
  ray(1,2.13,2.35,'winGlassModern',-.29);
  ray(1,5.93,2.35,'winGlassModern',-.27);
  ray(1,2.13,5.15,'winGlassModern',-.16);
  ray(1,2.39,7.02,'winGlassModern',-.19);
  ray(1,5.96,5.32,'winGlassModern',-1.15);
  ray(2,5.45,2.65,'winGlassModern',-.17);
  ray(2,7.15,2.65,'winGlassModern',-.19);
  assert.deepEqual(ceilings,[[rec.upper,base+3.43]]);
  const grid=new SpatialCollisionGrid();
  for(const p of rings)grid.addPolygon(p);
  for(const p of rec.posts){
    const c=p.reduce(([x,z],[a,b])=>[x+a/4,z+b/4],[0,0]);
    assert.ok(grid.contains(...c));
  }
  const [a,c]=rec.upper[2],[u,v]=rec.upper[3],L=Math.hypot(u-a,v-c);
  for(let j=0;j<=96;j++){
    const s=2.67,t=-.05-j/10,x=a+((u-a)*s-(v-c)*t)/L,z=c+((v-c)*s+(u-a)*t)/L;
    assert.ok(!grid.contains(x,z)&&!grid.resolve({x,z},1.06).hit);
    const ray=new THREE.Raycaster(new V(x,base+1.5,z),new V(0,1,0));
    const hit=ray.intersectObject(scene,true)[0];
    assert.ok(Math.abs(hit.distance-1.93)<.01,[j,hit.distance,hit.object.material.name].join(':'));
  }
  report.push({id,p,base,roof,ground:rec.ground});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Krajná 12: lower openings, dormer, two balconies and clearance under the upper floor.');
