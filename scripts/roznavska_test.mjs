// node scripts/roznavska_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {blindEdges} from '../src/engine/blockFootprint.js';
import {prepareRoznavska,renderRoznavska} from '../src/engine/roznavska.js';

const ids=[3333,3335,3329,3332,3327,3325,3323];
const models=JSON.parse(fs.readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)))
  .filter(b=>ids.includes(b.i)||b.i===3328);
const plans=structuredClone(models.map(b=>b.p));
const other=structuredClone(models.find(b=>b.i===3328));
prepareRoznavska(models);
const first=structuredClone(models);
prepareRoznavska(models);
assert.deepEqual(models,first);
assert.deepEqual(models.map(b=>b.p),plans);
assert.deepEqual(models.find(b=>b.i===3328),other);
let faces=0;
for(const id of ids) {
  const b=models.find(v=>v.i===id);
  const {edges,floors,sill,pitch,entrance}=b.series;
  const long=ids.indexOf(id)>=4;
  assert.equal(floors,5);
  assert.ok(sill+pitch*(floors-1)+1.53<b.h-.16);
  const blind=blindEdges(b);
  assert.ok(entrance && (entrance.confirmed || !blind.has(entrance.edge)),id);
  const doors=blockEntrance(b,0,()=>0);
  assert.equal(doors.positions?.length,long?3:2,id);
  const cells=b.p.flatMap((_,i)=>apartmentLayout(b,i,()=>0));
  assert.equal(cells.length,long?155:150,id);
  assert.equal(cells.filter(c=>c.balcony).length,long?30:32,id);
  const columns=[];
  let balconies=0;
  b.p.forEach(([x,z],i)=>{
    const [x2,z2]=b.p[(i+1)%b.p.length];
    const L=Math.hypot(x2-x,z2-z);
    const {windows,balconies:decks=[]}=edges[i];
    if (blind.has(i) || L<5) assert.equal(windows.length,0);
    if (long && Math.abs(z2-z)>9) assert.equal(windows.length,0);
    if (windows.length) columns.push(windows.length);
    balconies+=decks.length;
    let limit=.17;
    for(const [u,w] of windows) {
      assert.ok(u-w/2>=limit && u+w/2<L-.17,id);
      if (i===entrance.edge) assert.ok(Math.abs(entrance.x-u)>w/2+.71,id);
      limit=u+w/2+.13;
    }
  });
  assert.deepEqual(columns.sort((a,b)=>a-b),long?[2,2,5,5,17]:[2,2,3,3,6,14]);
  assert.equal(balconies,long?6:8);
  const base=b.yg+.14;
  let top=-Infinity;
  renderRoznavska(b,{addQuad(mat,p,q,r,s,uv1,uv2,uv3,uv4,n){
    assert.ok(['trimWhite','anthraciteMetal'].includes(mat));
    assert.ok([p,q,r,s,n,uv1,uv2,uv3,uv4].flat().every(Number.isFinite));
    const a=q.map((v,k)=>v-p[k]),d=r.map((v,k)=>v-q[k]);
    const cross=[a[1]*d[2]-a[2]*d[1],a[2]*d[0]-a[0]*d[2],a[0]*d[1]-a[1]*d[0]];
    assert.ok(cross.reduce((t,v,k)=>t+v*n[k],0)>0,'outward winding');
    top=Math.max(top,p[1]-base,q[1]-base,r[1]-base,s[1]-base);
    faces++;
  }},base);
  const hardware={3323:18.71,3333:21.67,3335:19.76,3332:19.31};
  if (hardware[id]) assert.ok(Math.abs(top-hardware[id])<.001);
  else assert.equal(top,-Infinity);
}
console.log({slabs:ids.length,rooftopFaces:faces});
