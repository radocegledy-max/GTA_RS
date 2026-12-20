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
addTolsteho134(models,raw,dem);
assert.equal(models.length,original);
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;

import {addTolsteho134} from '../src/engine/tolsteho134.js';
import records from '../src/data/tolsteho134.json' with {type:'json'};
for(const r of records){
  const fresh=read('rs-buildings-3d').find(q=>q.i===r.i),osm=read('rimavska-sobota-osm').buildings;
  fresh.p[0][0]+=.09;
  addTolsteho134([fresh],osm);
  assert.equal(fresh.tolsteho134,undefined);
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
  assert.deepEqual(rings,[rec.ground,rec.post]);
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
  ray(0,2.46,2.68,'winGlassModern',-.53);
  ray(0,7.26,2.62,'winGlassModern',-.53);
  ray(2,.68,2.46,'winGlassModern',-.24);
  ray(3,1.08,2.37,'winGlassModern',-.35);
  ray(0,4.02,2.68,'plasterClean',0);
  assert.deepEqual(ceilings,[[rec.deck,base+3.83]]);
  const grid=new SpatialCollisionGrid();
  for(const p of rings)grid.addPolygon(p);
  const center=rec.post.reduce(([x,z],[a,b])=>[x+a/4,z+b/4],[0,0]);
  assert.ok(grid.contains(...center));
  const vertical=(origin,dy,tag)=>{
    const hit=new THREE.Raycaster(origin,new V(0,Math.sign(dy),0)).intersectObject(scene,true)[0];
    assert.ok(hit&&Math.abs(hit.distance-Math.abs(dy))<.006,[tag,hit?.distance,dy].join('/'));
  };
  for(let j=0;j<8;j++){
    const p=at(1,2.93+(j+.5)*.3115,2.75,.71);
    assert.ok(grid.contains(p.x,p.z));
    vertical(p,.22+.16*j-2.75,'stair '+j);
  }
  for(let k=0;k<8;k++){
    const p=at(1,.70+.26*k,1.5,.71);
    assert.ok(!grid.contains(p.x,p.z));
    vertical(p,3.83-1.5,'under balcony');
  }
  for(const [u,d,h] of [[3.5,-6.36,11.02],[4.14,-6.09,12.27],[1.09,-4.50,12.22]])
    vertical(at(0,u,15,d),h-15,'mast');
  for(const [u,d,h] of [[2.3,-3.34,.16],[7.8,-3.31,.19],[2.5,-.88,.07],[3.5,-.88,.07],[7.42,-.9,.09]])
    vertical(at(0,u,15,d),5.786+.002332*u-.763211*d+h+.008-15,'skylight');
  const start=at(0,6.39,9.74,-2.36),to=at(0,6.39,9.74,-3.81);
  const dish=new THREE.Raycaster(start,to.sub(start).normalize()).intersectObject(scene,true)[0];
  assert.ok(dish&&Math.abs(dish.distance-1.57)<.035);
  report.push({id,p,base,roof,ground:rec.ground});
}
if(!process.argv.includes('--report'))console.log('Tolstého 516/6, porch and exterior stair under balcony, two panels and three roof lights.');
else console.log(JSON.stringify(report));
