import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

test('Reopening the full city leaves registered wall and roof dimensions unchanged',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
  const models=read('rs-buildings-3d');
  const args=[read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates')];
  const dimensions=b=>[b.h,b.surveyRidge,b.rf?.m,b.rise,b.sectionEave];
  useMeasuredHeights(models,...args);
  const once=new Map(models.map(b=>[b.i,dimensions(b)]));
  for(const [id,h] of [[1284,3.26],[2082,2.51],[2229,19.11],[2231,19.12],[2233,19.43],[2353,5.68],[2839,6.88],[5589,3.83]])
    assert.equal(once.get(id)[0],h);
  useMeasuredHeights(models,...args);
  for(const b of models)assert.deepEqual(dimensions(b),once.get(b.i),'RS_'+b.i);
});

test('The fallback BU pass preserves SRF1 ridge and eave pairs on every load',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
  const expected=new Map([[1036,8.52],[1399,7.10],[4763,8.52]]);
  const models=read('rs-buildings-3d').filter(b=>expected.has(b.i));
  const bu=read('rs-bu'),facades=read('rs-scan-facades').facades,estimates=read('rs-height-estimates');
  assert.equal(models.length,expected.size);
  for(let load=0;load<3;load++){
    useMeasuredHeights(models,bu,facades,estimates);
    for(const b of models){
      assert.ok(bu[b.i].iou>=.65);
      assert.equal(b.surveyRidge,expected.get(b.i));
      assert.equal(b.h,3.8);
      assert.ok(Math.abs(b.h+b.rise-b.surveyRidge)<.001,'RS_'+b.i);
    }
  }
});

test('BU fallback preserves registered window elevations and pitched gable references',()=>{
  const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
  const expected=new Map([[62,3.90],[4253,3.80],[1726,5.90],[2837,7.38],[4932,3.80],[5073,3.80],[5089,3.80]]);
  const models=read('rs-buildings-3d').filter(b=>expected.has(b.i));
  assert.equal(models.length,expected.size);
  const args=[read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates')];
  for(let load=0;load<3;load++){
    useMeasuredHeights(models,...args);
    for(const b of models){
      assert.equal(b.h,expected.get(b.i),String(b.i));
      if(b.i===62||b.i===4253)assert.equal(b.rf.m,'hip');
    }
  }
});
