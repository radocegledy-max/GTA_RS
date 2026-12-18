import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {fullHeightNova63,renderNova63} from '../src/engine/nova63.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>[2604,3860].includes(b.i)));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
import {localFacade47} from '../src/engine/retail47.js';
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
for(const [id,i,n]of [[2604,1,16],[3860,0,0]]){
  const b=models.find(g=>g.i===id),base=b.yg+.14;
  const snapshot=structuredClone(b);
  assert.deepEqual(b.p,before.find(g=>g.i===id).p);
  const f=localFacade47(b,i,null,base);
  const observed=new Set();
  const depth=([x,,z])=>(x-f.x)*f.n[0]+(z-f.z)*f.n[2];
  let openings=0,lights=0,direct=true,collisions=0;
  let high=-Infinity,edge=-Infinity;
  const capture=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    const key=JSON.stringify([k,p]);
    if(direct)observed.add(key);else observed.delete(key);
  };
  const builder={antennaPass(){},
    addTri(k,a,c,d){
      capture(k,[a,c,d]);
      if(direct||id!==2604)return;
      if(k.includes('roofTerra'))for(const p of [a,c,d])
        if(Math.abs(depth(p))<.00001)edge=Math.max(edge,p[1]-base);
      if(k==='plasterClean'&&[a,c,d].every(q=>Math.abs(depth(q))<.00001))
        assert.ok(false,'vertical infill would close the front windows');
    },
    addPanel(k,p,uv,idx){
      capture(k,p);
      if(!direct)return;
      openings+=(p.length-4)/4;
      const area=(a,c,d)=>new THREE.Triangle(...[a,c,d].map(v=>new THREE.Vector3(...v))).getArea();
      let expected=0,actual=0;
      for(let j=0;j<p.length;j+=4){
        const [A,B,C,D]=p.slice(j,j+4);
        expected+=(j===0?1:-1)*(area(A,B,C)+area(A,C,D));
        if(j>=4&&j<=52){
          assert.ok(Math.abs(B[1]-A[1]-1.70)<1e-5);
          assert.ok(A[1]<base+b.h&&B[1]>base+b.h);
        }
      }
      for(let j=0;j<idx.length;j+=3)actual+=area(...idx.slice(j,j+3).map(k=>p[k]));
      assert.ok(Math.abs(expected-actual)<1e-5);
    },
    addQuad(k,a,c,d,e){
      capture(k,[a,c,d,e]);
      if(direct&&k==='winGlassModern'){
        lights++;assert.ok(depth(a)<-.14);
      }
    }
  };
  assert.ok(renderNova63(b,i,builder,base));
  assert.equal(openings,n);
  assert.equal(lights,id===2604?9:0);
  assert.ok(observed.size>20);
  assert.equal(Boolean(fullHeightNova63(b)),id===2604);
  const blocked={...b,f:b.f.map(()=>1)};
  assert.equal(renderNova63(blocked,i,builder,base),false);
  assert.equal(fullHeightNova63(blocked),undefined);
  assert.equal(renderNova63({...b,p:[]},i,builder,base),false);
  direct=false;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){
    if(collisions===0)assert.deepEqual(p,b.p);
    else{
      assert.equal(id,2604);
      assert.equal(p.length,4);
      // A detached, narrow collision strip reaches the adjoining wing.
      const linked=localFacade47(models.find(q=>q.i===3157),1,null,0).at(0,2.01);
      const end=[(p[1][0]+p[2][0])/2,(p[1][1]+p[2][1])/2];
      assert.ok(Math.hypot(end[0]-linked[0],end[1]-linked[1])<.01);
      const depths=p.map(([x,z])=>depth([x,0,z]));
      assert.ok(depths.every(v=>v>3.15&&v<3.44));
      assert.ok(Math.abs((depths[3]-depths[0])-.14)<1e-6);
    }
    collisions++;
  }},atlas);
  assert.equal(collisions,id===2604?2:1);
  assert.equal(observed.size,0);
  assert.deepEqual(b,snapshot);
  if(id===2604)assert.ok(Math.abs(edge-7.12)<.00001);
  assert.ok(Math.abs(high-(id===2604?9.1:15.46))<.00001);
}
console.log('Nová 886/2 and 3860: 16 clearances, 9 glass panes, continuous roof edges.');
