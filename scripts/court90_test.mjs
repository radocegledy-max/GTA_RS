import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderCourt90} from '../src/engine/court90.js';
import {surveyedPanels} from '../src/engine/adstudio.js';
import {localFacade47} from '../src/engine/retail47.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),scan=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const sample=()=>all.filter(b=>[2599,3159].includes(b.i));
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
const common=[];
for(const [i,b] of sample().entries()){
  for(const k of ['i','c','p','f','yg','y0'])assert.deepEqual(b[k],before[i][k]);
  assert.ok(b.court90&&b.h<5&&b.estimate.source==='scan'&&b.r==='roofBitumen');
  assert.equal(renderCourt90({...b,p:b.p.slice(1)}),false);
  assert.equal(renderCourt90({...b,c:'garage'}),false);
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
  assert.deepEqual(collisions,[b.p]);
  close(high,b.surveyRidge);assert.equal(utility,false);
  const projected=roof.reduce((s,{a,b,c})=>s+area([a,b,c].map(p=>[p.x,p.z])),0);
  close(projected,area(b.p),1e-5);
  for(const [x,z] of [[458.6,517.6],[461.9,512.1]]){
    const vertices=roof.flatMap(t=>[t.a,t.b,t.c]).filter(q=>Math.hypot(q.x-x,q.z-z)<.001);
    assert.ok(vertices.length);
    common.push(vertices[0].y);
  }
  function trace(start,dir,ts){
    const ray=new THREE.Ray(new THREE.Vector3(...start),new THREE.Vector3(...dir));
    const hits=ts.map(({a,b,c})=>ray.intersectTriangle(a,b,c,false,new THREE.Vector3())).filter(p=>p);
    return hits.sort((a,b)=>a.distanceTo(ray.origin)-b.distanceTo(ray.origin))[0];
  }
  const f=localFacade47(b,b.i===2599?9:4,builder,base);
  const depth=(u,h)=>2-trace(f.p(u,h,2),f.n.map(d=>-d),faces).distanceTo(new THREE.Vector3(...f.p(u,h,2)));
  if(b.i===2599){
    assert.deepEqual(openings,[6,1,2]);
    for(const [u,v,h] of [[2,-1,4.8945],[-8,2,4.21],[-3,1,3.835],[-3,2,3.525],[-3,2.7,3.308]]){
      close(trace(f.p(u,20,v),[0,-1,0],roof).y-base,h);
    }
    close(depth(2.31,2.47),-.073);
    close(depth(3.73,2.1),.071);
    close(depth(4.90,1.98),.023);
    close(depth(5.2,1.82),-.17);
  }else{
    assert.deepEqual(openings,[2]);
    close(depth(.52,1.54),-.106);
    close(depth(.44,3.5),-.126);
    close(post,5.34);
    const slots=surveyedPanels(b.i);
    assert.equal(slots.length,1);
    const {x,z,yOff,w,h,rotY}=slots[0];
    const centre=dem.heightAt(x,z)+yOff-base;
    close(centre+h/2+.12,7.03);
    close(centre-h/2-.12,5.30);
    close(w+.24,2.19);
    const g=localFacade47(b,7,builder,base);
    const [tx,tz]=g.at(1.69,-1.55);
    close(x-.06*Math.sin(rotY),tx);
    close(z-.06*Math.cos(rotY),tz);
    assert.equal(steps.length,1);
    const ground=dem.surfaceAt(...f.at(2.2,.36))-base;
    for(const [x,rise] of [[1.53,.465],[1.8,.31],[2.11,.155]]) {
      close(trace(f.p(x,2,.36),[0,-1,0],faces).y-base,ground+rise);
    }
  }
  console.log(b.i,'roof',high,'projected m²',+projected.toFixed(3),'openings',openings);
}
close(common[0],common[2]);close(common[1],common[3]);
