import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCivicRoofs54,civicRoofIds,renderCivicRoof54} from "../src/engine/civicRoofs54.js";
import {renderCivicFace54,civicFaceKeys} from "../src/engine/civicFaces54.js";
import {renderSchoolFront} from '../src/engine/schoolFronts.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const targets=new Set([...civicRoofIds,...civicFaceKeys.map(k=>parseInt(k,10))]);
const expected={3311:4.18,3716:10.52,4271:14.32,4656:12.78,4753:9.77};
assert.deepEqual(civicRoofIds,Object.keys(expected).map(Number));
assert.equal(targets.size,15);
const close=(a,c,id)=>assert.ok(Math.abs(a-c)<.00001,id+' '+a+' vs '+c);
const layouts={3311:[8,2],4656:[3,0],3716:[4,2],4271:[30,1],4753:[12,0],1145:[6,0],
  4926:[5,0],5266:[18,0],1812:[8,0],5054:[0,0],1593:[1,1],1607:[0,0],1608:[0,0],3301:[31,2],2910:[0,0]};
let openings=0;
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const id of targets){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  prepareCivicRoofs54([b]);
  assert.deepEqual(b,before);
  let sash=0,rows=[];
  let glass=0,doors=0,high=-Infinity;
  const rings=[],panels=new Set();
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  const collector={
    addOrientedBox(){},addPanel(k,p){p.forEach(point);panels.add(JSON.stringify(p));},
    addQuad(k,a,c,d,e){
      if(k==='sashPane'){
        const y=+(a[1]-b.yg-.14).toFixed(2);
        if(!rows.includes(y))rows.push(y);
        sash++;
      }
      [a,c,d,e].forEach(point);glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass'||k==='garageWall');},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  };
  buildLoD3Buildings([b],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
  assert.ok(rings.some(p=>JSON.stringify(p)===JSON.stringify(b.p)),id);
  if(id===2910){
    for(const edge of [24,26]){
      let arch=0;
      const front={...collector,addTri(material,a,c,d){
        assert.equal(material,'plasterClean');
        close(a[1]-b.yg-.14,9.49,edge);
        assert.ok(Math.max(c[1],d[1])>a[1]);
        arch++;
      }};
      assert.ok(renderSchoolFront(b,edge,front,b.yg+.14,dem));
      assert.equal(arch,12,edge);
    }
  }
  if(id===4656){
    assert.equal(sash,12,id);
    assert.deepEqual(rows,[1.85,4.62,7.41,10.1]);
  }
  glass=doors=0;
  if(expected[id]){
    assert.ok(b.civicRoof54,id);
    close(high,expected[id],id);
  }
  if(b.civicRoof54){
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
      renderCivicRoof54({...b,h:b.h+delta},roof,b.h+delta,b.r);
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
    assert.ok(renderCivicFace54(b,i,direct,b.yg+.14,dem),key);
    assert.ok(reached,key);
  }
  assert.deepEqual([glass,doors],layouts[id],id);
  openings+=glass+doors;
}
assert.equal(civicFaceKeys.length,28);
assert.equal(openings,134);
console.log({buildings:targets.size,roofs:civicRoofIds.length,faces:civicFaceKeys.length,openings});
