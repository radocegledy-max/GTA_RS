import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareWestSections57} from '../src/engine/westSections57.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades');
const original=models.filter(b=>[1811].includes(b.i)).map(b=>structuredClone(b.p));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=models.filter(b=>b.smala57);
assert.deepEqual(blocks.map(b=>b.i),[1811]);
assert.deepEqual(blocks.map(b=>b.p),original);
const snapshot=structuredClone(blocks);
prepareWestSections57(blocks);
assert.deepEqual(blocks,snapshot);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+(x*v-z*u)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of blocks){
  const rejected={...structuredClone(b),smala57:false,sectionEave:null,roof46:null,
    h:3.8,rf:{m:'hip'},sectionWindows:{}};
  rejected.p[1][0]+=.1;
  prepareWestSections57([rejected]);
  assert.ok(!rejected.smala57);
  const base=b.yg+.14;
  let max=0,deck=0,collisions=0,upper=0,lower=0,patches=0;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const a=area(p.map(([x,,z])=>[x,z]));
    const peak=Math.max(...p.map(v=>v[1]-base));
    if(/^(rs_)?roof/.test(name) && p.length===3){
      assert.ok(a>.00001,b.i+' degenerate roof triangle');
      deck+=a;
    }
    if(name==='plasterClean' && p.length===4){
      const xy=p.map(([x,y,z])=>[(x+1064.9)*.90138511+(z-577.5)*.43301834,y-base,
        (z-577.5)*.90138511-(x+1064.9)*.43301834]);
      if(xy.every(([,,d])=>Math.abs(d-.012)<1e-5)){
        patches++;
        const xs=xy.map(q=>q[0]),ys=xy.map(q=>q[1]);
        for(const [l,s,r,t] of b.sectionWindows[2][1])
          assert.ok(Math.max(Math.min(...xs)-r,l-Math.max(...xs),Math.min(...ys)-t,s-Math.max(...ys))>-.00001);
      }
    }
    max=Math.max(max,peak);
  };
  const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
  const scene=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},scan);
  const glass=scene.children.find(c=>c.material?.name==='winGlassModern');
  const matrix=new THREE.Matrix4();
  const panes=Array.from({length:glass.count},(_,i)=>{
    glass.getMatrixAt(i,matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  });
  for(const [j,[,windows]] of Object.entries(b.sectionWindows)){
    const [x,z]=b.p[j],[a,c]=b.p[Number(j)+1];
    const L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
    for(const [l,s,r,t] of windows){
      const u=(l+r)/2;
      const goal=new THREE.Vector3(x+tx*u+tz*.16,base+(s+t)*.5,z+tz*u-tx*.16);
      assert.equal(panes.filter(p=>p.distanceTo(goal)<.01).length,1);
      if(s>3)upper++;else lower++;
    }
  }
  console.log({id:b.i,deck,max,lower,upper,patches,collisions});
  assert.equal(collisions,1);
  assert.ok(Math.abs(max-b.surveyRidge)<1e-5,b.i+' peak '+max);
  assert.ok(Math.abs(deck-area(b.p))<1e-5,b.i+' projected area '+deck+' vs '+area(b.p));
  assert.equal(b.roof46.v.filter(([,,h])=>h===8.48).length,2);
  assert.equal(patches,6);
  assert.ok(lower>=4&&upper>=4);
}
