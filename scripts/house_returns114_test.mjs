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
import {prepareHouseReturns114} from '../src/engine/houseFronts50.js';
import {layout} from '../src/engine/facadePlan.js';
import lights from '../src/data/house-returns114.json' with {type:'json'};

const report=[];
let total=0,probes=0,prior=0;
for(const [key,wall]of Object.entries(lights)){
  const [id,i]=key.split('_').map(Number),b=models.find(q=>q.i===id);
  const base=b.yg+.14,p=structuredClone(b.p);
  assert.deepEqual(b.sectionWindows?.[i],wall,key);
  const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
  const ground=t=>dem.surfaceAt(x+t*dx,z+t*dz)-base;
  assert.deepEqual(wall,[b.h,wall[1],null,'SRF1',[x,z,u,v]],key);
  const old=structuredClone(b);
  delete old.sectionWindows[i];
  const previous=layout(old,i,len,ground,true,false);
  assert.ok(previous.length&&previous.every(q=>q.source==='model'&&q.kind==='window'),key);
  const bays=layout(b,i,len,ground,true,false);
  assert.equal(bays.length,wall[1].length,key);
  const stale=structuredClone(old);
  stale.p[i][1]+=.15;
  prepareHouseReturns114([stale]);
  assert.equal(stale.sectionWindows[i],undefined,key);
  const builder=new BucketBuilder(),rings=[];
  const instances=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[p],key);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  const ray=(edge,s,h)=>{
    const [x,z]=p[edge],[a,c]=p[(edge+1)%p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const start=new V(x+dx*s-dz*.72,base+h,z+dz*s+dx*.72);
    return new THREE.Raycaster(start,new V(dz,0,-dx)).intersectObject(scene,true)[0];
  };
  for(const [j,q]of bays.entries()){
    const [l,sill,r,t]=wall[1][j];
    assert.equal(q.source,'survey',key);
    assert.ok([q.l-l,q.b-sill,q.r-r,q.t-t].every(d=>Math.abs(d)<.001),key);
    for(const fx of [.28,.72]){
      const hit=ray(i,l+fx*(r-l),sill+.37*(t-sill));
      assert.equal(hit?.object.material.name,'winGlassModern',[key,l,fx,hit?.object.material.name]);
      assert.ok(hit.distance>.77&&hit.distance<1,key);
      probes++;
    }
    total++;
  }
  for(const q of previous){
    const s=(q.l+q.r)/2,h=q.b+.18*(q.t-q.b);
    const hit=ray(i,s,h);
    assert.equal(hit?.object.material.name,'plasterClean',[key,s,h]);
  }
  if(key==='4950_8'){
    // Two recessed rectangles with a strip of uninterrupted plaster between.
    assert.equal(ray(i,6.14,2.59).object.material.name,'plasterClean');
  }
  const adjacent=id===1567?[2,3]:id===4950?[0,11]:[];
  for(const e of adjacent){
    const a=p[e],c=p[(e+1)%p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    for(const q of layout(b,e,L,()=>0,true,false)){
      assert.equal(q.source,'survey',key);
      const hit=ray(e,q.l+.28*(q.r-q.l),q.b+.37*(q.t-q.b));
      assert.equal(hit?.object.material.name,'winGlassModern',[key,e,q.l]);
      prior++;
    }
  }
  report.push({id,key,p,e:i,h:b.h,base,bays,previous});
}
assert.deepEqual([report.length,total,probes,prior],[4,7,14,7]);
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log({walls:report.length,total,probes,prior});
