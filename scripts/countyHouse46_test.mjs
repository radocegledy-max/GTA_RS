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
  const glass=[];
  function panesOn(start,end){
    const [x,z]=b.p[start],[u,v]=b.p[end],L=Math.hypot(u-x,v-z);
    const tx=(u-x)/L,tz=(v-z)/L;
    return glass.map(points=>{
      const [xx,,zz]=points[0],[ex,,ez]=points[1];
      const d=(zz-z)*tx-(xx-x)*tz,along=(xx-x)*tx+(zz-z)*tz;
      const right=(ex-x)*tx+(ez-z)*tz;
      return {x:(along+right)*.5,bottom:(points[0][1]-base)/scale,top:(points[2][1]-base)/scale,
        ok:(Math.abs(d+.166)<.01||Math.abs(d+.285)<.01) && along>=0 && right<=L && right>along};
    }).filter(q=>q.ok);
  }
  for(const i of [2,3,18,21,23,26,28,30,32,36,40,42,44,46,98,0])
    assert.ok(scan.facades['2408_'+i]);
  function verify(key,n,values){
    assert.ok(values.flat().filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),b.i+' invalid');
    if(key==='sashPane'){panes++;glass.push(values.slice(0,4));}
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
  assert.equal(panes,147);
  // One side gate, two inner lights per floor and one on either
  // side. The original ground-level outline is never simplified.
  const gate=panesOn(33,40);
  assert.equal(gate.length,5);
  for(const bottom of [4.67,8.93]){
    const row=p=>p.filter(o=>Math.abs(o.bottom-bottom)<.001);
    assert.deepEqual(row(gate).map(o=>Math.round(o.x*100)),[117,401]);
    for(const i of [32,40])assert.equal(row(panesOn(i,i+1)).length,1);
  }
  for(const [i,n,heights] of [
    [2,3,[3.51,7.89,12.52]], [21,4,[1.03,5.41,9.83]],
    [28,5,[.44,4.67,8.93]],[44,5,[.44,4.67,8.93]],
  ]){
    const openings=panesOn(i,i+1);
    assert.equal(openings.length,3*n);
    for(const s of heights)assert.equal(openings.filter(o=>Math.abs(o.bottom-s)<.001).length,n);
  }
}
