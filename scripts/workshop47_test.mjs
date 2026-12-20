import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {test} from 'node:test';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {renderWorkshop47,workshopKeys47} from '../src/engine/workshopFronts47.js';
import {tompuFront47,renderTompu47} from '../src/engine/tompu47.js';
import {squareBays} from '../src/engine/squareMasonry.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
function inspect(){
  let area=0,all=[],count=0,lightWells=[0,0],mast=false,structure=-Infinity,lights=[];
  function verify(points){
    assert.ok(points.flat().every(Number.isFinite));
    if(!mast)structure=Math.max(structure,...points.map(p=>p[1]));
    all.push(...points);
  }
  return {
    antennaPass(value){mast=value;},
    addTri(k,a,b,c){
      verify([a,b,c]);
      if(k==="plasterClean"&&arguments[8]?.[0]===.132){
        const u=(a[0]-28.5)*.72+(a[2]+269.4)*.694;
        assert.ok(u>10.9&&u<41.9);
        lightWells[Number(u>25)]+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))*.5;
      }
      if(k==='roofChurchTerra')area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))*.5;
    },
    addQuad(k,a,b,c,d){
      verify([a,b,c,d]);
      if(k==='sashPane')count++;
      if(k==='winGlassModern')lights.push([a,b,c,d]);
    },
    lights,get structure(){return structure;},
    lightWells,get area(){return area;},get count(){return count;},get points(){return all;}
  };
}
test('Tompu 609/1 has five blind recesses, two light wells and a timber portal',()=>{
  const b=models.find(q=>q.i===4709);
  assert.equal(b.h,11.14);
  const bays=i=>squareBays(tompuFront47(i),tompuFront47(i).eave,14,()=>0).filter(c=>c.floor===0);
  assert.equal(bays(12).filter(q=>q.type==='niche').length,5);
  assert.equal(bays(5).filter(q=>q.entry&&q.type==='portal').length,1);
  assert.equal(bays(7).length,5);
  const plans=[0,1,3,5,7,9,10,12,14,15,26,28];
  for(const i of plans){
    assert.ok(survey.facades['4709_'+i]);
    const [x,z]=b.p[i],[u,v]=b.p[i+1],len=Math.hypot(u-x,v-z);
    const list=squareBays(tompuFront47(i),tompuFront47(i).eave,len,()=>0);
    assert.ok(list.every(o=>o.l>.1&&o.r<len-.1));
    if(i===5){
      const upper=list.filter(o=>o.floor===1);
      assert.deepEqual(upper.map(o=>Math.round((o.l+o.r)*50)),[215,520,824]);
      assert.ok(upper.every(o=>o.t>8.8&&o.r-o.l>1.44&&o.type==='arch'));
      assert.ok(Math.abs(upper[1].l+upper[1].r-10.4)<.001);
    }
  }
  const f=inspect();
  assert.ok(renderTompu47(b,f,dem));
  assert.ok(f.area>1360&&f.area<1420,f.area);
  for(const glazing of f.lightWells)assert.ok(Math.abs(glazing-57.07)<.2,glazing);
  const expected=b.p.flatMap((_,i)=>tompuFront47(i).floors).flatMap(row=>row.openings)
    .filter(o=>o.type!=='niche').length;
  assert.ok(expected>58);
  assert.equal(f.count,expected);
  const peak=Math.max(...f.points.map(p=>p[1]))-b.yg-.14;
  assert.ok(Math.abs(peak-20.35)<.001,peak);
  const ridge=f.structure-b.yg-.14;
  assert.ok(Math.abs(ridge-17.505)<.01,ridge);
  assert.equal(f.lights.length,61);
  for(const [a,c,d,e] of f.lights)assert.ok(Math.abs(a[1]-c[1]+d[1]-e[1])<.00001,'skylight crosses a crease');
  const centres=f.lights.map(pts=>pts.reduce((s,[x,y,z])=>[s[0]+x/4,s[1]+y/4,s[2]+z/4],[0,0,0]));
  assert.equal(new Set(centres.map(p=>p.join(','))).size,61);
  for(const [,y] of centres)assert.ok(y-b.yg-.14>11.45&&y-b.yg-.14<16);
  assert.equal(renderTompu47({...b,p:[...b.p.slice(1),b.p[0]]},inspect(),dem),false);
});
test('Every workshop front uses its own photograph and fits its edge',()=>{
  assert.equal(workshopKeys47.length,24);
  const rectified=JSON.parse(file(new URL('../src/data/wall-reviews.json',import.meta.url)));
  for(const key of workshopKeys47){
    if(key==='2803_8'){
      assert.equal(rectified[key].image,'1776945887.955116.jpg');
      assert.ok(file(new URL('../public/textures/wall-reviews/'+key+'.jpg',import.meta.url)).length>1000);
    }else assert.ok(survey.photoKeys.includes(key),key);
    const [id,i]=key.split('_').map(Number),b=models.find(q=>q.i===id),f=inspect();
    assert.ok(renderWorkshop47(b,i,f,b.yg+.14,dem),key);
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],len=Math.hypot(u-x,v-z);
    assert.ok(f.points.length>24,key);
    for(const [a,y,c] of f.points){
      const offset=((a-x)*(u-x)+(c-z)*(v-z))/len;
      assert.ok(offset>-.001&&offset<len+.001&&y<=b.yg+.14+b.h+.001,key);
    }
    assert.ok(!renderWorkshop47({...b,f:b.f.map(()=>1)},i,f,b.yg+.14,dem));
  }
});
