// node scripts/tomasikova_test.mjs
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {prepareTomasikova,tomasikovaFacade,renderTomasikovaTrim} from '../src/engine/tomasikova.js';
import {buildElevation,squareBays} from '../src/engine/squareMasonry.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const records=read('rs-buildings-3d');
const model=records.find(b=>b.i===4542);
const neighbor=structuredClone(model);
neighbor.i=4543;
const original=structuredClone(neighbor);
prepareTomasikova([model,neighbor]);
assert.deepEqual(neighbor,original);
assert.deepEqual(model.p,original.p);
const once=structuredClone(model);
prepareTomasikova([model]);
assert.deepEqual(model,once);
assert.equal(model.h,10.32);
assert.ok(Math.abs(model.h+model.rise-model.surveyRidge)<1e-6);
assert.equal(model.rf.m,'hip');
assert.equal(model.r,'roofTerra');
assert.equal(tomasikovaFacade(neighbor,0),undefined);

const atlas=read('rs-scan-facades').facades;
const b=model;
for(const i of [0,1,2,3,4,5]) {
  const plan=tomasikovaFacade(b,i);
  if(i>=3) {
    assert.equal(plan,undefined);
    continue;
  }
  if(i!==1)assert.ok(atlas['4542_'+i]);
  const [x,z]=b.p[i],[a,c]=b.p[i+1],len=Math.hypot(a-x,c-z);
  const tx=(a-x)/len,tz=(c-z)/len,ground=u=>.12-u*.015;
  const bays=squareBays(plan,b.h,len,ground);
  assert.equal(bays.length,[7,1,9][i]);
  assert.equal(bays.filter(q=>q.entry).length,i===1?0:1);
  assert.equal(bays.filter(q=>q.type==='shop').length,i===0?1:0);
  for (const q of bays) {
    assert.ok(q.l>0 && q.r<len && q.t>q.b && q.t<b.h);
    if(q.entry)assert.ok(Math.abs(q.b-ground((q.l+q.r)/2)+.025)<1e-6);
  }
  let panes=0,trim=0;
  const builder={addTri(key,...args){for(const v of args.slice(0,3))assert.ok(v.every(Number.isFinite));},addQuad(key,...args) {
    for(const v of args.slice(0,4))assert.ok(v.every(Number.isFinite));
    if(key==='sashPane')panes++;
    trim++;
  }};
  buildElevation(builder,plan,b.i,b.p[i],[tx,tz],[-tz,0,tx],len,b.yg+.14,b.h,ground);
  assert.equal(panes,bays.length);
  trim=0;
  renderTomasikovaTrim(b,i,builder,b.yg+.14);
  assert.ok(trim>=(i===1?4:39));
}
console.log('Tomášikova 396/1 · 3 elevations, 17 openings including 2 doors, 8 triangular mouldings');
