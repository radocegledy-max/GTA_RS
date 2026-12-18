import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCentreRoofs48,renderCentreWall48,renderCentreRoof48} from '../src/engine/centreRoofs48.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const expected=new Map([[2156,7.44],[2183,13.47],[2184,13.47],[2198,10.7],
  [2401,11.21],[4500,13.26],[4512,10.82],[4553,8.04],[4558,7.03]]);
const plans=new Map(models.map(b=>[b.i,b.p]));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const adjusted=models.filter(b=>b.centreRoof48);
assert.deepEqual(adjusted.map(b=>b.i).sort((a,b)=>a-b),[...expected.keys()]);
const saved=structuredClone(adjusted);
prepareCentreRoofs48(adjusted);
assert.deepEqual(saved,adjusted);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const model of adjusted){
  assert.deepEqual(plans.get(model.i),model.p);
  assert.equal(model.estimate.source,'airborne');
  for(const delta of [0,.9]){
    const b={...model,h:model.h+delta},base=b.yg+.14;
    let projected=0,peak=-Infinity,panes=0;
    function inspect(n,k,values){
      assert.ok(values.flat().filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),b.i+' invalid geometry');
      const vertices=values.slice(0,n);
      peak=Math.max(peak,...vertices.map(p=>p[1]-base));
      if(k==='sashPane')panes++;
      if(n===3 && values[8]===true)projected+=area(vertices.map(([x,,z])=>[x,z]));
    }
    const builder={addQuad:(k,...v)=>inspect(4,k,v),addTri:(k,...v)=>inspect(3,k,v)};
    for(const i of b.p.keys())renderCentreWall48(b,i,builder,base,dem);
    assert.ok(renderCentreRoof48(b,builder,base+b.h,b.r,null));
    assert.ok(Math.abs(projected-area(b.p))<.003,b.i+' roof area '+projected);
    // Post-office upper volumes are checked separately in reviewed_roofs_test.
    if(b.i===2198){
      assert.ok(Math.abs(b.surveyRidge-expected.get(b.i))<.02,'Keep the post-office roof below both stacks');
      assert.ok(Math.abs(peak-delta-12.40)<.001,'Jánošíkova wing cap '+peak);
    }else if(b.i===4558){
      assert.equal(b.surveyRidge,expected.get(b.i)); // Keep the 7.03 m roof plane below the flue.
      assert.ok(Math.abs(peak-delta-10.36)<.001,'Tomášikova cap '+peak);
    }else assert.ok(Math.abs(peak-delta-expected.get(b.i))<.02,b.i+' peak '+peak);
    if(b.i===2198)assert.ok(panes>=40,'Keep the registered post-office openings');
    if(!delta)console.log(b.i,{projected,peak,panes});
  }
}
