import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createPhotoWalls} from '../src/engine/photoWalls.js';
import {photoPaint53} from '../src/engine/photoPaint53.js';

const data=JSON.parse(readFileSync('public/data/rs-photo-walls.json'));
const review=JSON.parse(readFileSync('scripts/photo-walls-review53.json'));
const paints=JSON.parse(readFileSync('src/data/photo-paint53.json'));
const house=k=>+k>=1e6?Math.floor((+k-1e6)/100):+k;

test('walls rejected in the v53 review show their drawn face again',()=>{
  assert.equal(Object.keys(review.removeWalls).length,25);
  for(const key of Object.keys(review.removeWalls))assert.equal(data.walls[key],undefined,key);
  assert.equal(Object.keys(data.walls).length,149);
});

test('a house with a shown picture takes its paint from that picture',()=>{
  const photos=createPhotoWalls(data,{},()=>new Promise(()=>{}));
  for(const [id,list] of Object.entries(review.housePaint)){
    const shown=list.filter(q=>data.walls[q.wall]);
    assert.ok(shown.length,id);
    const own=Object.entries(data.looks).filter(([k])=>house(k)===+id).flatMap(([,v])=>v.map(q=>q.c)).sort();
    assert.deepEqual(own,shown.map(q=>q.c).sort(),id);
    for(const q of shown)assert.ok(photos.look(q.idx,q.n[0],q.n[1]).parallel,id);
    assert.ok(shown.some(q=>q.c===paints[id]),id);
  }
});

test('gables follow the picture on houses only',()=>{
  const id=+Object.keys(paints)[0];
  const rgb=[.5,.5,.5];
  assert.equal(photoPaint53(id,{c:'house'},rgb),rgb);
  assert.notDeepEqual(rgb,[.5,.5,.5]);
  assert.deepEqual(photoPaint53(id,{c:'cinziak'},[.5,.5,.5]),[.5,.5,.5]);
  assert.deepEqual(photoPaint53(1e6+id*100+2,{c:'house'},[.5,.5,.5]),rgb);
  assert.deepEqual(photoPaint53(999999,{c:'house'},[.5,.5,.5]),[.5,.5,.5]);
});
