import {checkPostCollisions} from './post_collisions77.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {renderCentreFace58} from '../src/engine/centreFaces58.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const cases=[
  [2146,7.44,[[1,4]]],
  [2198,10.5,[[9,3]]],
  [2385,7.43,[[2,7]]],
  [2435,5.54,[[1,2],[3,1],[5,1]]],
  [2561,10.26,[[29,4],[31,7],[0,4]]],
  [2569,8.57,[[2,3],[6,2]]],
  [2572,9.03,[[1,10]]],
  [2576,11.36,[[1,9]]],
  [2807,6.46,[[10,0],[13,1]]],
  [3131,6.72,[[5,2],[2,1],[4,5]]],
  [3669,6.2,[[1,6],[3,2],[5,4]]],
  [4664,6.51,[[0,6],[2,4]]],
  [4710,12.46,[[1,9]]],
  [4731,9.74,[[21,15],[22,2]]],
  [4844,8.89,[[0,2],[8,2],[12,10]]],
  [4846,6.28,[[8,4],[3,1],[6,1]]],
  [4914,5.06,[[0,4],[1,1]]],
  [4927,6.42,[[0,3],[2,7],[4,3]]],
  [5071,7.89,[[3,4]]],
  [5560,4.33,[[0,1],[4,0],[6,3]]],
];
const area=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
let wallCount=0,openingCount=0,panes=0;
for(const [id,h,walls] of cases){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  assert.deepEqual(b.p,old.p);
  assert.equal(b.h,h);
  const base=b.yg+.14;
  const panels=new Set();
  let collision=0,high=0,glass=0;
  const collect=pts=>{
    assert.ok(pts.flat().every(Number.isFinite));
    for(const [,y] of pts)high=Math.max(high,y-base);
  };
  let holes=0,exterior=0,facade=true;
  const upperDepths=[];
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
      panels.add(JSON.stringify(p));
    },
    addTri(key,a,c,d){collect([a,c,d]);},
    addQuad(key,a,c,d,e){
      const ps=[a,c,d,e]; collect(ps);
      if(facade)assert.ok(area(a,c,d)>1e-8 && area(a,d,e)>1e-8,id);
      if(key==='winGlassModern')glass++;
      if(facade&&id===2385&&key==='winGlassModern'&&a[1]-base>4){
        const [[x,z],[u,v]]=b.p.slice(2);
        upperDepths.push(Math.round(100*((a[0]-x)*(v-z)-(a[2]-z)*(u-x))/Math.hypot(u-x,v-z)));
      }
    },
  };
  for(const [i,count] of walls){
    holes=0;exterior=0;
    assert.equal(renderCentreFace58(b,i,builder,base,dem),true,[id,i].join('_'));
    assert.equal(holes,count);
    wallCount++;openingCount+=holes;
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length];
    const top=id===3131&&i>=4?4.82:b.h;
    assert.ok(Math.abs(exterior-Math.hypot(u-x,v-z)*(top+3))<1e-5);
    for(const change of [{h:h+.8},{square:true},{zbgis:true},{p:[...b.p.slice(1),b.p[0]]}]){
      assert.equal(renderCentreFace58({...b,...change},i,builder,base,dem),false);
    }
  }
  assert.equal(panels.size,walls.length);
  assert.ok(high<=h+.001,id);
  const expected=glass;
  panes+=glass;
  if(id===5071)assert.equal(glass,12);
  if(id===2385){
    assert.equal(glass,26);
    assert.deepEqual(upperDepths,[41,41,41,41,21,21,21,21,18,18,18,18]);
    const [[x,z],[a,c]]=b.p.slice(2);
    const pts=JSON.parse([...panels][0]);
    const axes=[];
    for(let j=4;j<pts.length;j+=4){
      if(pts[j][1]-base<4)continue;
      assert.ok(Math.abs(pts[j][1]-base-4.87)<.001&&Math.abs(pts[j+1][1]-base-6.57)<.001);
      const u=pts.slice(j,j+4).reduce((sum,[X,,Z])=>sum+((X-x)*(a-x)+(Z-z)*(c-z))/4,0);
      axes.push(Math.round(100*u/Math.hypot(a-x,c-z)));
    }
    assert.deepEqual(axes,[294,786,1017]);
  }
  high=0;glass=0;facade=false;
  const outlines=[];
  buildLoD3Buildings([b],dem,mats,{
    ...builder,addPanel(key,p){collect(p);panels.delete(JSON.stringify(p));},
  },{addPolygon(outline){outlines.push(outline);if(!collision||![2198,2385].includes(id))assert.deepEqual(outline,b.p);collision++;}},atlas);
  assert.equal(panels.size,0,'Missing measured wall in production renderer '+id);
  assert.ok(high>=h-.001,id);
  if(id===2198)checkPostCollisions(b,outlines);
  assert.equal(collision,id===2198?4:id===2385?5:1);
  assert.ok(glass>=expected);
}
console.log({buildings:cases.length,wallCount,openingCount,panes});
assert.deepEqual([cases.length,wallCount,openingCount,panes],[20,41,160,489]);
