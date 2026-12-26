import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {drawTurrets83,turrets83,useTurrets83} from '../src/engine/turrets83.js';

const {roofs}=JSON.parse(readFileSync('src/data/turrets83.json'));
const models=JSON.parse(readFileSync('public/data/rs-buildings-3d.json')).filter(b=>turrets83[b.i]);

test('six corner houses get a plain roof and a turret on their corner',()=>{
  assert.equal(useTurrets83(models),6);
  for(const b of models){
    const q=turrets83[b.i];
    if(roofs[b.i])assert.ok(b.roofMesh53?.t.length,`${b.i} roof`);
    assert.ok(Math.min(...b.p.map(([x,z])=>Math.hypot(x-q.at[0],z-q.at[1])))<q.r+.7,`${b.i} stands on the plan`);
    if(roofs[b.i])assert.ok(roofs[b.i].now[0]<25,`${b.i} main roof is near the scan`);
  }
});

test('turret faces are finite, face outwards and carry windows',()=>{
  const faces=[],boxes=[],push=(key,p,n)=>faces.push({key,p,n});
  const builder={addQuad:(k,a,b,c,d,u,v,w,z,n)=>push(k,[a,b,c,d],n),addTri:(k,a,b,c,u,v,w,n)=>push(k,[a,b,c],n)};
  const pool={pushBox:(...v)=>boxes.push(v)};
  assert.equal(drawTurrets83(models,builder,{glass:pool,frame:pool}),6);
  for(const {p,n} of faces){
    assert.ok(p.flat().every(Number.isFinite));
    const u=p[1].map((v,i)=>v-p[0][i]),w=p.at(-1).map((v,i)=>v-p[0][i]);
    const c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    assert.ok(c.reduce((s,v,i)=>s+v*n[i],0)>=-1e-9,'winding agrees with the normal');
  }
  assert.ok(boxes.length>40&&boxes.flat().every(Number.isFinite));
});

test('a bare model draws no turret',()=>{
  assert.equal(drawTurrets83([{i:2436,p:[],yg:0}],{},{}),0);
});
