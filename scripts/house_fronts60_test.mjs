import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import assert from 'node:assert/strict';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts58,renderHouseFront58} from '../src/engine/houseFronts58.js';
import {DemField} from '../src/engine/dem.js';
import sections from '../src/data/house-sections60.json' with {type:'json'};
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read('rs-bu'),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set(),expected=new Map();
const keyOf=(mat,...pts)=>[mat,...pts.flat().map(n=>n.toFixed(5))].join();
let faces=0;
for(const [id,edge,holes,windows] of [[3207,0,5,0],[3207,1,0,0],[4933,5,14,13]]){
  const key=id+'_'+edge,b=models.find(q=>q.i===id);
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],L=Math.hypot(a-x,c-z);
  let glass=0,openings=0;
  ids.add(id);
  if(!expected.has(id))expected.set(id,new Set());
  const points=expected.get(id),start=points.size;
  const check=(mat,p,n)=>{
    if(mat==='winGlassModern')glass++;
    assert.ok(p.flat().every(Number.isFinite),key);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,key);
    for(const [X,Y,Z] of p){
      const along=((X-x)*(a-x)+(Z-z)*(c-z))/L,depth=((Z-z)*(a-x)-(X-x)*(c-z))/L;
      const h=Y-b.yg-.14;
      assert.ok(along>=-.001 && along<=L+.001 && h<(id===3207?6.16:b.surveyRidge)+.001 &&
        h>=-3.01 && depth>=-2.53 && depth<1.2,key+' '+[along,h,depth]);
    }
    points.add(keyOf(mat,...p));
    faces++;
  };
  const builder={addQuad(key,A,B,C,D,s,t,u,v,n){check(key,[A,B,C,D],n);},
    addTri(key,A,B,C,s,t,u,n){check(key,[A,B,C],n);},
    addPanel(key,p,uv,idx,n){openings+=p.length/4-1;assert.ok(idx.every(i=>i<p.length),key);check(key,p,n);}};
  const render=q=>renderHouseFront58(q,edge,builder,b.yg+.14,[]);
  assert.ok(render(b),key);
  assert.ok(points.size>start,key);
  assert.equal(openings,holes,key);
  assert.equal(glass,windows,key);
  if(id===4933){
    const cuts=sections[id].v
      .map(([X,Z,h])=>[((X-x)*(a-x)+(Z-z)*(c-z))/L,((Z-z)*(a-x)-(X-x)*(c-z))/L,h])
      .filter(([u,d])=>u>=-.001 && u<=L+.001 && Math.abs(d)<.00002);
    assert.ok(cuts.length>=2&&cuts.every(([,,h])=>h>12.25),key);
  }else{
    assert.equal(b.rf.m,'flat');
    assert.equal(b.surveyRidge,b.h);
    assert.equal(b.rise,0);
  }
  const edit=structuredClone(b);
  edit.p[edge][0]+=.4;
  assert.ok(!render(edit),key);
  assert.ok(!render({...b,h:b.h+.2}),key);
  assert.ok(!render({...b,sectionWindows:{[edge]:[]}}),key);
}
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return a+x*v-z*u;
},0))*.5;
for(const id of new Set([...ids,...Object.keys(sections).map(Number)])){
  const b=models.find(q=>q.i===id),points=expected.get(id)??new Set(),s=sections[id];
  const triangles=[];
  buildLoD3Buildings([structuredClone(b)],dem,mats,{
    addPanel(key,p){points.delete(keyOf(key,...p));},
    addTri(key,A,B,C){
      points.delete(keyOf(key,A,B,C));
      if(key.toLowerCase().includes('roof') && key!=='roofSoffit')triangles.push([A,B,C]);
    },
    addQuad(key,A,B,C,D){points.delete(keyOf(key,A,B,C,D));}
  },{addPolygon(){}});
  assert.equal(points.size,0,'Rendering pass skipped part of '+id);
  if(!s){
    assert.equal(id,3207);
    assert.ok(triangles.length>=2);
    for(const [,y] of triangles.flat())assert.ok(Math.abs(y-b.yg-.14-b.h-.08)<.001);
    continue;
  }
  assert.deepEqual(b.roof46,s,id);
  assert.ok(s.rawAfter>s.rawBefore && s.after<s.before && s.within>s.prior,id);
  const cells=s.t.map(t=>area(t.map(j=>s.v[j])));
  assert.ok(cells.every(a=>a>1e-8),id);
  assert.ok(Math.abs(area(b.p)-cells.reduce((a,n)=>a+n,0))<.002,id);
  assert.equal(triangles.length,s.t.length,id);
  const peak=Math.max(...triangles.flat().map(([,y])=>y-b.yg-.14));
  assert.ok(Math.abs(peak-s.crest)<.001,id);
  const edit=structuredClone(b);
  delete edit.roof46;
  delete edit.sectionEave;
  edit.p[0][0]+=.4;
  prepareHouseFronts58([edit]);
  assert.equal(edit.roof46,undefined,id);
}
const count=new Set([...ids,...Object.keys(sections).map(Number)]).size;
assert.equal(count,8);
const score={};
for(const key of ['raw','rawBefore','rawAfter','cells','prior','within'])
  score[key]=Object.values(sections).reduce((a,s)=>a+s[key],0);
console.log({houses:count,faces,roofs:Object.keys(sections).length,score});
