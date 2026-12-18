import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareWorkshop53,renderWorkshop53} from '../src/engine/workshop53.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const faces={
  937:[2,3,4,6],1971:[4,5],3051:[15],3238:[0],3835:[3],3839:[2,3],3852:[1,2],3866:[1,7,8],
  4078:[2],4094:[0,3],4096:[4,6,8,9],4115:[2,3],4188:[0,3],4890:[7,8,10,12,19],5148:[1,5],5149:[1,2]
};
const tops={3839:6.74,3852:10.52,4188:7.37,5148:4.17,5149:9.87};
let walls=0,bays=0;
for(const [id,indices] of Object.entries(faces)){
  const b=blocks.get(+id),base=b.yg+.14,copy=structuredClone(b);
  prepareWorkshop53([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(+id));
  const top=tops[id];
  if(top)assert.equal(b.surveyRidge,top);
  const expected=new Map();
  if(+id===3051)mats.retailLetters47={map:true};
  let direct=true,collisions=0,high=-Infinity,covered=0,edge;
  const collect=(k,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-base));
    if(k.toLowerCase().includes('roof'))covered+=area(p.map(([x,,z])=>[x,z]));
    const key=JSON.stringify([k,p]);
    if(direct)expected.set(key,(expected.get(key)??0)+1);
    else if(expected.has(key)){
      const cnt=expected.get(key);
      if(cnt===1)expected.delete(key);
      else expected.set(key,cnt-1);
    }
  };
  const builder={
    addTri(k,a,c,d){collect(k,[a,c,d]);},
    addQuad(k,a,c,d,e){collect(k,[a,c,d,e]);},
    addPanel(k,p,uv,idx){
      collect(k,p);
      if(!direct)return;
      const span=(x,z)=>Math.hypot(x[0]-z[0],x[2]-z[2]);
      let target=span(p[1],p[0])*(p[2][1]-p[1][1]),mesh=0;
      for(let j=4;j<p.length;j+=4){
        target-=span(p[j],p[j+2])*(p[j+1][1]-p[j][1]);
        bays++;
      }
      for(let j=0;j<idx.length;j+=3){
        const [a,c,d]=idx.slice(j,j+3).map(i=>new THREE.Vector3(...p[i]));
        mesh+=c.sub(a).cross(d.sub(a)).length()*.5;
      }
      assert.ok(Math.abs(mesh-target)<.0001,id+'_'+edge+' overlapping holes');
    }
  };
  b.p.forEach((p,i)=>{
    edge=i;
    const ok=renderWorkshop53(b,i,builder,base,dem);
    assert.equal(ok,indices.includes(i),id+'_'+i);
    if(ok)walls++;
  });
  direct=false;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){collisions++;}},scan);
  assert.equal(expected.size,0,id+' missing geometry');
  assert.equal(collisions,1,id+' collision');
  if(top){
    assert.ok(Math.abs(high-top)<.02,id+' roof height '+high);
    assert.ok(Math.abs(covered-area(b.p))<.003,id+' roof area '+covered+'/'+area(b.p));
  }
}
console.log({walls,bays,roofs:Object.keys(tops).length});
