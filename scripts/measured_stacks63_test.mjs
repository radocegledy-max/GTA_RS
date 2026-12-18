import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderMeasuredStacks63} from "../src/engine/measuredStacks63.js";

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const report=[];
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' != '+b);
const topOf=faces=>Math.max(...faces.flat().map(p=>p[1]));
for(const [id,roof,structure,tip,starts]of [
  [1156,8.37,9.25,13.65,[0,30,60]],
  [1698,7.2822,9.58,9.58,[0,12,24]],
  [2562,22.35,27.25,27.25,[]]
]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  const snapshot=structuredClone(b);
  let on=false,all=[],masonry=[],deck=[],runs=0;
  const point=([x,y,z])=>[x,y-base,z];
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const q=p.map(point);
    all.push(q);
    if(!on)masonry.push(q);
    if(/^(rs_)?roof/.test(name)){
      for(let i=1;i<q.length-1;i++)deck.push([q[0],q[i],q[i+1]]);
    }
  };
  const builder={antennaPass(state){assert.notEqual(state,on);on=state;if(on)runs++;},
    addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},addTri(k,a,b,c){collect(k,[a,b,c]);},
    addPanel(k,p){collect(k,p);}};
  const grid={addPolygon(){},addOrientedBox(){}};
  for(const stale of [{...b,c:'garage'},{...b,p:b.p.map(([x,z])=>[x+100,z])},{...b,airborneRoof:true}]){
    renderMeasuredStacks63(stale,builder,base+b.h);
    assert.equal(all.length,0);
  }
  renderMeasuredStacks63(b,builder,base+b.h);
  close(topOf(all),tip);
  close(topOf(masonry),structure);
  const own=all;
  all=[];masonry=[];deck=[];
  renderMeasuredStacks63(b,builder,base+b.h+.8);
  assert.equal(own.length,all.length);
  for(let i=0;i<own.length;i++)for(let j=0;j<4;j++)close(all[i][j][1]-own[i][j][1],.8);
  all=[];masonry=[];deck=[];runs=0;
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.equal(on,false);
  assert.equal(runs,id===1156?1:0);
  close(topOf(all),tip);
  close(topOf(masonry),structure);
  close(topOf(deck),roof);
  const rayHits=(x,z,low,high)=>{
    const ray=new THREE.Ray(new THREE.Vector3(x,tip+.1,z),new THREE.Vector3(0,-1,0));
    const cuts=deck.map(q=>ray.intersectTriangle(
      ...q.map(v=>new THREE.Vector3(...v)),false,new THREE.Vector3())).filter(Boolean);
    assert.ok(cuts.some(c=>c.y>=low&&c.y<high),id+' roof contact '+[x,z,low,high,...cuts.map(c=>c.y)]);
  };
  for(const start of starts){
    const bottom=own[start+5];
    const x=bottom.reduce((s,p)=>s+p[0],0)/4,z=bottom.reduce((s,p)=>s+p[2],0)/4;
    rayHits(x,z,bottom[0][1],topOf([own[start+4]]));
  }
  if(id===2562){
    assert.equal(own.length,53);
    for(let i=0;i<48;i+=3){
      const [[x,h,z]] = own[i];
      close(Math.hypot(x+116.59,z-284.43),.33);
      rayHits(x,z,h,h+.1);
    }
    const a=-176.876*Math.PI/180,tx=Math.cos(a),tz=Math.sin(a);
    const u=Math.min(...b.p.map(([x,z])=>x*tx+z*tz)),v=Math.min(...b.p.map(([x,z])=>z*tx-x*tz));
    const cap=deck.filter(t=>t.every(q=>Math.abs(q[1]-roof)<.0001));
    assert.equal(cap.length,2);
    const pts=cap.flat().map(([x,,z])=>[x*tx+z*tz-u,z*tx-x*tz-v]);
    const U=pts.map(q=>q[0]),V=pts.map(q=>q[1]);
    close(Math.min(...U),17.99);close(Math.max(...U),48.32);
    close(Math.min(...V),5.64);close(Math.max(...V),21.53);
  }
  assert.deepEqual(b.p,snapshot.p);
  assert.equal(b.h,snapshot.h);
  assert.equal(b.surveyRidge,snapshot.surveyRidge);
  report.push({id,p:b.p,base,roof,structure,tip,faces:own});
  console.log(id,roof,structure,tip);
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
