import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addSobotka} from '../src/engine/sobotka.js';
import {prepareWestGarages54} from '../src/engine/westGarages54.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addSobotka(models,read('rimavska-sobota-osm').buildings,dem);
const before=new Map(models.filter(b=>b.west&&b.c==='garage').map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const revised=models.filter(b=>b.westGarage54);
assert.equal(revised.length,81);
assert.equal(revised.filter(b=>b.westGarage54==='row').length,5);
const snapshot=structuredClone(revised);
prepareWestGarages54(revised);
assert.deepEqual(revised,snapshot);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const area=(a,b,c)=>Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
// Side and back paint follows each measured wall through to the sloping
// eave. Gates and neighbouring walls retain their own materials.
const measured={
  6098:{0:['7586a9','7e8aab']},
  6515:{0:['e0e4ed','e9e8ec'],1:['8b91b1','9095b6']}
};
function render(b){
  const tone=b.westGarage54&&measured[b.i];
  const colours={};
  function colour(k,vs,col){
    if(!tone||k!=='plasterClean'||!col)return;
    for(const i of Object.keys(tone)){
      const [x,z]=b.p[i],[u,v]=b.p[(Number(i)+1)%b.p.length];
      if(vs.every(([a,,c])=>Math.abs((u-x)*(c-z)-(v-z)*(a-x))<1e-5)){
        (colours[i]??=[]).push(new THREE.Color(...col).getHexString());
      }
    }
  }
  let high=-Infinity,total=0,collisions=0;
  const collect=(...vertices)=>{
    assert(vertices.flat().every(Number.isFinite));
    high=Math.max(high,...vertices.map(p=>p[1]));
  };
  const builder={
    antennaPass(){},
    addTri(k,a,c,d){collect(a,c,d);if(k.includes('roof'))total+=area(a,c,d);},
    addQuad(k,a,c,d,e,s,t,u,v,n,col){collect(a,c,d,e);colour(k,[a,c,d,e],col);},
    addPanel(k,vs,s,t,n,col){collect(...vs);colour(k,vs,col);}
  };
  const root=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,{addPolygon(){collisions++;}},null);
  const gates=[];
  for(const mesh of root.children) if(mesh.isInstancedMesh && /^gateSteel/.test(mesh.material.name)){
    const m=new THREE.Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      const size=new THREE.Vector3().setFromMatrixScale(m);
      const pos=new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(Math.abs(pos.y-size.y*.5-dem.surfaceAt(pos.x,pos.z))<.002,b.i+' gate at wrong elevation');
      gates.push(size.y);
    }
  }
  if(tone)assert.deepEqual(colours,tone);
  assert.equal(collisions,1,b.i+' collision polygon');
  return {high,total,gates};
}

const vertices=new Map(),heights=[];
let seams=0;
for(const b of revised){
  const o=before.get(b.i);
  for(const k of ['p','f','garageEntry','y0','yg','gateCounts'])assert.deepEqual(b[k],o[k]);
  const {high,total,gates}=render(b);
  assert.equal(gates.length,render(o).gates.length,b.i+' gate count');
  heights.push(...gates);
  assert.ok(Math.abs(high-(b.yg+.14+b.surveyRidge))<1e-5,'crest '+b.i);
  const polygon=Math.abs(b.p.reduce((s,[x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length];return s+(x*v-u*z)*.5;
  },0));
  assert.ok(Math.abs(polygon-total)<1e-5,'area '+b.i);
  const i=b.garageEntry,q=b.garageSlope;
  const gain=(q[(i+2)%4]+q[(i+3)%4]-q[i]-q[(i+1)%4])/2;
  assert.ok(gain>.44&&gain<.58,b.i+' rise '+gain);
  for(const [j,key] of b.p.map(p=>p.join(',')).entries()){
    const top=b.yg+.14+b.h+q[j];
    if(vertices.has(key)){
      seams++;
      assert.ok(Math.abs(vertices.get(key)-top)<1e-8,b.i+' break at '+key);
    }
    vertices.set(key,top);
  }
}
assert.equal(heights.length,90);
assert.ok(Math.min(...heights)>2.2);
assert.ok(seams>=139);
console.log({garages:revised.length,gates:heights.length,lowestGate:Math.min(...heights),seams});
