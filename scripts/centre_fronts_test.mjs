import {portalCollision} from './portal_collision80.mjs';
import {checkPostCollisions} from './post_collisions77.mjs';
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
      assert.ok(Math.abs(q.b-ground((q.l+q.r)/2)-(k==='2020_0'?.48:0))<.035,k);
    if(k==='3112_0'||k==='3112_2'){
      assert.ok(scan.photoKeys.includes(k));
      assert.equal(cells.length,1);
      const {l,r}=cells[0];
      assert.ok(Math.abs((l+r)/2-(j===0?2.77:3.47))<.001);
    }
    if(k==='3117_1')assert.deepEqual(cells.filter(q=>q.floor).map(q=>Math.round((q.l+q.r)*50)),
      [1002,1222,1407,1755,1936,2258]);
    if(k==='2128_5'){
      assert.deepEqual(plan.floors.map(f=>f.openings.length),[8,9,9]);
      assert.deepEqual(plan.floors[0].openings.filter(o=>o.type==='door').map(o=>o.x),[5.97,14.18]);
    }
    if(k==='2128_4')assert.deepEqual(plan.floors[0].openings.map(o=>o.x),[3.31,7.09,11.51,16.73]);
    if(k==='4572_3'){
      assert.equal(b.h,10.40);
      assert.equal(cells.filter(q=>q.floor).length,4);
      assert.equal(cells.filter(q=>q.entry).length,2);
      assert.equal(cells.filter(q=>q.type==='portal').length,1);
    }
    if(k==='5348_3'){
      assert.equal(cells.filter(q=>q.floor).length,2);
      assert.ok(cells.filter(q=>!q.floor).every(q=>q.t<3.41));
      assert.ok(cells.filter(q=>q.floor).every(q=>q.b>5.5 && q.t<7.16));
    }
    if(k==='2385_3'){
      const q=cells.at(-1);
      assert.equal(cells.length,12);
      assert.ok(Math.abs((q.l+q.r)/2-28.21)<.001 && q.b===5.31 && q.t===6.57);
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
  assert.deepEqual(polygons[0],b.p);
  if(b.i===2396){
    // Malohontská 1931/16A. The 3 stair footprints and 7 canopy
    // supports on face 6 project in front of the cadastral outline.
    const [x,z]=b.p[6],[u,v]=b.p[7],length=Math.hypot(u-x,v-z);
    const tx=(u-x)/length,tz=(v-z)/length;
    const rect=(l,r,s,t)=>[[l,s],[r,s],[r,t],[l,t]];
    const post=(d,n)=>rect(d-.065,d+.065,n-.065,n+.065);
    const expected=[
      post(4.04,.72),post(6.23,.72),rect(4.12,6.17,0,.87),
      post(9.93,.76),post(12.19,.76),rect(9.99,12.15,0,.87),
      post(20.11,1.32),post(23.28,1.32),post(26.43,1.32),rect(20.15,26.43,0,.87),
    ];
    assert.equal(polygons.length,1+expected.length);
    for(const [j,ring] of polygons.slice(1).entries()){
      assert.equal(ring.length,4);
      for(const [i,[X,Z]] of ring.entries()){
        const [d,n]=expected[j][i];
        assert.ok(Math.hypot(X-x-tx*d+tz*n,Z-z-tz*d-tx*n)<.001,'2396_6 collision '+j);
      }
    }
  }else if(b.i===2020){assert.equal(polygons.length,2);portalCollision(b,polygons[1]);}
  else if(b.i===2198)checkPostCollisions(b,polygons);
  else if(b.i===2385){
    assert.equal(polygons.length,5);
    for(const post of polygons.slice(1))assert.equal(post.length,4);
  }
  else if(b.i===3102){
    assert.equal(polygons.length,2);
    const [x,z]=b.p[1],[u,v]=b.p[2],L=Math.hypot(u-x,v-z);
    const at=(s,d)=>[x+(u-x)*s/L-(v-z)*d/L,z+(v-z)*s/L+(u-x)*d/L];
    const corners=[at(9.25,0),at(13.54,0),at(13.54,.741),at(9.25,.741)];
    assert.equal(polygons[1].length,4);
    for(const [j,[X,Z]] of polygons[1].entries())
      assert.ok(Math.hypot(X-corners[j][0],Z-corners[j][1])<.001,'3102 cabinet collider');
  }
  else assert.equal(polygons.length,1,String(b.i));
  assert.ok(panes>=expected,b.i+' '+panes+' of '+expected);
  assert.equal(shape,JSON.stringify([b.p,b.h,b.yg,b.rise,b.rf]));
  bays+=expected; buildings++;
}
console.log({walls,bays,photos,atlas,buildings,details});
assert.deepEqual({walls,bays,photos,atlas,buildings},{walls:36,bays:270,photos:17,atlas:34,buildings:18});
assert.ok(details>100);
