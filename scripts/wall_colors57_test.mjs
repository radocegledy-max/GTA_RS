import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {wallColors54} from '../src/engine/wallColors54.js';
import {wallColors57} from '../src/engine/wallColors57.js';

const data=JSON.parse(readFileSync('public/data/rs-photo-walls.json'));
const fix=JSON.parse(readFileSync('src/data/wall-colors57.json'));
const v54=JSON.parse(readFileSync('src/data/wall-colors54.json'));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mean=h=>rgb(h).reduce((a,b)=>a+b)/3;
const house=k=>+k>=1e6?Math.floor((+k-1e6)/100):+k;

test('every v57 paint names its sample and carries its measurement',()=>{
  const walls=Object.entries(fix.walls);
  assert.ok(walls.length>1200&&fix.counts.painted>900);
  const seen=new Set();
  for(const [key,q] of walls){
    assert.match(q.c,/^#[0-9a-f]{6}$/,key);
    assert.equal(data.looks[q.idx][q.at].c,q.was,key);
    assert.ok(!seen.has(q.idx+':'+q.at),key);
    seen.add(q.idx+':'+q.at);
    assert.ok(Math.max(...rgb(q.c))<=250,key);
    if(q.level){
      // No crop to measure: the hue stays, the level rises by the known share.
      assert.equal(q.raw,undefined,key);
      assert.ok(mean(q.c)>mean(q.was),key);
      continue;
    }
    assert.ok(key.startsWith(q.idx+'_'),key);
    assert.ok(q.share>=.25&&q.px>=600&&q.views>=1&&q.raw.length===3,key);
    // Only a wall seen well and plainly dark in its crop is painted dark.
    if(Math.max(...rgb(q.c))<160&&q.with===1)assert.ok(q.deep&&q.dev<-.3,key);
  }
  assert.equal(walls.filter(([,q])=>!q.level).length,fix.counts.painted);
  assert.equal(walls.filter(([,q])=>q.level).length,fix.counts.levelOnly);
});

test('v57 leaves the walls of v54 and the pictured houses alone',()=>{
  const taken=new Set(Object.values(v54.walls).map(q=>q.idx+':'+q.at));
  for(const [key,q] of Object.entries(fix.walls))assert.ok(!taken.has(q.idx+':'+q.at),key);
  const out=wallColors57(wallColors54(data));
  const mine=new Map(Object.values(fix.walls).map(q=>[q.idx+':'+q.at,q]));
  let both=0;
  for(const [idx,list] of Object.entries(data.looks))list.forEach((q,at)=>{
    const now=out.looks[idx][at],id=idx+':'+at;
    assert.deepEqual({...now,c:0},{...q,c:0});
    if(mine.has(id)){assert.equal(now.c,mine.get(id).c);both++;}
    else if(!taken.has(id))assert.equal(now.c,q.c);
  });
  assert.equal(both,mine.size);
  assert.equal(both+taken.size+fix.counts.kept['shown picture decides']+(fix.counts.kept['as light as it can be']||0),fix.counts.samples);
});

test('walls of one house that share a hue share the paint',()=>{
  const by=new Map();
  for(const q of Object.values(fix.walls))if(q.with>1){
    const k=house(q.idx)+q.c;
    by.set(k,(by.get(k)||0)+1);
  }
  for(const q of Object.values(fix.walls))if(q.with>1)assert.equal(by.get(house(q.idx)+q.c),q.with);
});

test('a sample that changed in the file is not overwritten',()=>{
  const q=Object.values(fix.walls)[0];
  const moved={...data,looks:{...data.looks,[q.idx]:data.looks[q.idx].map(o=>({...o,c:'#123456'}))}};
  assert.equal(wallColors57(moved).looks[q.idx][q.at].c,'#123456');
});

test('the level of the new paints matches the walls measured against white',()=>{
  const m=JSON.parse(fix.note.match(/\{.*?\}/)[0]);
  assert.ok(m.walls>=350&&Math.abs(m.lightMedian)<.02&&m.lightHalf<.07&&m.hueCorr>.8);
});
