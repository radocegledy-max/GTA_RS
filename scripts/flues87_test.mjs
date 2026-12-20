import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {flues87} from "../src/engine/flues87.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const result={};
for(const id of [1484,4831]){
  const b=models.find(q=>q.i===id),ground=b.yg+.14;
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  const fail={addQuad(){assert.fail('stale geometry');}};
  flues87(stale,fail,ground+b.h);
  flues87({...b,c:'garage'},fail,ground+b.h);
  const collect=delta=>{
    const out=[];
    flues87(b,{addQuad(k,a,c,d,e){out.push([a,c,d,e]);}},ground+b.h+delta);
    return out;
  };
  const expected=collect(0),higher=collect(.34);
  assert.equal(expected.length,id===1484?24:36);
  assert.ok(expected.flat().every((p,j)=>Math.abs(higher.flat()[j][1]-p[1]-.34)<1e-6));
  const rendered=new Set(),roof=[];
  buildLoD3Buildings([b],dem,mats,{
    addQuad(k,a,c,d,e){rendered.add(JSON.stringify([a,c,d,e]));},
    addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);},
    addPanel(){}
  },{addPolygon(){},addOrientedBox(){}},atlas);
  for(const q of expected)assert.ok(rendered.has(JSON.stringify(q)));
  const caps=[];
  for(let j=0;j<expected.length;j+=12){
    const cap=expected[j+10];caps.push(cap);
    for(const [x,y,z] of expected[j+5]){
      const ray=new Ray(new Vector3(x,ground+12,z),new Vector3(0,-1,0));
      const hits=roof.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
      assert.ok(hits.some(p=>p.y>y&&p.y<cap[0][1]),JSON.stringify({id,j,x,y,z,hits}));
    }
  }
  result[id]=caps;
}
console.log('Verified five raised roof fixtures at both original and adjusted wall heights.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
