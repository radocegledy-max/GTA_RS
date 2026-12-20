import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {renderInnerYards67} from '../src/engine/innerYards67.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
for(const [id,eave,crest,count,windows] of [[3174,2.6973,4.8054,2,0],[5434,2.74,3.47,4,3]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  assert.equal(b.estimate?.source,'scan',id);
  assert.equal(b.h,eave,id);
  assert.equal(b.surveyRidge,crest,id);
  const stale=structuredClone(b);
  stale.p[1][0]+=.36;
  assert.equal(renderInnerYards67(stale),false);
  assert.equal(renderInnerYards67({...b,h:3.8}),false);
  const roof=[],outlines=[],glass=[],panels=[];
  function check(k,p,n){
    assert.ok(p.flat().every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
    if(k==='winGlassModern')glass.push(p);
    if(k===b.r)roof.push(p);
  }
  buildLoD3Buildings([structuredClone(b)],dem,mats,{
    addQuad(k,a,c,d,e,u,v,w,t,n){check(k,[a,c,d,e],n);},
    addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);if(k===b.r)assert.ok(n[1]>.89);},
    addPanel(k,p,u,ix,n){check(k,p,n);panels.push(p);assert.ok(ix.every(t=>t<p.length));}
  },{addPolygon:p=>outlines.push(p)});
  assert.equal(roof.length,count);
  assert.equal(glass.length,windows);
  assert.equal(outlines.length,1);
  const ground=area(outlines[0]),legal=area(b.p);
  assert.ok(ground<legal-1.9&&ground>legal-5.7);
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-legal)<.001);
  const heights=roof.flat().map(([,y])=>y-base);
  assert.ok(Math.abs(Math.min(...heights)-eave)<.0001);
  assert.ok(Math.abs(Math.max(...heights)-crest)<.0001);
  if(id===3174){
    const [[x,z],[u,v]]=b.p;
    for(const [a,h,c] of roof.flat()){
      const depth=((a-x)*(u-x)+(c-z)*(v-z))/Math.hypot(u-x,v-z);
      assert.ok(Math.abs(h-base-2.72-.464*depth)<.00006);
    }
    assert.equal(panels.length,0);
  }else{
    assert.deepEqual(panels.map(q=>q.length),[12,12]);
    const [x,z]=b.p[1],[u,v]=b.p[2];
    const d=([a,,c])=>((c-z)*(u-x)-(a-x)*(v-z))/Math.hypot(u-x,v-z);
    assert.ok(glass.at(-1).every(q=>Math.abs(d(q)+.596)<1e-5));
    assert.ok(panels[1].slice(8).every(q=>Math.abs(d(q)+.45)<1e-5));
  }
  console.log({id,ground,coverage,windows,eave,crest});
}
