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
  for(const [id,h] of [[1284,3.26],[2082,2.51],[2229,19.11],[2231,19.12],[2233,19.43],[2353,5.68],[5589,3.83]])
    assert.equal(once.get(id)[0],h);
  useMeasuredHeights(models,...args);
  for(const b of models)assert.deepEqual(dimensions(b),once.get(b.i),'RS_'+b.i);
});
