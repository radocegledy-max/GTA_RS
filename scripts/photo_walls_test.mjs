import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import * as THREE from 'three';
import {createPhotoWalls,wallId} from '../src/engine/photoWalls.js';

const data=JSON.parse(readFileSync('public/data/rs-photo-walls.json'));
const drawn=new Map(JSON.parse(gunzipSync(readFileSync('scripts/drawn-walls.json.gz')))
  .map(w=>[wallId(w[0],w[1],w[2]),w]));

test('every survey picture belongs to a drawn wall and keeps its proportions',()=>{
  const photos=createPhotoWalls(data,{},()=>new Promise(()=>{}));
  assert.ok(Object.keys(data.walls).length>0);
  for(const [id,rect] of Object.entries(data.walls)){
    const w=drawn.get(id);
    assert.ok(w,id);
    const [idx,x0,z0,x1,z1,y0,y1]=w,seg=Math.hypot(x1-x0,z1-z0);
    const found=photos.find(idx,x0,z0,seg,y1-y0);
    assert.ok(found,id);
    const [,a,c,d,e]=found;
    assert.ok(a>=0&&c>=0&&d<=1&&e<=1&&a<d&&c<e,id);
    assert.equal(found[0],'photoWall_'+rect[0]);
    // A wall that was moved or rebuilt falls back to its drawn face.
    assert.equal(photos.find(idx,x0+1,z0,seg,y1-y0),null);
    assert.equal(photos.find(idx,x0,z0,seg*1.3,y1-y0),null);
  }
});

test('pictures of one page do not overlap and every page file exists',()=>{
  data.pages.forEach((_,p)=>{
    assert.ok(existsSync(`public/textures/photo-walls/p${p}.webp`));
    const r=Object.values(data.walls).filter(w=>w[0]===p);
    r.forEach((a,i)=>r.slice(i+1).forEach(b=>
      assert.ok(a[3]<=b[1]||b[3]<=a[1]||a[4]<=b[2]||b[4]<=a[2])));
  });
  assert.ok(existsSync('public/textures/photo-walls/far0.webp'));
});

test('sharp pages load near the camera, stay within the limit and are released',async()=>{
  const pages=Array.from({length:6},(_,i)=>[i*20,0,i*20+10,10]),alive=new Set();
  const load=async url=>{const t=new THREE.Texture();t.name=url;alive.add(url);t.addEventListener('dispose',()=>alive.delete(url));return t;};
  const photos=createPhotoWalls({v:1,size:2048,pages,walls:{}},{},load,3);
  const settle=()=>new Promise(r=>setTimeout(r,5));
  const sharp=()=>[...alive].filter(u=>/\/p\d/.test(u));
  photos.update(0,0);await settle();
  assert.equal(sharp().length,3);
  photos.update(1000,1000);await settle();
  assert.equal(sharp().length,0);
});

test('a side nobody photographed borrows paint and windows of its own house only',()=>{
  const photos=createPhotoWalls({...data,looks:{
    7:[{n:[0,1],a:40,c:'#a08060',w:[[0,0,0,64,96,1,1.5]]}],
    1000702:[{n:[1,0],a:90,c:'#305070',w:[]}],
  }},{},()=>new Promise(()=>{}));
  assert.equal(photos.look(8,0,1),null);
  // The opposite side first, whatever the size of the gable picture.
  const back=photos.look(7,0,-1);
  assert.ok(back.parallel&&back.tint[0]>back.tint[2]);
  // Parts of one house share their looks, a gable borrows the windows.
  const gable=photos.look(1000701,-1,0);
  assert.ok(gable.tint[2]>gable.tint[0]);
  assert.equal(gable.windows.length,1);
  const pane=photos.pane(back,1.1,1.4,3);
  assert.equal(pane.mat,'photoWall_0');
  assert.ok(pane.w>=1.1&&pane.h>=1.4);
  // A wide shop front never becomes a stretched window.
  assert.equal(photos.pane(back,4,2.5,3),null);
});

test('borrowed windows lie on their page',()=>{
  for(const list of Object.values(data.looks))for(const q of list){
    assert.match(q.c,/^#[0-9a-f]{6}$/);
    for(const [p,x0,y0,x1,y1,w,h] of q.w){
      assert.ok(p<data.pages.length&&x0>=0&&y0>=0&&x1<=data.size&&y1<=data.size&&x0<x1&&y0<y1);
      assert.ok(w>.4&&w<3.6&&h>.4&&h<3);
    }
  }
});
