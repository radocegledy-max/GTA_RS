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
import {streetHouseOpenings} from '../src/engine/streetHouses.js';
import {returns116} from '../src/engine/returns116.js';
const report=[];
let panes=0,gates=0;
for(const [key,profile]of Object.entries(returns116)){
  const [id,i]=key.split('_').map(Number),b=models.find(q=>q.i===id);
  const base=b.yg+.14,p=structuredClone(b.p);
  const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
  const ground=t=>dem.surfaceAt(x+t*dx,z+t*dz)-base;
  const bays=streetHouseOpenings(b,i,len,ground);
  assert.ok(bays,key);
  const stale=structuredClone(b);
  stale.p[i][1]+=.15;
  assert.equal(streetHouseOpenings(stale,i,len,ground),null,key);
  assert.equal(streetHouseOpenings({...b,h:b.h+.5},i,len,ground),null,key);
  const builder=new BucketBuilder(),rings=[];
  const instances=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
  assert.deepEqual(p,b.p);
  assert.ok(rings.some(q=>JSON.stringify(q)===JSON.stringify(p)),key);
  const scene=builder.buildMeshes(mats);
  scene.add(instances);
  scene.updateMatrixWorld(true);
  const ray=(s,h)=>{
    const start=new V(x+dx*s-dz*.72,base+h,z+dz*s+dx*.72);
    return new THREE.Raycaster(start,new V(dz,0,-dx)).intersectObject(scene,true)[0];
  };
  for(const q of bays){
    const s=q.l+.31*(q.r-q.l);
    if(q.kind==='gate'){
      assert.equal(ray(s,2.85)?.object.material.name,'winGlassModern',key);
      assert.equal(ray(s,1.66)?.object.material.name,'plasterClean',key);
      assert.ok(ray(s,1.66).distance>.91,key);
      gates++;
    }else{
      const hit=ray(s,q.b+.41*(q.t-q.b));
      assert.equal(hit?.object.material.name,'sashPane',key);
      assert.ok(Math.abs(hit.distance-.72-(profile.reveal??.16))<.002,key);
      panes++;
    }
  }
  for(const s of [.18*len,.50*len,.82*len]){
    const h=2.17;
    if(bays.some(q=>q.l-.1<s&&s<q.r+.1&&q.b<h&&h<q.t))continue;
    const hit=ray(s,h);
    assert.equal(hit?.object.material.name,'plasterClean',[key,s]);
    assert.ok(Math.abs(hit.distance-.72)<.002,key);
  }
  report.push({id,key,p,e:i,h:b.h,base,bays,photo:profile.image});
}
assert.deepEqual([report.length,panes,gates],[7,8,1]);
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log('Mládeže, Tržná and Nová: 7 returns, 8 recessed lights, one timber gate with a glazed transom.');
