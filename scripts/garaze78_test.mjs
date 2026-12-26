import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import data from '../src/data/garages78.json' with {type:'json'};
import {useGarages78,createGates78,renderRoof78,gateTop78} from '../src/engine/garages78.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
// The same steps as in main.js, up to the garages.
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),from={};
for(const m of main.matchAll(/import\s*\{([^}]+)\}\s*from\s*'\.\/engine\/([^']+)'/g))
  for(const n of m[1].split(','))from[n.trim().split(/\s+as\s+/)[0]]=m[2];
const step=async n=>(await import('../src/engine/'+from[n]))[n];
const {DemField}=await import('../src/engine/dem.js');
const dem=new DemField(read('rimavska-sobota-dem')),osm=read('rimavska-sobota-osm');
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
(await step('applyFootprintShifts54'))(models,dem);
(await step('addOutbuildings'))(models,osm.buildings,dem);
(await step('useMeasuredHeights'))(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
(await step('useAerialGround'))(dem,models);
const order=[...main.matchAll(/^\s*(use\w+)\(buildings3d/gm)].map(m=>m[1]);
assert.equal(order.at(-1),'useGarages78');
for(const n of order.slice(0,-1))if(n!=='useMeasuredHeights')(await step(n))(models);
const garages=new Map(models.filter(b=>b.c==='garage').map(b=>[b.i,b]));
const before=new Map([...garages].map(([i,b])=>[i,structuredClone(b)]));
useGarages78(models);

test('every record names a garage, its kind and its source',()=>{
  for(const [i,[kind,colour,src]] of Object.entries(data.gates).map(([i,q])=>[i,q[0]==='0'?['0','000000',q[1]]:q])){
    assert.match(kind,/^[VHPDKCWB0]$/,i);
    assert.match(colour,/^[0-9a-f]{6}$/,i);
    assert.match(src,/^(foto|odhad)$/,i);
  }
  for(const r of data.rows){
    assert.ok(r.src.length&&r.src.every(k=>/^\d+_\d+$/.test(k)));
    assert.match(r.wall,/^[0-9a-f]{6}$/);
  }
  const all=data.rows.flatMap(r=>r.ids);
  assert.equal(new Set(all).size,all.length);
});

test('no roof is farther from the scan than the former one',()=>{
  const ids=data.roofs.flatMap(r=>Object.keys(r.ids));
  assert.equal(new Set(ids).size,ids.length);
  for(const r of data.roofs){
    assert.ok(r.fit[0]<r.fit[1],r.row+': '+r.fit);
    assert.ok(r.fit[0]<=.16&&r.fit[2]>=8);
  }
});

const builder=()=>{const q=[];return {q,
  addQuad:(m,a,b,c,d,s,t,u,v,n)=>q.push([m,[a,b,c,d],n]),
  addTri:(m,a,b,c)=>q.push([m,[a,b,c]])};};
test('a row has one roof: neighbours meet without a step or an edge between them',()=>{
  let seams=0,roofs=0;
  for(const r of data.roofs)for(const [i,sides] of Object.entries(r.ids)){
    const b=garages.get(+i);
    if(!b?.roof78)continue;
    roofs++;
    const out=builder();
    assert.ok(renderRoof78(b,out,b.yg+.14+b.h,'roofBitumen',[1,1,1],null,[1,1,1]));
    assert.ok(b.h>1.75,i+' '+b.h);
    for(const [m,p] of out.q)assert.ok(p.flat().every(Number.isFinite),i+m);
    [...sides].forEach((s,k)=>{
      if(s!=='s')return;
      seams++;
      const a=b.p[k],c=b.p[(k+1)%b.p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
      const on=([x,,z])=>Math.abs((x-a[0])*(c[1]-a[1])-(z-a[1])*(c[0]-a[0]))/L<.004;
      assert.ok(!out.q.some(([,p,n])=>n&&Math.abs(n[1])<.1&&p.every(on)&&
        Math.abs(n[0]*(c[0]-a[0])+n[2]*(c[1]-a[1]))/L<.01),i+' wall on a shared side');
    });
  }
  assert.equal(roofs,data.roofs.reduce((n,r)=>n+Object.keys(r.ids).length,0));
  assert.ok(seams>2000,seams);
});

test('footprints stay; other buildings are untouched',()=>{
  for(const [i,b] of garages){
    assert.deepEqual(b.p,before.get(i).p);
    if(!b.wall78&&!b.roof78&&!b.gate78)assert.deepEqual(b,before.get(i));
  }
});

test('gates: one instance per leaf, none on a wall without a gate',()=>{
  class Pool{constructor(){this.t=[];}pushBox(...a){this.t.push(a);}
    buildMesh(g,m){return this.t.length?{n:this.t.length,setColorAt(){},m}:null;}}
  const pool=createGates78(Pool),meshes=[];
  let n=0;
  for(const b of garages.values())if(b.gate78){
    assert.equal(pool.push(b,0,0,0,1,0,1.7,2.9,2.3,0),true);
    if(b.gate78[0]!=='0')n++;
  }
  assert.equal(pool.push({i:-1},0,0,0,1,0,1,2,2,0),false);
  pool.addTo({add:m=>meshes.push(m)},null);
  assert.ok(meshes.length<=9,'draw calls');
  assert.equal(meshes.filter(m=>m.m.name!=='gateFrame78').reduce((s,m)=>s+m.n,0),n);
});

test('6124: brown plinth 28 cm high, white ribbed gate',()=>{
  const b=garages.get(6124);
  assert.deepEqual(b.row78.plinth,['7a4e42',.28]);
  assert.equal(b.gate78[0],'V');
  assert.ok(gateTop78(b,2)-b.yg>2.1);
});
