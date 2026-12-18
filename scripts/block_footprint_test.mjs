// Run with node scripts/block_footprint_test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blindEdges } from '../src/engine/blockFootprint.js';
import { addOutbuildings } from '../src/engine/outbuildings.js';
import { DemField } from '../src/engine/dem.js';
import { useMeasuredHeights } from '../src/engine/surveyHeights.js';

const block = { c:'cinziak', h:24 };
// A long stepped riser with an intermediate survey vertex beside a simple one.
const plan = [
  [0,0],[0,12],[8,12],[8,16],[9,16],[10,16],[10,14],[12,14],[12,12],
  [24,12],[24,15],[28,15],[28,12],[36,12],[36,0],
];
const expected = new Set([2,3,4,5,6,7,9,10,11]);
for (let start=0; start<plan.length; start++) {
  const p = [...plan.slice(start), ...plan.slice(0,start)]
    .map(([x,z]) => [512+.6*x-.8*z, 242+.8*x+.6*z]);
  assert.deepEqual(blindEdges({...block,p}),
    new Set([...expected].map(i => (i+plan.length-start)%plan.length)));
}
assert.equal(blindEdges({...block,p:plan,c:'house'}).size,0);
const recess = [[0,0],[0,12],[11,12],[11,9],[15,9],[15,12],[26,12],[26,0]];
assert.equal(blindEdges({...block,p:recess}).size,0);
const endBay = [[0,0],[0,4],[-2,4],[-2,8],[0,8],[0,12],[30,12],[30,0]];
assert.equal(blindEdges({...block,p:endBay}).size,0);

const read = name => JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const city = read('rs-buildings-3d'), scan = read('rs-scan-facades');
addOutbuildings(city,read('rimavska-sobota-osm').buildings,new DemField(read('rimavska-sobota-dem')));
useMeasuredHeights(city,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks = city.filter(b => b.c==='cinziak' || b.c==='tower');
const mask = id => blindEdges(blocks.find(b => b.i===id));
for (const id of [1205,1206,2199,2200,4044]) assert.deepEqual(mask(id),new Set([13,14,15]));
for (const id of [2317,2318,2319]) assert.deepEqual(mask(id),new Set([8,9,10]));
assert.deepEqual(mask(2320),new Set([22,23,0]));
assert.deepEqual(mask(2311),new Set([3,7]));
assert.deepEqual(mask(3326),new Set([2,3,4]));
assert.deepEqual(mask(853),new Set([2,3,4,5,6,8,9,10,11,12,14,15,16,17,18]));
assert.equal(mask(2350).size,36);
assert.equal(mask(921).size,21);
assert.ok(mask(921).has(66) && !mask(921).has(4));
for (const key of ['855_6','929_33','930_73','931_19','936_32','2201_17']) {
  const [id,edge] = key.split('_').map(Number);
  assert.ok(scan.photoKeys.includes(key) && scan.facades[key]);
  assert.ok(!mask(id).has(edge) && mask(id).has(edge-1) && mask(id).has(edge+1));
}

let withBlind=0, faces=0;
for (const b of blocks) {
  const n = b.p.length, edges = blindEdges(b);
  assert.equal(blindEdges(b),edges);
  assert.ok(edges.size < n && [...edges].every(i => i>=0 && i<n));
  assert.deepEqual(blindEdges({...b,p:b.p.slice().reverse()}),
    new Set([...edges].map(i => (n*2-i-2)%n)), 'Reversed ring of '+b.i);
  if (edges.size) withBlind++;
  faces += edges.size;
}
console.log({blocks:blocks.length,withBlind,faces});
