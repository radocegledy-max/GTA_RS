import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareTower1874,renderTower1874} from '../src/engine/tower1874.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const b=models.find(m=>m.i===1874),ring=structuredClone(b.p);
assert.ok(scan.photoKeys.includes('1874_0') && scan.photoKeys.includes('1874_1'));
assert.deepEqual(read('rs-building-parcels')[1874],['852473_455/6.C']);
const control=structuredClone(models.find(m=>m.i===1391));
const before=structuredClone(control);
prepareTower1874([control]);
assert.deepEqual(before,control);
assert.equal(renderTower1874(control,null),false);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
assert.equal(b.c,'historic');
assert.equal(b.estimate.source,'scan');
assert.deepEqual(b.p,ring);
assert.equal(b.n,undefined);
const [cx,cz]=ring.reduce(([u,v],[x,z])=>[u+x/4,v+z/4],[0,0]);
for(const h of [9.3,8.5,10.5]){
  const builder=new BucketBuilder(),colliders=[];
  buildLoD3Buildings([{...b,h}],dem,{},builder,{addPolygon(p){colliders.push(p);}});
  assert.deepEqual(colliders,[ring]);
  let top=-Infinity,triangles=0;
  const levels=new Map();
  for(const [key,{pos,nrm,uv}] of builder.buckets){
    assert.ok(!key.toLowerCase().includes('garage'));
    assert.ok([...pos,...nrm,...uv].every(Number.isFinite));
    triangles+=pos.length/9;
    for(let i=0;i<pos.length;i+=3){
      const y=pos[i+1]-b.yg-.14;
      top=Math.max(top,y);
      const level=Math.round(y*100);
      if(!levels.has(level))levels.set(level,[]);
      levels.get(level).push(Math.hypot(pos[i]-cx,pos[i+2]-cz));
    }
  }
  assert.ok(Math.abs(top-h-5.72)<.001);
  if(h===9.3){
    // Registered SRF1 horizontal slices above the square cornice.
    for(const [level,r] of [[996,1.35],[1040,1.21],[1106,.99],[1172,.64],[1238,.38],[1348,.15]]){
      const radii=levels.get(level);
      assert.ok(radii && radii.every(d=>Math.abs(d-r)<.01));
    }
    assert.ok(triangles>=1200 && triangles<5000);
    console.log({triangles,top});
  }
}
