import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Ray,Vector3} from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {centralStacks101} from '../src/engine/centralStacks101.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{}),reports=[];
for(const [id,ridge,peak,tip,sections] of [[2147,8.46,9.74,13.42,[[0,1],[2,5]]],[2770,7.2829,7.93,11.61,[[0,2],[3,4]]]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  assert.equal(b.surveyRidge,ridge);
  const stale={...b,p:b.p.map(([x,z])=>[x,z+1])};
  for(const candidate of [stale,{...b,c:'garage'},{...b,roof46:null}]){
    centralStacks101(candidate,{addQuad(){assert.fail('stale survey');}},base+b.h);
  }
  const caps=[],boxes=[],tops=[],roofs=[],quads=[],masts=[],rings=[];
  const point=([x,y,z])=>[x,y-base,z];
  centralStacks101(b,{addQuad(k,a,c,d,e,u,v,w,t,n){
    const face=[a,c,d,e].map(point);
    if(n[1]>.99)caps.push(face);
    if(n[1]<-.99)boxes.push(face);
  }},base+b.h);
  assert.equal(caps.length,id===2147?6:5);
  assert.equal(caps.length,boxes.length);
  let on=false;
  buildLoD3Buildings([b],dem,new Proxy({},{get:(_,name)=>({name})}),{
    antennaPass(active){on=active;},
    addQuad(k,a,c,d,e){
      const ps=[a,c,d,e].map(point);
      if(on)masts.push(...ps);
      else{
        tops.push(...ps);
        quads.push(ps);
      }
    },
    addTri(k,a,c,d){
      const ps=[a,c,d].map(point);
      tops.push(...ps);
      if(k.endsWith(b.r))roofs.push(ps);
    },
    addPanel(k,p){tops.push(...p.map(point));}
  },{addPolygon(p){rings.push(p);}},scan);
  assert.deepEqual(rings,[b.p]);
  const top=points=>Math.max(...points.map(p=>p[1]));
  assert.ok(Math.abs(top(tops)-peak)<.001);
  assert.ok(Math.abs(top(masts)-tip)<.001);
  assert.ok(Math.abs(top(roofs.flat())-ridge)<.001);
  for(const face of caps)assert.equal(quads.filter(q=>q.every((p,i)=>p.every((v,k)=>Math.abs(v-face[i][k])<.00001))).length,1);
  for(const [j,l] of sections){
    for(const [x,h,z] of boxes[j]){
      const ray=new Ray(new Vector3(x,tip,z),new Vector3(0,-1,0));
      const hits=roofs.map(q=>ray.intersectTriangle(
        ...q.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
      assert.ok(hits.some(p=>p.y>h&&p.y<top(caps[l])),id+' roof contact '+[x,h,z]);
    }
    for(let k=j+1;k<=l;k++)assert.ok(Math.abs(top(boxes[k])-top(caps[k-1]))<1e-5);
  }
  reports.push({id,p:b.p,baseY:base,roofs,caps,boxes,sections});
}
console.log('Mlynská 9 and Dukelských hrdinov 3: four measured roof projections. Original roof, aerial and collision bounds verified separately.');
if(process.argv.includes('--report'))console.log(JSON.stringify(reports));
