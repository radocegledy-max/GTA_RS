import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderBartok} from '../src/engine/bartok.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2128);
assert.equal(renderBartok({...b,i:2129},null,dem),false);
const area=pts=>Math.abs(pts.reduce((a,[x,z],i)=>{
  const [u,v]=pts[(i+1)%pts.length];
  return a+x*v-z*u;
},0))/2;
for(const factor of [1,.92,1.15]) {
  const subject={...b,h:b.h*factor};
  const saved=JSON.stringify(subject),heights=new Set();
  let projected=0,panes=0,triangles=0,rod=false;
  const tops=new Set(),rodTops=new Set(),near=(v,w)=>Math.abs(v-w)<.001;
  const [x,z]=b.p[4],[a,c]=b.p[5],L=Math.hypot(a-x,c-z);
  const u=([X,,Z])=>((X-x)*(a-x)+(Z-z)*(c-z))/L;
  const v=([X,,Z])=>((Z-z)*(a-x)-(X-x)*(c-z))/L;
  const side=[],courses=new Set();
  function verify(key,pts,uv) {
    assert.ok([...pts,...uv].flat().every(Number.isFinite));
    const local=pts.map(([,y])=>(y-b.yg-.14)/factor);
    for(const y of local)(rod?rodTops:tops).add(+y.toFixed(2));
    const onSide=pts.every(p=>u(p)>-.001&&u(p)<L+.001&&Math.abs(v(p))<.35);
    if(key==='sashPane'){
      panes++;
      if(onSide&&Math.max(...local)<2)side.push(+(pts.map(u).reduce((a,b)=>a+b)/4).toFixed(2));
    }
    if(onSide&&near(Math.max(...pts.map(u)),L)&&near(Math.min(...pts.map(u)),0))
      for(const y of local)courses.add(+y.toFixed(2));
    if(key!=='roofTerra')return;
    const footprint=pts.map(([x,y,z])=>{
      heights.add(Number(((y-b.yg-.14)/factor).toFixed(2)));
      return [x,z];
    });
    const panel=area(footprint);
    assert.ok(panel>1e-4);
    assert.ok(area(uv)>1e-4);
    triangles+=pts.length-2;
    projected+=panel;
  }
  const builder={
    antennaPass(value){rod=value;},
    addTri(key,...v){verify(key,v.slice(0,3),v.slice(3,6));},
    addQuad(key,...v){verify(key,v.slice(0,4),v.slice(4,8));}
  };
  assert.ok(renderBartok(subject,builder,dem));
  assert.equal(JSON.stringify(subject),saved);
  assert.ok(Math.abs(area(b.p)-projected)<.01,projected+' vs '+area(b.p));
  assert.deepEqual([...heights].sort((a,c)=>a-c),[5.94,8.39,13.17,16.41]);
  assert.equal(panes,61);
  assert.deepEqual(side,[3.31,7.09,11.51,16.73]);
  for(const height of [3.06,3.83,7.74,8.62])assert.ok(courses.has(height));
  assert.equal(Math.max(...tops),17.66);
  assert.ok(tops.has(16.34));
  assert.deepEqual([...rodTops].sort((a,b)=>a-b),[16.39,18.44,18.55,18.84]);
  assert.equal(rod,false);
  if(factor===1)console.log({panes,triangles,projected,heights});
}
