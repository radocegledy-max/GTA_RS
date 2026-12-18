import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareDostojevskeho60} from '../src/engine/dostojevskeho60.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const ids=[4952,4954],original=structuredClone(models.filter(b=>ids.includes(b.i)));
const originalMap=ids.map(id=>structuredClone(raw[id]));
const incomplete=structuredClone(original.slice(0,1));
prepareDostojevskeho60(incomplete,raw,dem);
assert.deepEqual(incomplete,original.slice(0,1));
const edited=structuredClone(original);
edited[0].p[0][0]+=.2;
prepareDostojevskeho60(edited,raw,dem);
assert.ok(edited.every(b=>!b.dost60));
assert.deepEqual(ids.map(i=>raw[i]),originalMap);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.dost60).sort((a,b)=>a.i-b.i);
assert.deepEqual(blocks.map(b=>b.i),ids);
const clone=structuredClone(blocks);
prepareDostojevskeho60(blocks,raw,dem);
assert.deepEqual(blocks,clone);
const [back,front]=blocks;
assert.deepEqual(front.p[5],back.p[0]);
assert.deepEqual(front.p[0],back.p[3]);
assert.equal(front.zbgis,back.zbgis);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const report=[];
for(const [index,b] of blocks.entries()){
  assert.deepEqual(b.buFootprint,original.find(o=>o.i===b.i).p);
  assert.deepEqual(b.p,raw[b.i].p);
  assert.deepEqual(raw[b.i].buFootprint,originalMap[index].p);
  assert.equal(raw[b.i].zbgis,b.zbgis);
  const base=b.yg+.14;
  let max=0,structure=0,aerial=false,windows=0;
  const triangles=[],collisions=[],deck=[];
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const peak=Math.max(...p.map(v=>v[1]-6.36));
    if(!aerial)structure=Math.max(structure,peak);
    max=Math.max(max,peak);
    if(name==='winGlassModern')windows++;
    if(/^(rs_)?roof/.test(name)&&p.length===3){
      const xy=p.map(([x,,z])=>[x,z]);
      assert.ok(area(xy)>.001);
      triangles.push(xy);
      deck.push(...p.map(([,y])=>y-6.36));
    }
  };
  const builder={antennaPass(v){aerial=v;},addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){collisions.push(p);}},scan);
  assert.deepEqual(collisions,[b.p]);
  assert.ok(!aerial);
  assert.ok(Math.abs(max-(index?13.03:6.46))<1e-5,b.i+' max '+max);
  assert.ok(Math.abs(structure-(index?8.44:6.46))<1e-5);
  assert.equal(windows,index?4:0);
  assert.equal(triangles.length,b.p.length-2);
  assert.ok(deck.every(h=>Math.abs(h-(index?7.32:6.46))<1e-5));
  assert.ok(Math.abs(triangles.reduce((s,t)=>s+area(t),0)-area(b.p))<1e-5);
  assert.ok(Math.abs(area(b.p)-(index?95.30:41.74))<.01);
  console.log(b.i,'roof',deck[0],'structure',structure,'top',max,'area',area(b.p),'collision polygons',collisions.length);
  report.push({b,base,triangles,top:max+6.36-base});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
