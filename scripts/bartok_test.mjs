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
  let projected=0,panes=0,triangles=0;
  function verify(key,pts,uv) {
    assert.ok([...pts,...uv].flat().every(Number.isFinite));
    if(key==='sashPane')panes++;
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
    addTri(key,...v){verify(key,v.slice(0,3),v.slice(3,6));},
    addQuad(key,...v){verify(key,v.slice(0,4),v.slice(4,8));}
  };
  assert.ok(renderBartok(subject,builder,dem));
  assert.equal(JSON.stringify(subject),saved);
  assert.ok(Math.abs(area(b.p)-projected)<.01,projected+' vs '+area(b.p));
  assert.deepEqual([...heights].sort((a,c)=>a-c),[5.94,8.39,13.17,16.41]);
  assert.equal(panes,60);
  if(factor===1)console.log({panes,triangles,projected,heights});
}
