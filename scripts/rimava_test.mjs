import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareRimava, renderRimava} from '../src/engine/rimava.js';
import {blindEdges} from '../src/engine/blockFootprint.js';
import {blockInfo,blockEntrance} from '../src/engine/blockLayout.js';

const models=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const plans=new Map(models.map(b=>[b.i,JSON.stringify(b.p)]));
const near=(x,y)=>Math.abs(x-y)<1e-6;
const counts=new Map([[2310,8],[2309,3],[2350,12],[2313,1],[2314,1],[2315,1],[2316,1]]);
prepareRimava(models);
const first=JSON.stringify(models.filter(b=>b.series));
prepareRimava(models);
const blocks=models.filter(b=>b.series);
assert.equal(JSON.stringify(blocks),first,'repeat preparation must not alter elevation');
assert.equal(blocks.length,7);
let faces=0, axes=0, quads=0;
for(const b of blocks){
  const s=b.series,roof=b.yg+.14+b.h;
  assert.equal(JSON.stringify(b.p),plans.get(b.i));
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.rf.m,'flat');
  assert.equal(s.rooms.length,counts.get(b.i));
  assert.ok(near(roof+.42,s.rim));
  assert.equal(s.floors,s.rooms.length===1 ? 11 : 8);
  assert.ok(s.sill+(s.floors-1)*s.pitch+1.53 < b.h-.16);
  const info=blockInfo(b);
  assert.ok(near(info.sill,s.sill)&&near(info.pitch,s.pitch));
  const entrance=blockEntrance(b,null,()=>0);
  assert.equal(entrance.positions.length,s.rooms.length);
  const blind=blindEdges(b);
  b.p.forEach(([x,z],i)=>{
    const [ex,ez]=b.p[(i+1)%b.p.length],len=Math.hypot(ex-x,ez-z);
    const {windows,balconies}=s.edges[i];
    if(blind.has(i)||(b.f[i]&1))assert.equal(windows.length,0);
    let cursor=0;
    for(const [u,w] of windows){
      assert.ok(u-w*.5>cursor+.16 && u+w*.5<len-.16,b.i+'_'+i);
      cursor=u+w*.5;
    }
    for(const j of balconies)assert.ok(windows[j]);
    axes+=windows.length;
    faces++;
  });
  const emitted=[];
  const builder={addQuad(key,...args){
    assert.ok(['plasterClean','anthraciteMetal'].includes(key));
    assert.ok(near(Math.hypot(...args[8]),1));
    for(const p of args.slice(0,4)){
      assert.ok(p.every(Number.isFinite));
      assert.ok(p[1]>roof && p[1]<40);
      emitted.push(p[1]);
    }
    quads++;
  }};
  renderRimava(b,builder,b.yg+.14);
  assert.ok(emitted.length>=24*s.rooms.length);
  assert.ok(Math.max(...emitted)>=s.rim+s.rooms[0].rise-1e-6);
}
// The datum, rather than a height relative to sloping ground, must match
// across both map objects making up Rimava 1062.
const [a,b]=[2309,2310].map(i=>blocks.find(b=>b.i===i));
assert.ok(near(a.yg+a.h,b.yg+b.h));
assert.ok(near(a.yg+a.series.sill,b.yg+b.series.sill));
assert.equal(a.series.edges[9].windows.length,b.series.edges[11].windows.length);
console.log({blocks:blocks.length,faces,axes,quads});
