import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo} from '../src/engine/blockLayout.js';
import {prepareCentreRoofs49,renderCentreWall49,renderCentreRoof49} from '../src/engine/centreRoofs49.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
// The six room heads on 2203 are added and tested in reviewed_roofs_test.
const expected=new Map([[2192,17.42],[2201,20.04],[2203,20.34],
  [3124,21.31],[3144,8.17],[3147,9.76],[4518,13.29]]);
const plans=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const adjusted=models.filter(b=>b.centreRoof49);
assert.deepEqual(adjusted.map(b=>b.i).sort((a,b)=>a-b),[...expected.keys()]);
const saved=structuredClone(adjusted);
prepareCentreRoofs49(adjusted);
assert.deepEqual(saved,adjusted);

const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const model of adjusted){
  assert.deepEqual(plans.get(model.i),model.p);
  if(model.i===2192)assert.equal(blockInfo(model).floors,5);
  if(model.i===2201){
    assert.equal(blockInfo(model).floors,5);
    assert.ok(blockInfo(model).basement);
  }
  if(model.i===3124)for(const edge of [0,1])assert.equal(renderCentreWall49(model,edge),false);
  for(const delta of [0,.9]){
    const b={...model,h:model.h+delta},base=b.yg+.14;
    let projected=0,peak=-Infinity,metal=0;
    function inspect(n,k,values){
      assert.ok(values.flat().filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),b.i+' invalid geometry');
      const vertices=values.slice(0,n);
      peak=Math.max(peak,...vertices.map(p=>p[1]-base));
      if(k==='anthraciteMetal')metal++;
      if(n===3 && values[8]===true)projected+=area(vertices.map(([x,,z])=>[x,z]));
    }
    const builder={addQuad:(k,...v)=>inspect(4,k,v),addTri:(k,...v)=>inspect(3,k,v)};
    assert.ok(renderCentreRoof49(b,builder,base+b.h,b.r,null));
    assert.ok(Math.abs(projected-area(b.p))<.003,b.i+' roof area '+projected);
    assert.ok(Math.abs(peak-delta-expected.get(b.i))<.02,b.i+' peak '+peak);
    if(!delta)console.log(b.i,{projected,peak,metal});
    if(b.i===2192 || b.i===2201)assert.equal(metal,b.i===2192?18:36);
    if(b.i===3124)assert.equal(metal,24);
  }
  const {outer,cells}=model.centreRoof49;
  for(const [poly,[a,c,h]] of cells){
    for(const [x,z] of poly){
      for(const [j,[X,Z]] of outer.entries()){
        const [U,V]=outer[(j+1)%outer.length],dx=U-X,dz=V-Z;
        if(Math.abs((x-X)*dz-(z-Z)*dx)>.00001 || (x-X)*(x-U)+(z-Z)*(z-V)>.00001)continue;
        if(!renderCentreWall49(model,j))assert.ok(a*x+c*z+h>=model.h-.001,model.i+' low roof edge '+j);
      }
    }
  }
}

// Exercise the actual glass-pavilion rendering path. The earlier override
// hid the measured crown under an unrelated flat cap.
const pavilion=models.find(b=>b.i===3144);
assert.ok(pavilion.glassPavilion90);
assert.equal(pavilion.estimate.source,'airborne');
const base=pavilion.yg+.14;
let cap=-Infinity,projected=0,glazing=0;
const builder={
  addQuad(key){if(key==='shopGlass')glazing++},
  addTri(key,...values){
    const tri=values.slice(0,3);
    cap=Math.max(cap,...tri.map(p=>p[1]-base));
    if(values[8]===true)projected+=area(tri.map(([x,,z])=>[x,z]));
  }
};
const outlines=[];
buildLoD3Buildings([pavilion],new DemField(read('rimavska-sobota-dem')),
  new Proxy({},{get:(_,name)=>({name})}),builder,{addPolygon:p=>outlines.push(p)});
assert.deepEqual(outlines,[pavilion.p]);
assert.equal(glazing,4);
assert.ok(Math.abs(projected-area(pavilion.p))<.003);
assert.ok(Math.abs(cap-8.17)<.02);
