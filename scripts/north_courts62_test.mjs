import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareNorthCourts62} from '../src/engine/northCourts62.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const ids=[4237,4673],old=structuredClone(models.filter(b=>ids.includes(b.i)));
const originalMap=ids.map(i=>structuredClone(raw[i]));
const edited=structuredClone(old);
for(const b of edited)b.p[0][0]+=.3;
prepareNorthCourts62(edited,raw,dem);
assert.ok(!edited.some(b=>b.northCourt62));
assert.deepEqual(ids.map(i=>raw[i]),originalMap);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.northCourt62);
assert.deepEqual(blocks.map(b=>b.i).sort(),ids);
const clone=structuredClone(blocks);
prepareNorthCourts62(blocks,raw,dem);
assert.deepEqual(blocks,clone);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const report=[];
for(const b of blocks){
  const i=b.i,index=ids.indexOf(i),base=b.yg+.14;
  assert.deepEqual(b.buFootprint,old.find(q=>q.i===i).p);
  assert.deepEqual(b.p,raw[i].p);
  assert.deepEqual(raw[i].buFootprint,originalMap[index].p);
  assert.equal(b.p.length,i===4673?8:6);
  assert.equal(b.f.length,b.p.length);
  const triangles=[],collisions=[],windows=[],caps=[];
  let high=-Infinity;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const q=p.map(([x,y,z])=>[x,y-base,z]);
    const peak=Math.max(...q.map(t=>t[1]));
    high=Math.max(high,peak);
    if(/^(rs_)?roof/.test(name)&&p.length===3){
      assert.ok(area(q.map(([x,,z])=>[x,z]))>.001);
      triangles.push(q);
    }
    if(name==='winGlassModern' && p.length===4)windows.push(q);
    if(name==='anthraciteMetal' && q.length===4 && q.every(t=>Math.abs(t[1]-peak)<1e-6) &&
       area(q.map(([x,,z])=>[x,z]))>.17 && peak>b.surveyRidge+.32)caps.push(q);
  };
  const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){collisions.push(p);}},scan);
  assert.deepEqual(collisions,[b.p]);
  assert.equal(triangles.length,6);
  assert.ok(Math.abs(triangles.reduce((s,t)=>s+area(t.map(([x,,z])=>[x,z])),0)-area(b.p))<1e-5);
  assert.ok(Math.abs(high-(i===4673?10.53:9.11))<1e-5);
  if(i===4673){
    assert.equal(windows.length,7);
    assert.equal(windows.filter(q=>q[0][1]>5).length,4);
    assert.equal(windows.filter(q=>Math.abs(q[0][1]-2.09)<.001).length,2);
    assert.equal(triangles.filter(p=>p.every(q=>Math.abs(q[1]-3.49)<1e-5)).length,3);
  }
  assert.equal(caps.length,i===4673?6:4);
  console.log(i,'roof area',area(b.p),'peak',high,'triangles',triangles.length);
  report.push({i,b,base,triangles,top:high,windows,caps:caps.filter((_,k)=>k%2===0)});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
