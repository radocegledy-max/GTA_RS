import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createPhotoWalls} from '../src/engine/photoWalls.js';
import {wallColors54} from '../src/engine/wallColors54.js';

const data=JSON.parse(readFileSync('public/data/rs-photo-walls.json'));
const fix=JSON.parse(readFileSync('src/data/wall-colors54.json'));
const review=JSON.parse(readFileSync('scripts/photo-walls-review53.json'));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mean=h=>rgb(h).reduce((a,b)=>a+b)/3;
const house=k=>+k>=1e6?Math.floor((+k-1e6)/100):+k;

test('every corrected paint carries its own measurement against a white reference',()=>{
  const walls=Object.entries(fix.walls);
  assert.ok(walls.length>300);
  for(const [key,q] of walls){
    assert.match(q.c,/^#[0-9a-f]{6}$/,key);
    assert.equal(data.looks[q.idx][q.at].c,q.was,key);
    assert.ok(key.startsWith(q.idx+'_'),key);
    assert.ok(Math.max(...rgb(q.c))<=245,key);
    if(q.hue==='sibling'){
      // Same building, same former paint, and that wall has a measurement.
      const of=fix.walls[q.of];
      assert.ok(of&&of.hue!=='sibling'&&house(of.idx)===house(q.idx),key);
      assert.equal(q.c,of.c,key);
      assert.ok(rgb(q.was).every((v,i)=>Math.abs(v-rgb(of.was)[i])<=10),key);
      continue;
    }
    assert.ok(['reference','neutral','kept'].includes(q.hue),key);
    assert.ok(q.ratio>.3&&q.ratio<=.9,key);
    assert.ok(q.whitePx>=80&&q.members>=2&&q.px>=4000&&q.openings>=1,key);
    assert.ok(q.confidence>=.35&&q.burnt<=.6&&q.share>=.15,key);
    assert.equal(q.cast.length,3,key);
    // The correction never darkens: that would need more than this method.
    assert.ok(mean(q.c)>=mean(q.was)+4,key);
  }
});

test('a wall without a reliable reference keeps its former paint',()=>{
  const out=wallColors54(data);
  const touched=new Set(Object.values(fix.walls).map(q=>q.idx+':'+q.at));
  assert.equal(touched.size,Object.keys(fix.walls).length);
  let same=0,changed=0;
  for(const [idx,list] of Object.entries(data.looks))list.forEach((q,at)=>{
    const now=out.looks[idx][at];
    assert.deepEqual({...now,c:0},{...q,c:0});
    if(touched.has(idx+':'+at)){changed++;assert.notEqual(now.c,q.c);}
    else{same++;assert.equal(now.c,q.c);}
  });
  assert.equal(changed,fix.counts.measured);
  assert.equal(same+changed,fix.counts.samples);
  assert.equal(same,Object.values(fix.counts.left).reduce((a,b)=>a+b,0));
  assert.equal(Object.keys(fix.left).length,same);
});

test('a sample that changed in the file is not overwritten',()=>{
  const q=Object.values(fix.walls)[0];
  const moved={...data,looks:{...data.looks,[q.idx]:data.looks[q.idx].map(o=>({...o,c:'#123456'}))}};
  assert.equal(wallColors54(moved).looks[q.idx][q.at].c,'#123456');
  assert.equal(wallColors54(null),null);
});

test('no measured wall turns blue unless the house was blue before',()=>{
  for(const [key,q] of Object.entries(fix.walls)){
    const [r,,b]=rgb(q.c),[r0,,b0]=rgb(q.was);
    if(b>r)assert.ok(b0>=1.1*r0,key);
  }
});

test('family houses with a shown survey picture keep the paint of that picture',()=>{
  const ids=new Set(Object.keys(review.housePaint).map(Number));
  for(const [key,q] of Object.entries(fix.walls))assert.ok(!ids.has(house(q.idx)),key);
  const photos=createPhotoWalls(wallColors54(data),{},()=>new Promise(()=>{}));
  for(const [id,list] of Object.entries(review.housePaint))for(const q of list.filter(q=>data.walls[q.wall])){
    const before=createPhotoWalls(data,{},()=>new Promise(()=>{})).look(q.idx,q.n[0],q.n[1]);
    assert.deepEqual(photos.look(q.idx,q.n[0],q.n[1]).tint,before.tint,id);
  }
});
