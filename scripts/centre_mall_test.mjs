import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderCentreMall} from '../src/engine/centreMall.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2132);
assert.equal(b.h,15.71);
assert.equal(b.estimate.source,'airborne');
assert.equal(renderCentreMall({...b,i:2133},null,dem),false);
assert.equal(renderCentreMall({...b,p:b.p.slice(0,3)},null,dem),false);
const [ox,oz]=b.p[2],[dx,dz]=b.p[3],L=Math.hypot(dx-ox,dz-oz);
const depth=([x,z])=>((x-ox)*(dz-oz)-(z-oz)*(dx-ox))/L;
const rounded=v=>+v.toFixed(2);
for(const factor of [1,.93,1.08]){
  const subject={...b,h:16.13*factor-.42};
  const saved=JSON.stringify(subject),heights=new Set(),solids=[],ceilings=[];
  let peak=0,decks=0,panes=0,lights=0,faces=0;
  const builder={addQuad(key,...args){
    const xyz=args.slice(0,4), [a,c,d]=args.slice(4,7), normal=args[8];
    assert.ok(args.flat().every(Number.isFinite));
    assert.ok(Math.abs((c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]))>1e-7);
    assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-6);
    const y=rounded((xyz[0][1]-b.yg-.14)/factor);
    if(normal[1]===1){
      heights.add(y);
      peak=Math.max(peak,y);
      if(y===16.13)decks++;
    }
    if(key==='sashPane'){
      if(normal[1]===1)lights++;
      else panes++;
    }
    faces++;
  }};
  const grid={addPolygon:p=>solids.push(p),addCeiling:(p,y)=>ceilings.push([p,y])};
  assert.ok(renderCentreMall(subject,builder,dem,grid));
  assert.equal(JSON.stringify(subject),saved);
  assert.equal(solids.length,1);assert.equal(ceilings.length,1);
  assert.equal(rounded(Math.min(...solids[0].map(depth))),-2.51);
  assert.equal(rounded(Math.min(...ceilings[0][0].map(depth))),-3.84);
  assert.equal(rounded((ceilings[0][1]-b.yg-.14)/factor),4.49);
  assert.ok(heights.has(9.1)&&heights.has(12.89));
  assert.deepEqual({peak,decks,panes,lights},{peak:16.13,decks:2,panes:59,lights:4});
  if(factor===1){
    const originalFaces=faces;
    solids.length=ceilings.length=0;
    buildLoD3Buildings([subject],dem,{},builder,grid,null);
    assert.deepEqual(solids[0],b.p);
    assert.equal(solids.length,2);
    assert.equal(ceilings.length,1);
    assert.equal(faces,originalFaces*2);
    console.log({peak,decks:decks/2,panes:panes/2,lights:lights/2,faces:originalFaces});
  }
}
