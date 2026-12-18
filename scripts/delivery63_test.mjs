import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {lockerCollider63,renderDelivery63} from '../src/engine/delivery63.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>[1612,4206,1225].includes(b.i)));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
for(const [id,i,n]of [[1225,0,0],[4206,6,7],[1612,5,2]]){
  const b=models.find(g=>g.i===id),base=b.yg+.14;
  const snapshot=structuredClone(b);
  assert.deepEqual(b.p,before.find(g=>g.i===id).p);
  const f=localFacade47(b,i,null,base);
  const observed=new Set();
  let openings=0,blue=0,lights=0,direct=true;
  const capture=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const key=JSON.stringify([k,p]);
    if(direct)observed.add(key);else observed.delete(key);
  };
  const builder={antennaPass(){},
    addTri(k,a,c,d){capture(k,[a,c,d]);},
    addPanel(k,p,uv,idx){
      capture(k,p);
      if(!direct)return;
      openings+=(p.length-4)/4;
      const area=(a,c,d)=>new THREE.Triangle(...[a,c,d].map(v=>new THREE.Vector3(...v))).getArea();
      let expected=0,actual=0;
      for(let j=0;j<p.length;j+=4){
        const [A,B,C,D]=p.slice(j,j+4);
        expected+=(j===0?1:-1)*(area(A,B,C)+area(A,C,D));
      }
      for(let j=0;j<idx.length;j+=3)actual+=area(...idx.slice(j,j+3).map(k=>p[k]));
      assert.ok(Math.abs(expected-actual)<1e-5);
    },
    addQuad(k,a,c,d,e,...rest){
      capture(k,[a,c,d,e]);
      if(!direct)return;
      if(k==='winGlassModern')lights++;
      if(k==='plasterClean'&&rest[5]?.[2]>.4&&rest[5][0]<.025)blue++;
    }
  };
  assert.ok(renderDelivery63(b,i,builder,base,dem));
  assert.equal(openings,n);
  if(id===4206){assert.equal(blue,2);assert.equal(lights,24);}
  const blocked={...b,f:b.f.map(()=>1)};
  assert.equal(renderDelivery63(blocked,i,builder,base,dem),false);
  assert.equal(lockerCollider63(blocked,{}),false);
  assert.equal(renderDelivery63({...b,p:[]},i,builder,base,dem),false);
  assert.ok(observed.size>30);
  direct=false;
  const grid=new SpatialCollisionGrid();
  buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  assert.equal(observed.size,0);
  assert.deepEqual(b,snapshot);
  if(id===1225){
    for(const u of [.55,1.86,3.43]){
      assert.ok(grid.contains(...f.at(u,.82)));
      assert.ok(!grid.contains(...f.at(u,.90)));
      assert.ok(grid.contains(...f.at(u,-.04)));
    }
    assert.ok(!grid.contains(...f.at(.3,.4)));
    const [x,z]=f.at(2,1.31);
    assert.ok(grid.resolve({x,z},.9).hit);
  }
  if(id===4206)assert.ok(grid.contains(...f.at(6.55,-.31)));
}
console.log('Z-Box footprint, blue double gate, 24 panes and workshop gable verified.');
