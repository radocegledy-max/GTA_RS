import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {prepareUtility48,renderUtility48} from '../src/engine/utility48.js';
import {prepareUtility49,renderUtility49} from '../src/engine/utility49.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const all=read('rs-buildings-3d');
const models=all.filter(b=>[3509,4137,4043,4417,4494,4352].includes(b.i));
const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
assert.equal(models.length,6);
for(let pass=0;pass<2;pass++){
  const prev=structuredClone(models);
  prepareUtility48(models);prepareUtility49(models);
  if(pass)assert.deepEqual(models,prev);
}
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length]; return a+x*v-z*u;
},0))*.5;
for(const b of models){
  const original=before.get(b.i);
  const base=b.yg+.14,blocks=[],keys=new Map();
  let top=-Infinity,total=0;
  const collect=(k,p,n)=>{
    assert(p.flat().every(Number.isFinite));
    assert(Math.abs(Math.hypot(...n)-1)<1e-5);
    top=Math.max(top,...p.map(q=>q[1]-base));
    keys.set(k,1+(keys.get(k)||0));
    if(k==='grass' && p.length===3 && p.every(q=>q[1]-base<.4))
      total+=area(p.map(([x,,z])=>[x,z]));
  };
  const builder={addQuad(k,a,c,d,e,u,v,w,y,n){collect(k,[a,c,d,e],n);},
                 addTri(k,a,c,d,u,v,w,n){collect(k,[a,c,d],n);}};
  const grid={addPolygon(p){assert(area(p)>.2);blocks.push(p);}};
  const used=renderUtility48(b,builder,base,grid)||renderUtility49(b,builder,dem,grid);
  if(b.i===4352){assert(!used);assert.deepEqual(b,original);continue;}
  assert(used);
  assert.deepEqual(b.p,original.p);
  assert.equal(b.estimate.source,'scan');
  if(b.c==='terrace'){
    assert.equal(blocks.length,1);
    assert(area(blocks[0])<6 && area(blocks[0])>4);
    assert(Math.abs(area(b.p)-total)<.001);
    assert(top>1 && top<1.6);
    assert(!keys.has('winGlassModern'));
  }else if(b.i===3509){
    assert.equal(b.c,'utility');
    assert.equal(blocks.length,2);
    assert(blocks.reduce((sum,p)=>sum+area(p),0)<14);
    assert(Math.abs(top-40.54)<.001);
  }else{
    assert.deepEqual(blocks,[b.p]);
    assert(Math.abs(top-(b.i===4043?4.16:48.2))<.001);
  }
  console.log(b.i,b.c,'top',top.toFixed(2),'collision area',blocks.reduce((a,p)=>a+area(p),0).toFixed(2));
}
