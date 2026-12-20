import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {preparePublicRoofs45,renderPublicRoof45,hatvanihoShell45} from '../src/engine/publicRoofs45.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const tops=new Map([[908,12.32],[1123,9.83],[2803,6.48],[3220,22.29],[4501,7.77],[4801,27.33],[5778,13.58]]);
const rings=new Map(models.filter(b=>tops.has(b.i)).map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.publicRoof45).length,tops.size);
for(const [id,top] of tops){
  const b=models.find(q=>q.i===id);
  assert.ok(b.publicRoof45,id);
  const old=structuredClone(b);
  preparePublicRoofs45([b]);
  assert.deepEqual(b,old);
  assert.deepEqual(b.p,rings.get(id));
  const ys=[],deck=b.yg+.14+b.h,base=b.yg+.14;
  let area=0,glass=0,collision=false,roofOnly=true;
  const limits=[0,1].map(j=>{
    const v=b.p.map(q=>q[j]);
    return [Math.min(...v)-1.5,Math.max(...v)+1.5];
  });
  const collect=(k,...points)=>{
    for(const p of points){
      assert.ok(p.every(Number.isFinite),id);
      if(roofOnly)for(const [j,[lo,hi]] of limits.entries())assert.ok(p[j*2]>=lo&&p[j*2]<=hi,id+' out of bounds');
      ys.push(p[1]-base);
    }
    glass+=+(k==='winGlassModern');
  };
  const geometry={
    addTri(k,a,c,d){
      collect(k,a,c,d);
      area+=Math.abs((a[0]-d[0])*(c[2]-d[2])-(a[2]-d[2])*(c[0]-d[0]))*.5;
    },
    addQuad(k,a,c,d,e){collect(k,a,c,d,e);},
    addPanel(k,p){collect(k,...p);}
  };
  const shell=hatvanihoShell45(b);
  const cut=renderPublicRoof45(shell,geometry,deck,b.r);
  const expect=(limit=top)=>assert.ok(Math.abs(Math.max(...ys)-limit)<.001,id+' '+Math.max(...ys)+' / '+limit);
  expect(id===4501?8.88:top);
  if(cut){
    const footprint=Math.abs(shell.p.reduce((s,[x,z],i)=>{
      const [u,v]=shell.p[(i+1)%shell.p.length];
      return s+(x*v-z*u)/2;
    },0));
    assert.ok(Math.abs(area-footprint)<.0001,id+' '+area+' vs '+footprint);
  }
  if(id===5778)assert.equal(glass,6);
  if(id===3220)assert.equal(glass,34);
  assert.equal(cut,[1123,2803,4501].includes(id));
  roofOnly=false;
  ys.length=0;
  buildLoD3Buildings([b],dem,mats,geometry,{addPolygon(p){
    if(id===4501){
      assert.deepEqual(p,shell.p);
      assert.notDeepEqual(p,b.p);
      collision=true;
    }else if(p===b.p)collision=true;
  }},survey);
  // The original ridge stays at 6.48 m. The three upper stacks on 2803 reach 7.91 m.
  expect(id===2803?7.91:id===4501?8.88:top);
  assert.ok(collision,id);
  console.log(id,top,ys.length);
}
