import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderCountyHouse46} from '../src/engine/countyHouse46.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const model=models.find(b=>b.i===2408);
const area=p=>Math.abs(p.reduce((acc,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return acc+x*v-z*u;
},0))*.5;
assert.equal(renderCountyHouse46({i:0}),false);
assert.equal(renderCountyHouse46({...model,p:[]}),false);
assert.equal(renderCountyHouse46({...model,ho:[[]]}),false);
for(const scale of [1,.92,1.08]){
  const b={...model,h:model.h*scale},before=JSON.stringify(b);
  let projected=0,panes=0,top=-Infinity,faces=0;
  const tips=new Set(),base=b.yg+.14;
  function verify(key,n,values){
    assert.ok(values.flat().filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),b.i+' invalid');
    if(key==='sashPane')panes++;
    if(n===3 && values[6]?.[1]===1 && values[8]===true && key!=='darkSpireMetal')
      projected+=area(values.slice(0,n).map(([x,,z])=>[x,z]));
    if(n===3 && key==='darkSpireMetal' && values[2][1]>base+22*scale)
      tips.add(+((values[2][1]-base)/scale).toFixed(2));
    top=Math.max(top,...values.slice(0,n).map(a=>a[1]-base));
    faces++;
  }
  const builder={addQuad:(k,...v)=>verify(k,4,v),addTri:(k,...v)=>verify(k,3,v)};
  assert.equal(renderCountyHouse46(b,builder,dem),true);
  assert.equal(JSON.stringify(b),before);
  console.log({id:b.i,scale,top,panes,faces,projected,plan:area(b.p)});
  assert.ok(Math.abs(top-26.73*scale)<.01);
  assert.deepEqual([...tips].sort((a,b)=>a-b),[22.93,23.82,23.92,24.04,26.02,26.25,26.57,26.73]);
  assert.ok(Math.abs(projected-area(b.p))<.015);
  assert.equal(panes,145);
}
