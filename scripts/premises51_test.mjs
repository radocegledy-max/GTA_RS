import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {preparePremises51,renderPremises51} from '../src/engine/premises51.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const raw=get('rimavska-sobota-osm').buildings,old=structuredClone(all.find(b=>b.i===3849).p);
addOutbuildings(all,raw,dem);
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const keys=['934_18','934_22','934_23','1608_2','2115_0','3208_0','3208_1','3208_2','3668_0','3668_1','3668_7',
  '3836_1','4322_1','4502_2','4731_10','4731_11','4731_12','4731_13','4731_14','4731_20','4911_2','5069_0','5071_1'];
let glass=0,panels=0;
const builder={
  addTri(k,a,c,d){assert.ok([a,c,d].flat().every(Number.isFinite));},
  addQuad(k,a,c,d,e){
    assert.ok([a,c,d,e].flat().every(Number.isFinite));
    if(k==='winGlassModern')glass++;
  },
  addPanel(k,p){assert.ok(p.flat().every(Number.isFinite));panels++;}
};
for(const id of new Set(keys.map(k=>+k.split('_')[0]))){
  const b=blocks.get(id);
  const copy=structuredClone(b);
  preparePremises51([b],raw,dem);
  assert.deepEqual(b,copy);
  glass=0;panels=0;
  b.p.forEach((p,i)=>assert.equal(renderPremises51(b,i,builder,b.yg+.14,dem),keys.includes(id+'_'+i)));
  const expected=glass,count=panels;
  const grid=new SpatialCollisionGrid();
  glass=0;panels=0;
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.ok(glass>=expected && panels>=count,id+' lost custom walls '+glass+'/'+expected+' '+panels+'/'+count);
  assert.ok(grid.solidCells.size>0,id+' missing collider');
}
const shelter=blocks.get(3849),grid=new SpatialCollisionGrid();
assert.deepEqual(shelter.buFootprint,old);
assert.deepEqual(shelter.p,old.slice(4));
assert.deepEqual(raw[3849].p,shelter.p);
assert.equal(shelter.c,'canopy');
buildLoD3Buildings([shelter],dem,mats,builder,grid,scan);
const f=localFacade47(shelter,1,builder,shelter.yg+.14);
for(const u of [.22,3.28,6.27,9.3,12.31,15.31,18.3]){
  for(const z of [-.21,-8.96])assert.ok(grid.contains(...f.at(u,z)));
}
assert.ok(grid.contains(...f.at(5,-3.6)));
assert.ok(!grid.contains(...f.at(5,-1.7)));
assert.ok(!grid.contains(...f.at(5,-12)));
const [x,z]=f.at(5,-1.7);
const clearance=grid.ceilingAlong({x,z},{x,z})-dem.surfaceAt(x,z);
assert.ok(clearance>3.1&&clearance<4.4);
assert.ok(Object.keys(scan.facades).every(k=>!k.startsWith('3849_')));
console.log({faces:keys.length,clearance});

// The loading side has a real set-back below the upper wall. Check each
// cross-section and the two pale runs instead of counting generic windows.
for(const [i,over,depth] of [[18,.245,.15],[22,.25,.20],[23,.315,.11]]){
  const b=blocks.get(934),base=b.yg+.14,f=localFacade47(b,i,null,base);
  const q=[],coord=p=>[+(f.a*(p[0]-f.x)+f.c*(p[2]-f.z)).toFixed(3),
    +(p[1]-base).toFixed(3),+(-f.c*(p[0]-f.x)+f.a*(p[2]-f.z)).toFixed(3)];
  const capture={addPanel(){},addQuad(key,a,b,c,d,...rest){
    assert.equal(key,'plasterClean');
    q.push([coord(a),coord(c),rest.at(-1)]);
  }};
  assert.ok(renderPremises51(b,i,capture,base,dem));
  assert.ok(q.some(([a,c])=>a[1]===3.77&&a[2]===0&&c[1]===3.77&&c[2]===over));
  const strip=q.filter(([a,c])=>a[1]===3.1&&a[2]===-depth&&c[1]===3.77&&c[2]===-depth);
  assert.equal(strip.length,i===23?5:1);
  if(i===23){
    assert.deepEqual(strip.map(([a,c])=>[a[0],c[0]]),[[.2,12.32],[12.32,26.42],[26.42,30.42],[30.42,36.1],[36.1,39.19]]);
    assert.ok(strip[1][2][0]>strip[0][2][0]&&strip[3][2][0]>strip[4][2][0]);
    assert.ok(q.some(([a,c])=>a[0]===10.45&&c[0]===11.99&&a[2]===-.17&&c[2]===-.17));
  }
}
