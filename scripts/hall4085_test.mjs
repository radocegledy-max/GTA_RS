import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(b=>b.i===4085);
const dem=new DemField(get('rimavska-sobota-dem'));
useMeasuredHeights([b],get('rs-bu'),get('rs-scan-facades').facades,get('rs-height-estimates'));
const before=structuredClone(b),edit=structuredClone(b);
edit.p[0][0]+=.001;
assert.equal(openSite102(edit),null);
const row=get('rs-city-audit').buildings.find(b=>b.id===4085);
assert.equal(row.top,8.8);
assert.equal(row.status,'review');
assert.equal(row.category,'industrial');
assert.equal(row.heightSource,'ortho_proxy');
assert.deepEqual(row.flags,['technical']);
assert.equal(row.photoWalls+row.scanWalls,0);
const builder=new BucketBuilder(),grid=new SpatialCollisionGrid(),rings=[],plates=[];
const quad=builder.addQuad.bind(builder);
builder.addQuad=(key,...p)=>{
  if(key==='plasterClean'&&p[8][1]===1)plates.push({points:p.slice(0,4),tint:p[9]});
  if(key==='roadPlain')for(const [x,y,z] of p.slice(0,4))assert.equal(y,dem.surfaceAt(x,z));
  quad(key,...p);
};
const group=buildLoD3Buildings([b],dem,{},builder,{
  addPolygon(p){rings.push(p);grid.addPolygon(p);}
});
assert.equal(rings.length,1);
assert.ok(grid.contains(-1068,-525));
assert.ok(!grid.contains(-1068,-503));
assert.equal(plates.length,8);
assert.deepEqual(b,before);
group.traverse(m=>assert.ok(m.isGroup&&!m.geometry));
for(const [key,bucket] of builder.buckets){
  assert.ok(['plasterClean','roadPlain','roofSoffit'].includes(key));
  for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
}
console.log(process.argv.includes('--json')?JSON.stringify({shell:rings[0],plates}):
  '4085 · 2 slopes, 8 measured patches and open ground on the south side.');
