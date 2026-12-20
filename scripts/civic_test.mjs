// node scripts/civic_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCivic,civicType,civicLayout} from '../src/engine/civicSurvey.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d');
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
prepareCivic(models);
const original=models.map(b=>[b.c,b.h,b.rf?.m]);
prepareCivic(models);
assert.deepEqual(models.map(b=>[b.c,b.h,b.rf?.m]),original,'classification must be stable');
const totals={school:0,workshop:0,public:0,walls:0,survey:0,model:0};
const walls={};
for (const b of models) {
  const type=civicType(b);
  if (!type) continue;
  totals[type]++;
  if (type==='school') assert.ok(!['cinziak','tower','industrial','hall'].includes(b.c),b.i);
  b.p.forEach(([x,z],edge)=>{
    if (b.f?.[edge]&1) return;
    const [x2,z2]=b.p[(edge+1)%b.p.length], L=Math.hypot(x2-x,z2-z);
    if (L<.02) return;
    const ground=u=>dem.surfaceAt(x+(x2-x)*u/L,z+(z2-z)*u/L)-b.yg-.14;
    const cells=civicLayout(b,edge,L,ground,!!(b.f?.[edge]&2),false);
    if (cells===null) return;
    totals.walls++;
    const key=b.i+'_'+edge;
    walls[key]=cells;
    for (const q of cells) {
      assert.equal(q.kind,'window');
      assert.ok(q.l>=.14 && q.r<=L-.14 && q.t<=b.h-.26 && q.b>=.51,key);
      assert.ok(q.b>=ground((q.l+q.r)/2)+.14-1e-6,key);
      assert.ok(cells.every(v=>v===q || Math.max(v.l-q.r,q.l-v.r,v.b-q.t,q.b-v.t)>=.149),key);
      totals[q.source]++;
    }
  });
}
console.log(totals);
for (const [key,count] of Object.entries({
  '2525_5':60,'2525_4':0,'2525_6':0,
  '5_0':48,'5_1':2,
  '1282_3':0,'1223_0':0,'1223_2':0,'1223_1':22,'1795_5':14,'2529_7':15,
  '4801_86':24,'4801_89':24,'4801_93':24,'4801_96':18,
  '4503_13':17,'4504_1':0,'4504_2':20,'4505_3':15,'4506_1':34,'3871_7':0,'4104_3':0,'4104_6':18
})) assert.equal(walls[key]?.length,count,key);
const dob1287=[0,1,2,3].map(i=>walls['1287_'+i]);
assert.deepEqual(dob1287.map(q=>q.length),[2,3,3,3]);
assert.equal(dob1287.flat().filter(q=>q.source==='model').length,4);
assert.equal(walls['5_0'].filter(q=>q.source==='survey').length,30);
assert.equal(walls['3111_31'].filter(q=>q.source==='model').length,8);
assert.equal(walls['3111_31'].filter(q=>q.source==='survey').length,16);
assert.equal(walls['4505_3'].filter(q=>q.source==='model').length,2);
assert.equal(walls['4506_1'].filter(q=>q.source==='model').length,14);
assert.equal(models.find(b=>b.i===1280).h,10.58); // SRF1 parapet 11.00, school slabs only
// Tauris now has a single retail floor and a separate pitched roof.
const tauris=models.find(b=>b.i===1278);
assert.equal(tauris.h,4.55);
assert.equal(tauris.h+tauris.rise,8.66);
assert.equal(tauris.surveyRidge,8.66);
assert.equal(tauris.rf.m,'hip');
assert.equal(models.find(b=>b.i===5138).h,7.72);
// Tall apartment blocks used to be classified as workshops before the
// roof pass. Their residential corrections must survive the civic pass.
for (const id of [850,853,922,927,928,929,945,2483,2484,2487]) {
  const b=models.find(v=>v.i===id);
  assert.equal(b.c,'cinziak');
  assert.equal(civicType(b),null);
}
assert.ok(walls['909_17'].length===20 && walls['909_17'].every(w=>w.b>=5.87));
