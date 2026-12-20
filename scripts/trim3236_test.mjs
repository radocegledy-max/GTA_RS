import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {roofAerial66} from '../src/engine/roofAerials66.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const b=all.find(m=>m.i===5576),p=structuredClone(b.p),base=b.yg+.14;
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const shafts=[],roof=[],panes=[],strip=[];
let aerial=false;
buildLoD3Buildings([b],dem,mats,{
  antennaPass(state){aerial=state;},
  addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d].map(pt=>new THREE.Vector3(...pt)));},
  addQuad(k,a,c,d,e,uv,v,w,t,n,colour){
    if(aerial)shafts.push([a,c,d,e]);
    if(k==='winGlassModern')panes.push(a);
    if(k==='plasterClean'&&colour&&new THREE.Color().fromArray(colour).getHexString()==='482a28')strip.push([a,c,d,e]);
  },
  addPanel(){}
},{addPolygon(q){assert.deepEqual(q,p);}},scan);
assert.equal(shafts.length,12);
assert.equal(panes.length,10);
assert.equal(strip.length,6);
assert.ok(Math.abs(Math.max(...strip.flat().map(q=>q[2]))+344.8)<.001);
for(const [i,x,z] of [[0,670.908,-345.684],[6,684.828,-345.524]]){
  const center=shafts[i+4].reduce((sum,q)=>sum.add(new THREE.Vector3(...q)),new THREE.Vector3()).multiplyScalar(.25);
  assert.ok(center.distanceTo(new THREE.Vector3(x,base+6.12,z))<.001);
  const ray=new THREE.Ray(center,new THREE.Vector3(0,-1,0));
  assert.ok(roof.some(t=>ray.intersectTriangle(...t,false,new THREE.Vector3())?.y>=shafts[i+5][0][1]));
}
for(const change of [{p:[...p.slice(1),p[0]]},{c:'house'},{rf:{m:'hip'}},{zbgis:true}]){
  assert.equal(roofAerial66({...b,...change}),undefined);
}
console.log('5576: 2 roof contacts, 10 existing panes, continuous projecting trim');
