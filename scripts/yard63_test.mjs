import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareYard63} from '../src/engine/yard63.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>[2621,2753,3068].includes(b.i)));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const area=(a,b,c)=>Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
function render(b){
  let high=-Infinity,utility=-Infinity,separate=false,total=0,collisions=0;
  const levels=new Set(),holes=[],gates=[];
  const base=b.yg+.14;
  const inspect=points=>{
    assert.ok(points.flat().every(Number.isFinite));
    if(separate)utility=Math.max(utility,...points.map(p=>p[1]-base));
    else high=Math.max(high,...points.map(p=>p[1]-base));
  };
  const root=buildLoD3Buildings([b],dem,mats,{
    antennaPass(value){separate=value;},
    addTri(k,a,c,d){
      inspect([a,c,d]);
      if(!k.includes('roof'))return;
      for(const p of [a,c,d])levels.add(+(p[1]-base).toFixed(2));
      total+=area(a,c,d);
    },
    addQuad(k,a,c,d,e){inspect([a,c,d,e]);},
    addPanel(k,p,uv,idx){
      inspect(p);
      if(p.length<=4)return;
      assert.equal(p.length,b.i===2753?16:12);assert.equal(idx.length,b.i===2753?60:42);
      for(let j=4;j<p.length;j+=4){
        const [x,y,z]=p[j],[u,v,w]=p[j+2];
        holes.push([+Math.hypot(u-x,w-z).toFixed(2),+(v-base).toFixed(2)]);
        assert.ok(y<v&&v<base+b.h);
      }
    }
  },{addPolygon(p){
    if(b.i===2753){
      assert.deepEqual(p.slice(1,3),b.p.slice(1,3));
      for(const [a,d] of [[0,1],[2,3]])close(Math.hypot(p[a][0]-p[d][0],p[a][1]-p[d][1]),10.45);
    }else assert.deepEqual(p,b.p);
    collisions++;
  }},atlas);
  assert.equal(collisions,1);
  for(const mesh of root.children) if(mesh.isInstancedMesh&&/^gateSteel/.test(mesh.material.name)){
    const m=new THREE.Matrix4();
    for(let i=0;i<mesh.count;i++){
      const colour=new THREE.Color();
      mesh.getMatrixAt(i,m);
      const size=new THREE.Vector3().setFromMatrixScale(m);
      const pos=new THREE.Vector3().setFromMatrixPosition(m);
      close(pos.y-size.y*.5,dem.surfaceAt(pos.x,pos.z));
      assert.ok(mesh.instanceColor);
      mesh.getColorAt(i,colour);
      gates.push([+size.x.toFixed(2),+size.y.toFixed(2),colour.convertLinearToSRGB().toArray().map(c=>Math.round(c*255))]);
    }
  }
  assert.equal(separate,false);
  if(b.i===2621&&b.yard63)assert.ok(Math.abs(utility-5.78)<1e-5);
  else assert.equal(utility,-Infinity);
  return {high,total,levels,gates,holes};
}
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const blocks=models.filter(b=>b.yard63);
assert.deepEqual(blocks.map(b=>b.i).sort(),[2621,2753,3068]);
const snapshot=structuredClone(blocks);
prepareYard63(blocks);assert.deepEqual(blocks,snapshot);
for(const b of blocks){
  const old=before.find(g=>g.i===b.i);
  for(const k of ['p','f','i','yg','garageEntry','y0','c'])assert.deepEqual(old[k],b[k]);
  const {high,levels,total,gates,holes}=render(b);
  assert.equal(b.estimate.h,b.h);
  if(b.i===2753){
    close(high,5.16);
    close(total,40.70008);
    assert.deepEqual(levels,new Set([3.48,4.34,4.52,5.10]));
    assert.deepEqual(holes,[[.94,2.29],[.76,2.05],[1.02,2.29]]);
    assert.equal(gates.length,1);close(gates[0][0],2.46);
    assert.deepEqual(gates[0][2],[90,94,114]);
  }else if(b.i===2621){
    close(high,2.793);
    assert.deepEqual(gates,[[2.48,1.98,[69,40,41]]]);
    assert.deepEqual(holes,[]);
  }else{
    close(high,3.08);
    assert.deepEqual(gates,[]);
    assert.deepEqual(holes,[[1.14,2.06],[.48,2.14]]);
  }
  const mismatch={...b,yard63:false,p:b.p.slice(1)};
  prepareYard63([mismatch]);assert.equal(mismatch.yard63,false);
}
console.log({yards:blocks.length,gates:2,openings:5});
