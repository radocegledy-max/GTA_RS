import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareHousesBu60} from '../src/engine/housesBu60.js';
import records from '../src/data/houses-bu60.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const refs=JSON.parse(readFileSync(new URL('../public/data/rs-stavby.geojson',import.meta.url))).features;
const origin=read('rimavska-sobota-osm').origin;
const prior=structuredClone(models.filter(b=>records[b.i]));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.deepEqual(models.filter(b=>b.housesBu60).map(b=>b.i).sort(),[1393,1946,4272]);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
for(const old of prior){
  const b=models.find(q=>q.i===old.i),r=records[b.i],saved=structuredClone(b);
  prepareHousesBu60([b],raw,dem);
  assert.deepEqual(b,saved);
  assert.deepEqual(b.buFootprint,old.p);
  assert.deepEqual(b.p,raw[b.i].p);
  const pts=refs.find(v=>v.properties.localId===r.key).geometry.coordinates[0].slice(0,-1);
  assert.equal(pts.length,b.p.length);
  for(const [lon,lat] of pts){
    const u=(lon-origin.lon)*111320*Math.cos(origin.lat*Math.PI/180),v=(origin.lat-lat)*111320;
    assert.ok(b.p.some(([x,z])=>Math.hypot(u-x,v-z)<.0001),b.i);
  }
  const surfaces=[],polys=[],panels=[];
  buildLoD3Buildings([structuredClone(b)],dem,mats,{
    addPanel(key,p,uv,idx){panels.push(p);assert.ok(idx.every(i=>i<p.length));},
    addQuad(){},
    addTri(key,a,c,d){
      if(key.toLowerCase().includes('roof') && key!=='roofSoffit')surfaces.push([a,c,d]);
    }
  },{addPolygon(p){polys.push(p);}});
  assert.deepEqual(polys[0],b.p);
  assert.equal(polys.length,b.i===4272?2:1);
  const coverage=surfaces.reduce((n,t)=>n+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,b.i);
  const top=Math.max(...surfaces.flat().map(q=>q[1]));
  if(r.section){
    assert.equal(surfaces.length,r.section.t.length);
    assert.ok(Math.abs(top-r.datum-r.section.crest)<.001,b.i);
    assert.ok(r.section.hits>r.section.raw*.78 && r.section.after>=r.section.before);
  }else assert.ok(Math.abs(top-b.y0-.14-3)<.001);
  if(b.i===4272){
    assert.ok(panels.some(p=>p.length===16));
    assert.equal(b.sectionWindows[3][1].length,3);
    assert.ok(area(polys[1])>.4);
  }
  const edit=structuredClone(old);
  edit.p[0][0]+=.4;
  prepareHousesBu60([edit],{},dem);
  assert.ok(!edit.housesBu60);
  console.log({id:b.i,previous:area(old.p),bu:area(b.p),mesh:coverage,roofTop:top-b.yg-.14});
}
