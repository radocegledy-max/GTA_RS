import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderYard92} from '../src/engine/yard92.js';
import {localFacade47} from '../src/engine/retail47.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),scan=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const sample=()=>all.filter(b=>[3173,5340].includes(b.i));
const measure=()=>useMeasuredHeights(all,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const before=structuredClone(sample());
measure();
const once=structuredClone(sample());
measure();
assert.deepEqual(sample(),once);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length]; return s+x*v-z*u;
},0))*.5;
const close=(x,y,e=.002)=>assert.ok(Math.abs(x-y)<e,x+' != '+y);
for(const [i,b] of sample().entries()){
  for(const k of ['i','c','p','f','yg','y0'])assert.deepEqual(b[k],before[i][k]);
  assert.ok(b.yard92&&b.h<5&&b.estimate.source==='scan');
  assert.equal(renderYard92({...b,p:b.p.slice(1)}),false);
  assert.equal(renderYard92({...b,c:'garage'}),false);
  const base=b.yg+.14,faces=[],roof=[],collisions=[],openings=[];
  let high=-Infinity,post=-Infinity,utility=false;
  function collect(key,points,indices){
    const vs=points.map(p=>new THREE.Vector3(...p));
    for(let i=0;i<indices.length;i+=3){
      const ps=indices.slice(i,i+3).map(j=>vs[j]);
      const t=new THREE.Triangle(...ps);
      assert.ok(t.getArea()>1e-10,key+' degenerate '+JSON.stringify(ps));
      faces.push(t);
      if(utility)post=Math.max(post,...ps.map(q=>q.y-base));
      else high=Math.max(high,...ps.map(q=>q.y-base));
      if(key.includes('roof'))roof.push(t);
    }
  }
  const builder={antennaPass(v){utility=v;},
    addQuad:(k,a,c,d,e)=>collect(k,[a,c,d,e],[0,1,2,0,2,3]),
    addTri:(k,a,c,d)=>collect(k,[a,c,d],[0,1,2]),
    addPanel:(k,p,uv,indices)=>{
      openings.push((p.length-4)/4);
      collect(k,p,indices);
    }};
  const steps=[],grid={addPolygon(p){collisions.push(p);},addOrientedBox(...box){steps.push(box);}};
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  close(high,b.surveyRidge);assert.equal(utility,false);
  const projected=roof.reduce((s,{a,b,c})=>s+area([a,b,c].map(p=>[p.x,p.z])),0);
  function trace(start,dir,ts){
    const ray=new THREE.Ray(new THREE.Vector3(...start),new THREE.Vector3(...dir));
    const hits=ts.map(({a,b,c})=>ray.intersectTriangle(a,b,c,false,new THREE.Vector3())).filter(p=>p);
    return hits.sort((a,b)=>a.distanceTo(ray.origin)-b.distanceTo(ray.origin))[0];
  }
  const f=localFacade47(b,b.i===3173?0:2,builder,base);
  const height=(u,v)=>trace(f.p(u,20,v),[0,-1,0],roof).y-base;
  assert.equal(openings.length,0);
  assert.equal(steps.length,0);
  if(b.i===3173){
    close(projected,area(b.p),1e-5);
    assert.deepEqual(collisions,[b.p]);
    assert.equal(b.rf.m,'flat');
    for(const [u,v] of [[.33,-.55],[4,-7],[2,-4]])close(height(u,v),3.26);
    const start=f.p(2.2,1.9,1);
    const first=trace(start,f.n.map(s=>-s),faces);
    close(first.distanceTo(new THREE.Vector3(...start)),.956,.023);
  }else{
    assert.equal(collisions.length,7);
    assert.equal(b.rf.m,'gable');
    close(projected,12.48*6.04,1e-5);
    for(const [u,v,expected] of [[0,0,2.993],[0,-4,3.052],[9,-4,2.98],[10,0,2.913],[.2,-2.012,3.774]])
      close(height(u,v),expected);
    for(const [j,[u,v]] of [[-.9,.25],[3.12,.25],[10.14,.25],[-.9,-4.29],[3.12,-4.29],[10.14,-4.29],[7.085,-4.265]].entries()){
      const ring=collisions[j],pt=f.at(u,v);
      for(const k of [0,1])close((ring[0][k]+ring[2][k])/2,pt[k]);
      assert.ok(trace(f.p(u,1.5,v+.5),f.n.map(s=>-s),faces));
    }
    assert.equal(trace(f.p(1.3,1.48,2),f.n.map(s=>-s),faces),undefined);
    assert.equal(trace(f.p(6.6,1.48,2),f.n.map(s=>-s),faces).distanceTo(new THREE.Vector3(...f.p(6.6,1.48,-4.18)))<.001,true);
  }
  assert.deepEqual(b,once[i]);
  console.log(b.i,'roof',high.toFixed(3),'area',projected.toFixed(2),'shapes',collisions.length);
}
