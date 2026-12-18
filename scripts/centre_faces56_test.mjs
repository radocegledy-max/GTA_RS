import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCentreFaces56,renderCentreFace56} from '../src/engine/centreFaces56.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=structuredClone(models);
prepareCentreFaces56(models);
assert.deepEqual(models,before);
const cases=[
  [2115,3.78,[[4,9]]],
  [4502,5.26,[[1,4],[5,3]]],
  [2570,5.82,[[3,7],[4,1],[6,4]]],
  // Edge 2 now spans the recessed porch and the former edge 6.
  // The three gable polygons and their openings are checked in mill64_test.
  [2799,8.83,[[1,8],[2,7],[7,9]]],
  [2382,9.26,[[0,10],[1,13],[3,6]]],
  [2396,7.24,[[1,6]]],
  [2397,7.36,[[0,6],[6,2],[7,14]]],
  [2485,8.21,[[2,7]]],
  [4736,11.75,[[4,0]]],
  [5069,11.41,[[1,6]]],
  [5361,12.16,[[1,27],[2,3],[4,3]]],
];
const area=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
for(const [id,h,walls] of cases){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  assert.deepEqual(b.p,old.p);
  assert.equal(b.h,h);
  const base=b.yg+.14;
  let collision=0,panels=0,high=0,glass=0,pv=0;
  const collect=pts=>{
    assert.ok(pts.flat().every(Number.isFinite));
    for(const [,y] of pts)high=Math.max(high,y-base);
  };
  let holes=0,exterior=0,facade=true;
  const builder={
    addPanel(key,p,uv,ix){
      collect(p);
      let total=0,expected=area(p[0],p[1],p[2])*2;
      for(let j=4;j<p.length;j+=4){
        expected-=area(p[j],p[j+1],p[j+2])*2;
        assert.ok(p[j][1]>p[0][1] && p[j+1][1]<p[2][1] && p[j+1][1]>p[j][1],id);
        holes++;
      }
      for(let j=0;j<ix.length;j+=3)total+=area(p[ix[j]],p[ix[j+1]],p[ix[j+2]]);
      assert.ok(Math.abs(total-expected)<.00001,id);
      exterior+=area(p[0],p[1],p[2])*2;
      panels++;
    },
    addTri(key,a,c,d){collect([a,c,d]);},
    addQuad(key,a,c,d,e){
      const ps=[a,c,d,e]; collect(ps);
      if(facade)assert.ok(area(a,c,d)>1e-8 && area(a,d,e)>1e-8,id);
      if(key==='winGlassModern')glass++;
      if(id===2485 && ps.every(p=>Math.abs(p[1]-base-8.33)<.0001))pv++;
    },
  };
  for(const [i,count] of walls){
    holes=0;exterior=0;
    assert.equal(renderCentreFace56(b,i,builder,base,dem),true,[id,i].join('_'));
    assert.equal(count,holes);
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length];
    const raised=id===2570&&i===3?(7.78-2.45)*(7.62-5.82):0;
    if(id===2799){
      const [a,c]=b.p[i===2?7:(i+1)%b.p.length];
      assert.ok(Math.abs(exterior-Math.hypot(a-x,c-z)*11.02)<1e-5);
    }else assert.ok(Math.abs(exterior-Math.hypot(u-x,v-z)*(b.h+3)-raised)<1e-5);
    for(const change of [{h:h+.8},{square:true},{zbgis:true},{p:[...b.p.slice(1),b.p[0]]}]){
      assert.equal(renderCentreFace56({...b,...change},i,builder,base,dem),false);
    }
  }
  const expected=glass;
  high=0;glass=0;facade=false;
  buildLoD3Buildings([b],dem,mats,{
    ...builder,addPanel(key,p){collect(p);},
  },{addPolygon(outline){
    if(id===5069){
      const {corners,v}=b.roof53;
      assert.deepEqual(outline,[...b.p.slice(0,11),...['P','O','N'].map(k=>v[corners[k]].slice(0,2))]);
    }
    else if(collision===0 || (id!==2396 && id!==2570))assert.deepEqual(outline,b.p);
    else assert.equal(outline.length,4);
    collision++;
  }});
  console.log({id,high,panels,glass,expected,pv});
  assert.equal(collision,id===2396?11:id===2570?2:1);
  assert.ok(glass>=expected);
  if(id===2485)assert.equal(pv,277);
  if(id===4736)assert.ok(Math.abs(high-14.70)<.01);
  if(id===2382)assert.ok(Math.abs(high-9.68)<.01);
}
