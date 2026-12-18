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
import {centreElevation,renderCentreTrim} from '../src/engine/centreFronts.js';
import {measuredFrontKeys} from '../src/engine/measuredFronts.js';
import {tomasikovaFacade} from '../src/engine/tomasikova.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
let walls=0,bays=0,photos=0,atlas=0,buildings=0,details=0;
const sampled = new Set(['2185_4','2198_1']);
for(const b of models) {
  const shape=JSON.stringify([b.p,b.h,b.yg,b.rise,b.rf]);
  let expected=0,used=false;
  for(const [j,[x,z]] of b.p.entries()) {
    const plan=centreElevation(b,j);
    if(!plan)continue;
    const k=b.i+'_'+j;
    assert.ok(!(b.f[j]&1) && !b.squareRoof?.customWalls?.includes(j),k);
    assert.ok(!retailFront(b,j) && !historicElevation(b,j) && !elevations[k] &&
      !measuredFrontKeys.includes(k) && !tomasikovaFacade(b,j),k);
    assert.ok(scan.facades[k] || sampled.has(k),k);
    if(scan.photoKeys.includes(k))photos++;
    if(scan.facades[k])atlas++;
    const [ex,ez]=b.p[(j+1)%b.p.length],len=Math.hypot(ex-x,ez-z);
    assert.ok(Math.hypot((x+ex)/2+350,(z+ez)/2+60)<=250,k);
    const ground=u=>dem.surfaceAt(x+(ex-x)*u/len,z+(ez-z)*u/len)-b.yg-.14;
    const cells=squareBays(plan,b.h,len,ground);
    assert.equal(cells.length,plan.floors.flatMap(q=>q.openings).length,k);
    assert.ok(cells.every(q=>q.r<len && q.l>0 && q.t>q.b && q.t<b.h),k);
    for(const q of cells.filter(v=>v.entry && !v.floor))
      assert.ok(Math.abs(q.b-ground((q.l+q.r)/2))<.035,k);
    if(k==='3117_1')assert.deepEqual(cells.filter(q=>q.floor).map(q=>Math.round((q.l+q.r)*50)),
      [1002,1222,1407,1755,1936,2258]);
    if(k==='2128_5')assert.deepEqual(plan.floors.map(f=>f.openings.length),[8,9,9]);
    if(k==='5348_3'){
      assert.equal(cells.filter(q=>q.floor).length,2);
      assert.ok(cells.filter(q=>!q.floor).every(q=>q.t<3.41));
      assert.ok(cells.filter(q=>q.floor).every(q=>q.b>5.5 && q.t<7.16));
    }
    if(k==='2094_4')assert.equal(cells.length,0);
    const checkDetail=(_,a,c,d,...args)=>{
      assert.ok([a,c,d,...args].flat().every(Number.isFinite),k);
      for(const [xx,yy,zz] of [a,c,d]) {
        const u=((xx-x)*(ex-x)+(zz-z)*(ez-z))/len;
        assert.ok(u>-.001 && u<len+.001 && yy<=b.yg+.14+b.h+.001,k);
      }
      details++;
    };
    renderCentreTrim(b,j,{addTri:checkDetail,addQuad:checkDetail},b.yg+.14);
    expected+=cells.length;
    used=true; walls++;
  }
  if(!used)continue;
  const polygons=[];
  let panes=0;
  const check=(...args)=>assert.ok(args.flat().every(Number.isFinite),String(b.i));
  const builder={addTri(k,a,c,d){check(a,c,d);},addQuad(k,a,c,d,e){
    check(a,c,d,e);
    if(k==='sashPane')panes++;
  }};
  const grid={addPolygon(r){polygons.push(r);},addOrientedBox(){}};
  buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,null);
  assert.deepEqual(polygons,[b.p]);
  assert.ok(panes>=expected,b.i+' '+panes+' of '+expected);
  assert.equal(shape,JSON.stringify([b.p,b.h,b.yg,b.rise,b.rf]));
  bays+=expected; buildings++;
}
console.log({walls,bays,photos,atlas,buildings,details});
assert.deepEqual({walls,bays,photos,atlas,buildings},{walls:36,bays:264,photos:17,atlas:34,buildings:18});
assert.ok(details>100);
