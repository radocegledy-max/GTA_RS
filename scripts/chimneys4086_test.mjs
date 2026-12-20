import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {chimneys4086} from '../src/engine/chimneys4086.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(b=>b.i===4086);
const dem=new DemField(get('rimavska-sobota-dem'));
useMeasuredHeights([b],get('rs-bu'),get('rs-scan-facades').facades,get('rs-height-estimates'));
const before=structuredClone(b),edit=structuredClone(b);
edit.p[25][0]+=.001;
chimneys4086(edit,{antennaPass(){assert.fail('stale survey');}},b.yg+.14);
const row=get('rs-city-audit').buildings.find(b=>b.id===4086);
assert.equal(row.top,35);
assert.equal(row.structureTop,28.38);
assert.equal(row.heightSource,'scan');
const builder=new BucketBuilder(),rings=[],plates=[],rims=[];
let antenna=false;
builder.antennaPass=on=>{assert.notEqual(antenna,on);antenna=on;};
const quad=builder.addQuad.bind(builder),tri=builder.addTri.bind(builder);
builder.addQuad=(key,...p)=>{
  if(antenna){
    assert.equal(key,'plasterClean');
    if(p[8][1]===1)rims.push(p.slice(0,4).map(([x,,z])=>[x,z]));
  }
  quad(key,...p);
};
builder.addTri=(key,...p)=>{
  if(p.slice(0,3).every(v=>Math.abs(v[1]-b.yg-.14-17.42)<.001)&&key.startsWith('roof'))
    plates.push({key,points:p.slice(0,3).map(([x,,z])=>[x,z])});
  tri(key,...p);
};
buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){rings.push(p)}});
assert.equal(antenna,false);
assert.deepEqual(rings,[b.p]);
assert.equal(rims.length,64);
assert.ok(plates.length>=6);
assert.deepEqual(b,before);
for(const [,bucket] of builder.buckets){
  for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
}
console.log(process.argv.includes('--json')?JSON.stringify({plates,rims}):
  '4086 · two 35 m chimneys, 28.38 m roof and one registered collider.');
