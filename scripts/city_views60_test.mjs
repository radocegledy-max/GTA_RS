import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const places=read('src/engine/cityViews.js').split('const places=[')[1].split('];')[0];
const entries=[...places.matchAll(/^  \['([^']+)',\s*'[^']+',\s*(\d+|null),/gm)].map(([,s,i])=>[s,i==="null"?null:+i]);
assert.equal(entries.length,places.trim().split('\n').length);
const keys=new Map(entries);
assert.equal(keys.size,entries.length,'Each view must be independently selectable');
const links=read('public/revizia.js').split('const views = {')[1].split('};')[0];
const checked=new Set();
for(const [,id,slug] of links.matchAll(/(\d+):'([^']+)'/g)){
  assert.ok(keys.has(slug),slug);
  // Some overview cameras cover an ensemble. If there are multiple
  // destinations at a site, ensure the selected block stays unambiguous.
  if([5362,2405,6098,6199,2774,2203].includes(+id)){
    assert.equal(keys.get(slug),+id,slug);
    checked.add(+id);
  }
}
assert.equal(checked.size,6);
assert.equal(keys.get('skultetyho-podjazd'),4529);
console.log({uniqueViews:keys.size,linked:checked.size});
