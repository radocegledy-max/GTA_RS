import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {weatherLight} from '../src/engine/weatherLight.js';
import {COLOURS} from '../src/engine/coverings80.js';

const {walls}=JSON.parse(readFileSync('src/data/wall-colors69.json'));
const halls=new Set(Object.keys(JSON.parse(readFileSync('src/data/halls79.json')).walls).map(k=>+k.split('_')[0]));
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const rgb=h=>[h>>16&255,h>>8&255,h&255].map(v=>lin(v/255));

test('the houses repainted after the last walk carry a paint read from a photograph',()=>{
  const now=Object.entries(walls).filter(([,q])=>q.run===82);
  assert.ok(now.length>=55,`${now.length}`);
  for(const [id,q] of now){
    assert.equal(q.src,'citanie71',id);
    assert.ok(!halls.has(+id.split('_')[0]),`${id} belongs to the halls`);
  }
  for(const id of ['924','1822','4190','564','2825','5075'])assert.notEqual(walls[id]?.run,82,id);
});

test('daylight in the shade is not green',()=>{
  const day=weatherLight({sunElevation:40,sunAzimuth:180,cloud:.2,fog:0,night:0,rain:0,snow:0,clock:12,thunder:0});
  const sky=rgb(day.hemiSky),ground=rgb(day.hemiGround);
  const [r,g,b]=sky.map((v,i)=>v+ground[i]);
  assert.ok(g<(r+b)/2,`${r} ${g} ${b}`);
  assert.ok(ground[0]>ground[1]&&ground[1]>ground[2],'the ground reflects a warm light');
});

test('dark roof coverings are dark',()=>{
  const lum=h=>{const c=rgb(parseInt(h.slice(1),16));return .2126*c[0]+.7152*c[1]+.0722*c[2];};
  for(const n of ['antracit','tmavosiva','tmavohneda'])assert.ok(lum(COLOURS[n])<.11,n);
  assert.ok(lum(COLOURS.svetlosiva)>.35);
});
