import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {preparePublicRoofs46,renderPublicRoof46} from '../src/engine/publicRoofs46.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const peaks=new Map([[2087,18.82],[2526,10.42],[2528,11.55],[2529,15.33],[2910,18.64],[3111,22.75]]);
const rings=new Map(models.filter(b=>peaks.has(b.i)).map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.publicRoof46).length,peaks.size);
for(const [id,peak] of peaks){
  const b=models.find(q=>q.i===id);
  assert.ok(b.publicRoof46,id);
  const old=structuredClone(b);
  preparePublicRoofs46([b]);
  assert.deepEqual(b,old);
  assert.deepEqual(b.p,rings.get(id));
  const ys=[],base=b.yg+.14, polygons=[];
  const edges=new Map();
  let projected=0,annex=0;
  const triangle=(a,c,d)=>{
    const area=Math.abs((a[0]-d[0])*(c[2]-d[2])-(a[2]-d[2])*(c[0]-d[0]))*.5;
    assert.ok(area>.0001,id+' degenerate roof');
    projected+=area;
    if([a,c,d].every(p=>Math.abs(p[1]-base-4.03)<.001))annex+=area;
    const points=[a,c,d].map(([x,,z])=>x+','+z);
    for(let i=0;i<3;i++){
      const key=[points[i],points[(i+1)%3]].sort().join('/');
      edges.set(key,(edges.get(key)??0)+1);
    }
  };
  if(id!==2087){
    assert.ok(renderPublicRoof46(b,{addTri(k,a,c,d){triangle(a,c,d);}},base+b.h,triangle));
    const area=Math.abs(b.p.reduce((s,[x,z],i)=>{
      const [u,v]=b.p[(i+1)%b.p.length];
      return s+(x*v-z*u)/2;
    },0));
    assert.ok(Math.abs(projected-area)<.0001,id+' '+projected+' vs '+area);
    for(const [j,p] of b.p.entries()){
      const edge=[p.join(','),b.p[(j+1)%b.p.length].join(',')].sort().join('/');
      assert.equal(edges.get(edge),1,id+' perimeter '+j);
      edges.delete(edge);
    }
    for(const count of edges.values())assert.equal(count,2,id+' unmatched fold');
    if(id===2529)assert.ok(annex>90&&annex<100,annex);
  }
  const collect=points=>{
    assert.ok(points.flat().every(Number.isFinite),id);
    for(const p of points)ys.push(p[1]-base);
  };
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){collect(p);},
    addQuad(k,a,c,d,e){collect([a,c,d,e]);},
    addTri(k,a,c,d){collect([a,c,d]);},
  },{addPolygon(p){polygons.push(p);}},survey);
  assert.ok(polygons.includes(b.p),id);
  if(id===3111){
    assert.equal(b.surveyRidge,20.75);
    for(const level of [14.02,16.21,20.75])assert.ok(ys.some(y=>Math.abs(y-level)<.001),level);
  }
  if(id===2087){
    assert.ok(polygons.some(p=>p.length===4),'external stair collision');
    assert.ok(ys.some(y=>Math.abs(y-15.6)<.001),'unaltered parapet');
    assert.ok(ys.some(y=>Math.abs(y-17.01)<.001),'lower housing');
  }
  assert.ok(Math.abs(Math.max(...ys)-peak)<.001,id+' '+Math.max(...ys)+' / '+peak);
  console.log(id,peak,projected.toFixed(2),ys.length);
}

// Independently measured equipment must not replace the main school roof.
const additions=new Map([[2577,17.88],[4503,16.33],[1724,24.93]]);
for(const [id,maxY] of additions){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  assert.ok(b.publicEquipment46,id);
  const old=structuredClone(b);
  preparePublicRoofs46([b]);
  assert.deepEqual(b,old);
  let tower=false,peak=-Infinity,shell=-Infinity,main=0;
  const collect=points=>{
    assert.ok(points.flat().every(Number.isFinite),id);
    for(const p of points)peak=Math.max(peak,p[1]-base);
    if(!tower)for(const p of points)shell=Math.max(shell,p[1]-base);
  };
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(flag){tower=flag;},
    addPanel(k,p){collect(p);},
    addQuad(k,a,c,d,e){collect([a,c,d,e]);},
    addTri(k,a,c,d){collect([a,c,d]);if(k.includes(b.r))main++;},
  },{addPolygon(){}},survey);
  assert.ok(main>=2,id+' roof');
  assert.equal(tower,false);
  assert.ok(Math.abs(peak-maxY)<.001,id+' '+peak);
  if(id===1724){
    assert.ok(Math.abs(shell-16.91)<.005);
    assert.equal(b.r,'roofTerra');
  }else assert.equal(shell,peak);
  console.log(id,peak.toFixed(2),shell.toFixed(2));
}
