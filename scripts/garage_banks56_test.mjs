import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareGarageBanks56} from '../src/engine/garageBanks56.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades'),photos=new Set(scan.photoKeys);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.garageBank56||b.openLot56);
assert.equal(blocks.length,78);
assert.deepEqual(blocks.filter(b=>b.openLot56).map(b=>b.i),[1306,1315,1327]);
const snapshot=structuredClone(blocks);
prepareGarageBanks56(blocks);
assert.deepEqual(blocks,snapshot);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const ridges=new Set(),joints=new Map(),lots=read('rs-parcels');
let gates=0,threshold=Infinity,pic=0,seams=0,fronts=0;
for(const b of blocks){
  assert.deepEqual(b.p,before.get(b.i).p);
  const base=b.yg+.14;
  let max=-Infinity,deck=0;
  const polygons=[];
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const a=area(p.map(([x,,z])=>[x,z]));
    const peak=Math.max(...p.map(v=>v[1]));
    if(/^(rs_)?roof/.test(name)&&p.length===3){
      assert.ok(a>.00001,b.i+' degenerate roof triangle');
      deck+=a;
      if(b.garageGable){
        for(const [x,y,z] of p){
          if(Math.abs(y-2.29)<1e-5)ridges.add(x.toFixed(5)+','+z.toFixed(5));
          else assert.ok(Math.abs(y-1.10)<1e-5,b.i+' eave '+y);
        }
      }
    }
    max=Math.max(max,peak);
  };
  const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
  const root=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},scan);
  let count=0;
  for(const mesh of root.children) if(mesh.isInstancedMesh&&/^gateSteel/.test(mesh.material.name)){
    count+=mesh.count;
    for(let i=0;i<mesh.count;i++){
      const m=new THREE.Matrix4();
      mesh.getMatrixAt(i,m);
      const h=new THREE.Vector3().setFromMatrixScale(m).y;
      const pos=new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(Math.abs(pos.y-h*.5-dem.surfaceAt(pos.x,pos.z))<.002,b.i+' threshold');
      threshold=Math.min(h,threshold);
    }
  }
  if(b.openLot56){
    assert.equal(b.c,'terrace');
    assert.equal(deck,0);
    assert.equal(count,0);
    assert.equal(polygons.length,b.i===1306?1:2);
    assert.ok(polygons.every(p=>area(p)<1.5));
    const parcel=lots.find(p=>p.buildings?.includes(b.i));
    assert.deepEqual(parcel.stavby,[]);
    assert.ok(Math.abs(max-base-b.h)<.001);
    continue;
  }
  assert.equal(count,1,b.i+' gate count');
  gates+=count;
  assert.equal(polygons.length,1);
  assert.deepEqual(polygons[0],b.p);
  assert.ok(Math.abs(max-base-b.surveyRidge)<1e-5,b.i+' peak '+max);
  assert.ok(Math.abs(deck-area(b.p))<1e-5,b.i+' projected area '+deck+' vs '+area(b.p));
  if(b.p.some((_,j)=>photos.has(b.i+'_'+j)))pic++;
  if(b.garageGable){
    assert.equal(b.garageGable.edge,1);
    assert.ok(Math.abs(max-2.29)<1e-5);
    fronts++;
  }else{
    for(const [j,p] of b.p.entries()){
      const y=base+b.h+b.garageSlope[j],key=p.join(',');
      if(joints.has(key)){
        assert.ok(Math.abs(joints.get(key)-y)<1e-5,b.i+' seam');
        seams++;
      }
      joints.set(key,y);
    }
  }
}
for(const b of models)if(!b.garageBank56&&b.garageSlope){
  for(const [j,p] of b.p.entries())if(joints.has(p.join(','))){
    assert.ok(Math.abs(joints.get(p.join(','))-b.yg-.14-b.h-b.garageSlope[j])<1e-5,b.i+' prior seam');
  }
}
assert.equal(fronts,20);
assert.equal(ridges.size,21);
assert.ok(seams>=90&&threshold>1.8);
console.log({garages:gates,lots:3,pic,fronts,seams,threshold});
