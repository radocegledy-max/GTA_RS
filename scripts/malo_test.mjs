import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {blindEdges} from '../src/engine/blockFootprint.js';
import {prepareMalo,renderMalo,maloBands} from '../src/engine/malo.js';

const city=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const targets=city.filter(b=>[601,602,603,604].includes(b.i));
const before=structuredClone(targets);
prepareMalo(targets);
assert.equal(targets.length,4);
let roofs=0;
for(const b of targets){
  const original=before.find(v=>v.i===b.i);
  const base=b.yg+.14;
  if(b.i===602){
    assert.deepEqual(b,original,'perpendicular building must not inherit the series');
    renderMalo(b,{addQuad(){assert.fail('wrong building');}},base);
    continue;
  }
  assert.deepEqual(b.p,original.p);
  assert.deepEqual(b.f,original.f);
  assert.equal(b.rf.m,'flat');
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.calibrated,false);
  const {floors,pitch,sill}=blockInfo(b);
  const {entrances:landings,edges}=b.series;
  const entry=blockEntrance(b,null,()=>0);
  assert.deepEqual(entry.positions,landings);
  assert.equal(floors,5);
  assert.ok(sill+(floors-1)*pitch+1.53<b.h-.2);
  assert.equal(landings.length,b.i===601?3:4);
  const blind=blindEdges(b);
  assert.ok(blind.size>=9);
  let length=0;
  const columns=[];
  for(const [i,[x,z]] of b.p.entries()){
    const [u,v]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,v-z);
    const windows=edges[i].windows;
    const cells=apartmentLayout(b,i,()=>0);
    assert.equal(cells.length,windows.length*floors,b.i+'_'+i+' missing room');
    for(let row=0; row<floors; row++) {
      const centres=cells.filter(q=>q.row===row).map(q=>(q.l+q.r)/2);
      centres.forEach((v,j)=>assert.ok(Math.abs(v-windows[j][0])<1e-5));
    }
    if((b.f[i]&1)||blind.has(i))assert.equal(windows.length,0);
    for(const [a,w] of windows)assert.ok(a-w/2>.12 && a+w/2<L-.12);
    if(!maloBands(b,i))continue;
    for(const [a] of windows)columns.push(length+a);
    for(const p of landings.filter(q=>q.edge===i)){
      assert.ok(!blind.has(i) && p.x>1.3 && p.x<L-1.3);
      columns.push(length+p.x);
    }
    length+=L;
  }
  assert.equal(columns.length,b.i===601?15:18);
  columns.sort((a,c)=>a-c);
  for(let i=1;i<columns.length;i++)assert.ok(Math.abs(columns[i]-columns[i-1]-3.6)<1e-5);
  const crest=({601:22.08,603:21.52,604:21.41})[b.i];
  let caps=0, max=-Infinity;
  renderMalo(b,{addQuad(key,...values){
    for(const v of values)if(v)assert.ok(v.every(Number.isFinite));
    const corners=values.slice(0,4);
    max=Math.max(max,...corners.map(p=>p[1]-base));
    if(corners.every(p=>Math.abs(p[1]-base-crest)<1e-5)){
      caps++;
      assert.equal(key,'anthraciteMetal');
      assert.ok(values[8][1]>.99);
    }
  }},base);
  assert.ok(Math.abs(max-crest)<1e-5);
  assert.equal(caps,landings.length);
  roofs+=caps;
}
assert.equal(roofs,11);
console.log('Malohontská: 3 repeated elevations, 11 stair cores, control #602 unchanged');
