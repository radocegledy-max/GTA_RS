import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCivicRoofs53,civicRoofIds,renderCivicRoof53} from "../src/engine/civicRoofs53.js";
import {renderCivicFace53,civicFaceKeys} from "../src/engine/civicFaces53.js";
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const surveyed=JSON.parse(file(new URL('../src/data/house-openings.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const targets=new Set([...civicRoofIds,...civicFaceKeys.map(k=>parseInt(k,10))]);
const expected={2:10.27,6:11.37,2907:8.84,3869:9.65,3876:9.42,5056:12.7,5579:9.18};
assert.deepEqual(civicRoofIds,Object.keys(expected).map(Number));
assert.equal(targets.size,13);
const close=(a,c,id)=>assert.ok(Math.abs(a-c)<.00001,id+' '+a+' vs '+c);
const layouts={2:[2,0],6:[2,1],908:[6,0],1725:[12,0],2907:[7,0],3155:[0,0],
  3850:[5,0],3869:[10,0],3876:[11,0],4844:[8,1],5049:[7,0],5056:[3,1],5579:[22,2]};
let openings=0;
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const id of targets){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  prepareCivicRoofs53([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity;
  const rings=[],panels=new Set();
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  const collector={
    addOrientedBox(){},addPanel(k,p){p.forEach(point);panels.add(JSON.stringify(p));},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(point);glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass'||k==='garageWall');},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  };
  buildLoD3Buildings([b],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
  assert.ok(rings.some(p=>JSON.stringify(p)===JSON.stringify(b.p)),id);
  if(id===6||id===2){
    assert.equal(rings.length,id===6?2:5,id);
    for(const ring of rings)assert.ok(area(ring)>.01,id);
  }
  glass=doors=0;
  if(expected[id]){
    assert.ok(b.civicRoof53,id);
    close(high,expected[id],id);
  }
  if(b.civicRoof53){
    // Editing the eave must not open seams or double the roof area.
    for(const delta of [0,.45]){
      let covered=0,top=-Infinity;
      const roof={
        addTri(key,a,c,d,u,v,w){
          const q=[a,c,d];
          assert.ok([...q,u,v,w].flat().every(Number.isFinite),id);
          top=Math.max(top,...q.map(p=>p[1]));
          covered+=area(q.map(([x,,z])=>[x,z]));
        },
        addQuad(){}
      };
      renderCivicRoof53({...b,h:b.h+delta},roof,b.h+delta,b.r);
      close(covered,area(b.p),id);
      close(top,expected[id]+delta,id);
    }
  }
  for(const key of civicFaceKeys.filter(k=>parseInt(k,10)===id)){
    const i=+key.split('_')[1];
    let reached=false;
    const direct={...collector,addPanel(k,p,uv,index){
      // Check the direct plan was actually emitted via the shared renderer.
      assert.ok(panels.has(JSON.stringify(p)),key);
      reached=true;
      // The metric register and the actual rendered office bays must
      // retain the same sill/head levels and the same horizontal spans.
      if(surveyed[key]){
        const [h,cells]=surveyed[key], [x,z]=b.p[i];
        close(h,b.h,key);
        const point=([X,Y,Z])=>[Math.hypot(X-x,Z-z),Y-b.yg-.14].map(q=>+q.toFixed(2));
        const actual=[];
        for(let j=4;j<p.length;j+=4)actual.push([...point(p[j]),...point(p[j+2])]);
        assert.deepEqual(actual.sort(),[...cells].sort(),key);
      }
      const tri=([x,h,z],[a,t,c],[u,y,v])=>Math.hypot(
        (a-x)*(y-h)-(u-x)*(t-h),(c-z)*(y-h)-(v-z)*(t-h))/2;
      let solid=0,actual=0;
      for(let j=0;j<p.length;j+=4){
        const q=tri(p[j],p[j+1],p[j+2])+tri(p[j+2],p[j+3],p[j]);
        assert.ok(q>0,key);
        solid+=j?-q:q;
      }
      for(let j=0;j<index.length;j+=3)actual+=tri(p[index[j]],p[index[j+1]],p[index[j+2]]);
      close(actual,solid,key);
    }};
    assert.ok(renderCivicFace53(b,i,direct,b.yg+.14,dem),key);
    assert.ok(reached,key);
  }
  assert.deepEqual([glass,doors],layouts[id],id);
  openings+=glass+doors;
}
assert.equal(civicFaceKeys.length,30);
assert.equal(openings,100);
console.log({buildings:targets.size,roofs:civicRoofIds.length,faces:civicFaceKeys.length,openings});
