import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import assert from 'node:assert/strict';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts57,renderHouseFront57} from '../src/engine/houseFronts57.js';
import {DemField} from '../src/engine/dem.js';
import fronts from '../src/data/house-openings57.json' with {type:'json'};
import sections from '../src/data/house-sections57.json' with {type:'json'};
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read('rs-bu'),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set(),poses=new Set(),expected=new Map();
const keyOf=(mat,...pts)=>[mat,...pts.flat().map(n=>n.toFixed(5))].join();
let windows=0,gates=0,faces=0;
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  assert.ok(wall.frames.length>0&&wall.frames.every(n=>/^\d{10}\.\d{6}\.jpg$/.test(n)),key);
  wall.frames.forEach(n=>poses.add(n));
  assert.equal(b.c,'house',key);
  assert.equal(b.h,wall.h,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],wall.plan,key);
  const [x,z,a,c]=wall.plan,L=Math.hypot(a-x,c-z);
  const cuts=[...wall.windows,...wall.gates.map(([l,r,t])=>[l,0,r,t])];
  for(const [j,[l,s,r,t]] of cuts.entries()){
    assert.ok(l>=.075 && r<L-.05 && s>=0 && t<=b.h-.048 && r-l>.35 && t-s>.35,key);
    assert.ok(cuts.slice(0,j).every(([u,v,e,f])=>Math.max(l-e,u-r,s-f,v-t)>.06),key);
  }
  windows+=wall.windows.length;
  gates+=wall.gates.length;
  ids.add(id);
  if(!expected.has(id))expected.set(id,new Set());
  const points=expected.get(id),start=points.size;
  const check=(mat,p,n)=>{
    assert.ok(p.flat().every(Number.isFinite),key);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,key);
    for(const [X,Y,Z] of p){
      const along=((X-x)*(a-x)+(Z-z)*(c-z))/L,depth=((Z-z)*(a-x)-(X-x)*(c-z))/L;
      const h=Y-b.yg-.14;
      assert.ok(along>=-.001 && along<=L+.001 && h<(b.surveyRidge??wall.h)+.001 &&
        h>=-3.01 && depth>=-2.53 && depth<1.2,key+' '+[along,h,depth]);
    }
    points.add(keyOf(mat,...p));
    faces++;
  };
  const builder={addQuad(key,A,B,C,D,s,t,u,v,n){check(key,[A,B,C,D],n);},
    addTri(key,A,B,C,s,t,u,n){check(key,[A,B,C],n);},
    addPanel(key,p,uv,idx,n){assert.ok(idx.every(i=>i<p.length),key);check(key,p,n);}};
  const render=q=>renderHouseFront57(q,edge,builder,b.yg+.14,dem,[]);
  assert.ok(render(b),key);
  assert.ok(points.size>start,key);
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
for(const id of ids){
  const b=models.find(q=>q.i===id),points=expected.get(id),s=sections[id];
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
  if(!s)continue;
  if(id===2841){
    // The survey of the gable on the other side (wall 17) resolves
    // the front hip. The original triangulation, rear and ridge remain.
    assert.equal(b.balconyEnd66,true);
    const [x,z]=b.p[17],[u,v]=b.p[0],L=Math.hypot(u-x,v-z);
    let raised=0;
    const original=b.roof46.v.map(([X,Z,h],j)=>{
      const [a,c,y]=s.v[j];
      assert.deepEqual([X,Z],[a,c]);
      assert.ok(h>=y && h<=s.crest+.0001);
      const depth=((X-x)*(v-z)-(Z-z)*(u-x))/L;
      if(h!==y){assert.ok(depth>=-.00001 && depth<=3.7);raised++;}
      return [X,Z,y];
    });
    assert.ok(raised>0);
    assert.deepEqual({...b.roof46,v:original},s);
  }else assert.deepEqual(b.roof46,s,id);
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
  prepareHouseFronts57([edit]);
  assert.equal(edit.roof46,undefined,id);
}
console.log({houses:ids.size,walls:Object.keys(fronts).length,windows,gates,views:poses.size,faces,roofs:Object.keys(sections).length});
assert.deepEqual([ids.size,Object.keys(fronts).length,windows,gates,poses.size,Object.keys(sections).length],[15,17,28,5,26,10]);
