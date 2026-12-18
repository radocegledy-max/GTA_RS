import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareBartok46,renderBartok46Face,renderBartok46Roof} from '../src/engine/bartok46.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const before=new Map(models.map(b=>[b.i,JSON.stringify(b.p)]));
prepareBartok46(models);
const ids=models.filter(b=>b.bartok46).map(b=>b.i).sort((a,b)=>a-b);
assert.deepEqual(ids,[2103,2388,2389,2390,2391,2394,2395]);
const area=p=>Math.abs(p.reduce((acc,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return acc+x*v-z*u;
},0))*.5;
for(const b of models.filter(q=>q.bartok46)){
  assert.equal(JSON.stringify(b.p),before.get(b.i));
  let projected=0,panes=0,top=-Infinity,faces=0;
  const base=b.yg+.14;
  function verify(key,n,values){
    assert.ok(values.flat().filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),b.i+' invalid');
    if(key==='sashPane')panes++;
    if(n===3 && values[6]?.[1]===1 && values[8]===true)projected+=area(values.slice(0,n).map(([x,,z])=>[x,z]));
    top=Math.max(top,...values.slice(0,n).map(a=>a[1]-base));
    faces++;
  }
  const builder={addQuad:(k,...v)=>verify(k,4,v),addTri:(k,...v)=>verify(k,3,v)};
  for(let i=0;i<b.p.length;i++)renderBartok46Face(b,i,builder,base,dem);
  renderBartok46Roof(b,builder,base+b.h,b.r,null);
  console.log({id:b.i,top,panes,faces,projected,plan:area(b.p)});
  assert.ok(Math.abs(top-b.surveyRidge)<.01);
  assert.ok(Math.abs(projected-area(b.p))<.015);
  if(b.i===2391)assert.equal(panes,5);
  if(b.i===2394)assert.ok(panes>20);
}
