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
