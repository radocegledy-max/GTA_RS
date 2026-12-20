import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderRoofLights60} from "../src/engine/roofLights60.js";

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
function inTriangle([x,y,z],[a,c,d]){
  const w=(p,q)=>(p[0]-x)*(q[2]-z)-(p[2]-z)*(q[0]-x);
  const A=w(c,d),B=w(d,a),C=w(a,c),sum=A+B+C;
  if(Math.abs(sum)<1e-8||[A,B,C].some(t=>t/sum<-.00001))return false;
  const dy=y-(A*a[1]+B*c[1]+C*d[1])/sum;
  return dy>.08&&dy<.11;
}
for(const [id,count]of [[1225,4],[2385,6],[2390,5],[2670,4],[2729,2],[2751,2],[4928,28]]){
  const b=blocks.get(id),base=b.yg+.14,before=structuredClone(b);
  const roof=[],parts=[],seen=[];
  const builder={addQuad(k,...p){
    const points=p.slice(0,4);
    assert.ok(points.flat().every(Number.isFinite));
    parts.push(points);
    if(parts.length%6===0){
      assert.equal(k,id===4928||id===2385?'plasterClean':'shopGlass');
      assert.ok(p[8][1]>.6,'normal faces up');
    }
  }};
  renderRoofLights60(b,builder,base);
  assert.equal(parts.length,count*6);
  assert.deepEqual(b,before);
  renderRoofLights60({...b,p:b.p.slice(1)},builder,base);
  assert.equal(parts.length,count*6);
  let colliders=0;
  const expected=new Set(parts.map(p=>JSON.stringify(p)));
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addTri(k,...p){if(k.includes('roof'))roof.push(p.slice(0,3));},
    addQuad(k,...p){
      const shape=JSON.stringify(p.slice(0,4));
      if(expected.has(shape))seen.push(shape);
    }
  },{addPolygon(){colliders++;}},scan);
  assert.equal(colliders,id===2385?5:1);
  assert.deepEqual(b.p,original.get(id));
  assert.equal(seen.length,count*6);
  assert.equal(new Set(seen).size,expected.size);
  for(let j=5;j<parts.length;j+=6)
    for(const corner of parts[j])assert.ok(roof.some(t=>inTriangle(corner,t)),id+' floating or buried '+j+' '+corner);
}
console.log({roofLights:17,solarModules:34});
