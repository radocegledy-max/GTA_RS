import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareNarcisova,renderNarcisova} from '../src/engine/narcisova.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const rows=get('rs-city-audit').buildings;
const models=get('rs-buildings-3d').filter(b=>[4296,4334].includes(b.i));
const dem=new DemField(get('rimavska-sobota-dem'));
const heights=get('rs-bu'),scan=get('rs-scan-facades').facades,estimates=get('rs-height-estimates');
useMeasuredHeights(models,heights,scan,estimates);
const expected=structuredClone(models);
useMeasuredHeights(models,heights,scan,estimates);
assert.equal(models.length,2);
assert.deepEqual(models[0].p.slice(1,3),models[1].p.slice(0,2).reverse());
for(const [i,b] of models.entries()){
  const edit=structuredClone(b),row=rows.find(v=>v.id===b.i);
  const target=b.i===4296?24.41:30.13;
  assert.equal(expected[i].h,b.h);
  edit.p[0][1]+=.001;
  assert.equal(renderNarcisova(edit,{},0),false);
  delete edit.narcisova;
  prepareNarcisova(edit);
  assert.ok(!edit.narcisova);
  assert.equal(row.heightSource,'scan');
  assert.equal(row.category,'industrial');
  assert.ok(Math.abs(row.top+row.baseY-target)<.00001);
  // With the DMR 5.0 low corners, BU exceeds the observed top at
  // the eastern wall by 0.81 m. Preserve the observed SRF1 height.
  const shortfall=b.i===4296 ? .81 : .16;
  assert.ok(Math.abs(row.referenceTop-row.top-shortfall)<.011);
  assert.equal(row.scanWalls+row.photoWalls,0);
  const before=structuredClone(b),builder=new BucketBuilder(),rings=[];
  const group=buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){rings.push(p)}});
  let peak=-Infinity;
  for(const [key,bucket] of builder.buckets){
    assert.equal(key,'plasterClean');
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
    for(let k=1;k<bucket.pos.length;k+=3)peak=Math.max(peak,bucket.pos[k]);
  }
  assert.ok(Math.abs(peak-target)<1e-5);
  assert.ok(Math.max(...b.p.map(v=>dem.surfaceAt(...v)))<peak-2.7);
  assert.deepEqual(b,before);
  assert.deepEqual(rings,[b.p]);
  group.traverse(m=>assert.ok(m.isGroup&&!m.geometry));
}
console.log('Narcisová · 2 halls, heights from SRF1, 5.72 m step and 2 registered colliders.');
