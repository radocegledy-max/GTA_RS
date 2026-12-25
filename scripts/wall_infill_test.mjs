// Bare walls repeat the windows of their own building and never touch a surveyed one.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wallInfill,hasInfill} from '../src/engine/wallInfill.js';
import infill from '../src/data/wall-infill.json' with {type:'json'};
const models=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const byId=new Map(models.map(b=>[b.i,b]));
let cells=0;
for(const [id,walls] of Object.entries(infill)){
  const b=byId.get(+id);
  assert.ok(![2058,3086,3127].includes(+id),id);
  if(b)assert.ok(!['cinziak','tower','garage','canopy'].includes(b.c),id);
  for(const [x0,z0,tx,tz,nx,nz,list] of walls){
    assert.ok(Math.abs(Math.hypot(tx,tz)-1)<1e-3&&Math.abs(tx*nx+tz*nz)<1e-3,id);
    for(const [u,y,w,h] of list){assert.ok(u-w/2>.2&&w>=.5&&h>=.45&&y-h/2>=.45,id);cells++;}
  }
}
assert.ok(Object.keys(infill).length>400&&cells>6000);
// The yard side of the grammar school on Daxnerova.
assert.ok(hasInfill({i:4801})&&!hasInfill({i:2058}));
const pool=()=>({n:0,pushBox(...a){assert.ok(a.every(Number.isFinite));this.n++;}});
const glass=pool(),frame=pool(),sill=pool(),flat={surfaceAt:()=>0};
const made=wallInfill({i:4801,yg:0,h:17},flat,glass,frame,sill,true);
assert.ok(made>10&&glass.n===made&&sill.n===made&&frame.n>=4*made);
// Nothing is drawn below ground or above the eaves.
assert.equal(wallInfill({i:4801,yg:0,h:17},{surfaceAt:()=>30},pool(),pool(),pool()),0);
assert.equal(wallInfill({i:4801,yg:0,h:2},flat,pool(),pool(),pool()),0);
console.log('Wall infill:',Object.keys(infill).length,'buildings',cells,'windows');
