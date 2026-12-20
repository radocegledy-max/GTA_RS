import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {surveyedPanels} from '../src/engine/adstudio.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const b=models.find(q=>q.i===2801),raw=structuredClone(b);
import {renderUtility2801} from '../src/engine/utility2801.js';
const args=[read('rs-bu'),atlas.facades,read('rs-height-estimates')];
useMeasuredHeights(models,...args);
const once=structuredClone(b);
for(let i=0;i<2;i++){
  useMeasuredHeights(models,...args);
  assert.deepEqual(b,once);
}
assert.equal(b.h,4.16);
assert.equal(b.rf.m,'flat');
assert.equal(b.c,'industrial');
assert.deepEqual(b.p,raw.p);
assert.equal(renderUtility2801({...b,p:b.p.slice(1)},null,0,null),false);
const base=b.yg+.14,quads=[],rings=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){assert.fail('Generic panel on measured utility building');},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const q=[a,c,d,e];
    assert.ok(q.flat().every(Number.isFinite));
    quads.push({k,q,color:col?new Color(...col).getHexString():''});
  }
},{addPolygon(p){rings.push(p);}},atlas);
assert.deepEqual(rings[0],raw.p);
assert.equal(rings.length,2);
assert.equal(quads.filter(({k})=>k==='rs_roofBitumen').length,1);
assert.ok(Math.abs(Math.max(...quads.flatMap(t=>t.q.map(v=>v[1])))-base-4.16)<.001);
assert.equal(quads.filter(t=>t.color==='7897a6').length,6);
assert.equal(quads.filter(t=>t.color==='557271').length,12);
assert.equal(quads.filter(t=>t.color==='9a342c').length,12);
const signs=surveyedPanels(2801);
assert.equal(signs.length,1);
const [a]=signs, [x,z]=b.p[0],[l,r]=b.p[1],L=Math.hypot(l-x,r-z);
const dx=(l-x)/L,dz=(r-z)/L;
assert.ok(Math.abs(dx-Math.cos(a.rotY))<.0001);
assert.ok(Math.abs(dz+Math.sin(a.rotY))<.0001);
assert.ok(Math.abs((a.x-x)*dx+(a.z-z)*dz-L/2)<.0001);
assert.ok(Math.abs((a.z-z)*dx-(a.x-x)*dz-.035)<.0001);
assert.ok(Math.abs(dem.heightAt(a.x,a.z)+a.yOff-base-2.19)<.001);
console.log('2801: two entrance colours, cabinet, registered flat cap and editable banner.');
