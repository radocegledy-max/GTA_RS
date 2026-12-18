import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {renderSobotkaWorks} from '../src/engine/sobotkaWorks.js';
import {layout} from '../src/engine/facadePlan.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-bu');
addSobotka(models,[],dem);
useMeasuredHeights(models,survey,{});
const plan=id=>models.find(b=>b.i===id);
const hall=plan(6120);
assert.equal(hall.c,'industrial');
assert.equal(hall.rf.m,'flat');
assert.ok(Math.abs((hall.yg+hall.h)-(plan(6191).yg+plan(6191).h))<1e-6);
for(const id of [6082,6092,6130,6211,6219,6258,6364,6375]) {
  const b=plan(id);
  assert.equal(b.c,id===6219||id===6258?'office':'industrial');
  const area=p=>Math.abs(p.reduce((sum,[x,z],i)=>{
    const [u,v]=p[(i+1)%p.length]; return sum+x*v-z*u;
  },0)/2);
  let total=0,peak=-Infinity;
  const builder={addQuad(){},addTri(key,a,c,d,uv0,uv1,uv2,n){
    assert.ok([a,c,d,uv0,uv1,uv2,n].flat().every(Number.isFinite));
    if(key==='plasterClean')return;
    total+=area([a,c,d].map(([x,,z])=>[x,z]));
    peak=Math.max(peak,a[1],c[1],d[1]);
  }};
  assert.ok(renderSobotkaWorks(b,builder,b.h,b.r));
  assert.ok(Math.abs(total-area(b.p))<1e-4,[id,total,area(b.p)]);
  {
    const measured={6082:8.26,6092:8.18,6130:9.5,6211:6.55,6219:7.96,6258:8.4,6364:11.75,6375:7.85};
    assert.equal(b.estimate.source,'scan');
    assert.ok(Math.abs(peak-measured[id])<.01);
  }
  if(id===6219){
    const bays=layout(b,0,24,()=>0,true,true);
    assert.equal(new Set(bays.map(q=>q.b)).size,2);
  }
}
assert.equal(plan(6258).c,'office');
assert.equal(plan(6392).c,'house');
