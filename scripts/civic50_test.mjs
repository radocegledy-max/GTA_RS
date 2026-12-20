import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCivicRoofs50,civicRoofIds,renderCivicRoof50} from "../src/engine/civicRoofs50.js";
import {renderCivicFace50,civicFaceKeys} from "../src/engine/civicFaces50.js";
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const targets=new Set(civicFaceKeys.map(k=>parseInt(k,10)));
const expected={
  1223:16.94,1285:7.13,1588:8.30,1607:3.96,1611:6.08,
  1613:4.92,1618:6.26,1619:5.27,1620:6.45,1625:6.77,
  1626:6.63,2080:19.47,2097:16.65,3035:3.9,3038:4.99,
  3047:6.32,3113:8.06,4473:9.72,4947:13.74,4949:14.83
};
assert.deepEqual(civicRoofIds,Object.keys(expected).map(Number));
assert.equal(targets.size,24);
assert.equal(civicFaceKeys.length,78);
const close=(a,c,id)=>assert.ok(Math.abs(a-c)<.00001,id+' '+a+' vs '+c);
const layouts={1223:[72,5],2080:[66,0],2097:[60,0],3038:[10,2],1620:[23,1],1618:[12,4],3047:[8,1]};
let openings=0;
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const id of targets){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  prepareCivicRoofs50([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity;
  const rings=[];
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  const collector={
    addPanel(k,p){p.forEach(point);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(point);glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass'||k==='garageWall');},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  };
  buildLoD3Buildings([b],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
  assert.deepEqual(rings[0],b.p,id);
  if(layouts[id])assert.deepEqual([glass,doors],layouts[id],id);
  openings+=glass+doors;
  if(expected[id])close(high,expected[id],id);
  if(b.civicRoof50){
    // Include vertical transition strips of the low school links.
    // They are steep plaster facets, not flat roofing material.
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
      if(id===3113){
        const glassEdges=new Set(),y0=b.h+delta;
        roof.addQuad=(key,...points)=>{
          for(const [x,y,z] of points.slice(0,4)){
            assert.ok(y<=expected[id]+delta+.00001&&y>=y0-.00001,[id,x,y,z]);
          }
          if(key!=='winGlassModern')return;
          const i=b.p.findIndex(([x,z],k)=>{
            const [a,c]=b.p[(k+1)%b.p.length],len=Math.hypot(a-x,c-z);
            const dx=(a-x)/len,dz=(c-z)/len;
            return points.slice(0,4).every(([X,,Z])=>{
              const u=(X-x)*dx+(Z-z)*dz,v=(Z-z)*dx-(X-x)*dz;
              return u>0&&u<len&&Math.abs(v-.045)<1e-5;
            });
          });
          assert.ok(i>=0,'3113 window inside roof triangulation');
          glassEdges.add(i);
        };
        renderCivicRoof50({...b,h:y0},roof,y0,b.r);
        assert.deepEqual([...glassEdges].sort((a,b)=>a-b),[0,1,2,4,5,6,7,11]);
      }else renderCivicRoof50({...b,h:b.h+delta},roof,b.h+delta,b.r);
      close(covered,area(b.p),id);
      close(top,expected[id]+delta,id);
    }
  }
  for(const key of civicFaceKeys.filter(k=>parseInt(k,10)===id)){
    const i=+key.split('_')[1];
    assert.ok(renderCivicFace50(b,i,collector,b.yg+.14,dem),key);
  }
}
console.log({buildings:targets.size,roofs:civicRoofIds.length,faces:civicFaceKeys.length,openings});
