import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {historicElevation} from '../src/engine/historicFronts.js';
import {squareBays} from '../src/engine/squareMasonry.js';
import {elevations} from '../src/engine/squareElevations.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {retailFront} from '../src/engine/retailSurvey.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
let walls=0,bays=0,photos=0,povstania=0,buildings=0;
for(const b of models){
  let expected=0;
  for(const [j,[x,z]] of b.p.entries()){
    const plan=historicElevation(b,j);
    if(!plan)continue;
    const k=b.i+'_'+j;
    assert.ok(!retailFront(b,j) && !elevations[k] && !(b.f[j]&1),k);
    assert.ok(plan.notes);
    if(k==='2388_1')assert.deepEqual(plan.floors[1].openings.map(q=>q.x),[2.2,5.57,8.44]);
    if(k==='2395_0')assert.deepEqual(plan.floors.map(f=>f.openings.length),[5,7]);
    if(k==='4733_11'){
      assert.equal(plan.floors[0].openings.length,8);
      assert.deepEqual(plan.floors[1].openings.map(q=>q.x),[24.59,29.76]);
    }
    if(scan.facades[k])photos++;
    else povstania++;
    const [ex,ez]=b.p[(j+1)%b.p.length],len=Math.hypot(ex-x,ez-z);
    const ground=u=>dem.surfaceAt(x+(ex-x)*u/len,z+(ez-z)*u/len)-b.yg-.14;
    const cells=squareBays(plan,b.h,len,ground);
    const total=plan.floors.flatMap(q=>q.openings).length;
    assert.equal(cells.length,total,k);
    assert.ok(cells.every(q=>q.r<len && q.l>0 && q.t>q.b && q.t<b.h),k);
    expected+=cells.length;
    walls++;
  }
  if(!expected)continue;
  const polygons=[];
  let panes=0;
  const check=(...args)=>assert.ok(args.flat().every(Number.isFinite),b.i);
  const builder={addTri(k,a,c,d){check(a,c,d);},addQuad(k,a,c,d,e){
    check(a,c,d,e);
    if(k==='sashPane')panes++;
  }};
  const grid={addPolygon(r){polygons.push(r);},addOrientedBox(){}};
  buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,null);
  assert.deepEqual(polygons,[b.p]);
  assert.ok(panes>=expected,b.i+' '+panes+' of '+expected);
  bays+=expected;
  buildings++;
}
assert.deepEqual({walls,bays,photos,povstania,buildings},{walls:60,bays:447,photos:47,povstania:13,buildings:25});
console.log({walls,bays,photos,povstania,buildings});
