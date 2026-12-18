import test from 'node:test';
import assert from 'node:assert/strict';
import owner from '../src/data/billboard-owner.json' with {type:'json'};
import {layoutImage,unlock,signArtwork,verifyArtwork} from '../src/engine/billboardArt.js';

test('Billboard public bundle contains only a verifier and rejects other owners',async()=>{
  assert.equal('d' in owner,false);
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  await assert.rejects(unlock(await crypto.subtle.exportKey('jwk',pair.privateKey)),/Invalid owner/);
  const record=await signArtwork(pair.privateKey,'amfi_1','data:image/png;base64,ZW1wdHk=',false);
  assert.equal(await verifyArtwork(record),false);
  assert.equal(await verifyArtwork({...record,id:'amfi_2'}),false);
  assert.equal(await verifyArtwork({...record,art:'data:image/svg+xml;base64,YQ=='}),false);
  assert.equal(await verifyArtwork({}),false);
});

test('Image stays centred, proportional and bounded in both fitting modes',()=>{
  for(const ratio of [.5,1,1.8,3.8])for(const [w,h] of [[450,1024],[3200,678]])for(const cover of [false,true]){
    const r=layoutImage(ratio,w,h,cover);
    assert.ok(r.w<=2048 && r.h<=1536);
    assert.ok(Math.abs(r.iw/r.ih-w/h)<1e-8);
    assert.ok(Math.abs(r.w-2*r.x-r.iw)<1e-8);
    assert.ok(Math.abs(r.h-2*r.y-r.ih)<1e-8);
    assert.ok((cover?-1:1)*Math.min(r.x,r.y)>=-1e-7);
    assert.ok((cover?-1:1)*Math.max(r.x,r.y)>=-1e-7);
  }
});
