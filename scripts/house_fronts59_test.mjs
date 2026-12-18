import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import assert from 'node:assert/strict';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts58,renderHouseFront58} from '../src/engine/houseFronts58.js';
import {DemField} from '../src/engine/dem.js';
import originalSections from '../src/data/house-sections.json' with {type:'json'};
import fronts from '../src/data/house-openings59.json' with {type:'json'};
import sections from '../src/data/house-sections59.json' with {type:'json'};
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read('rs-bu'),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set(),poses=new Set(),expected=new Map();
const keyOf=(mat,...pts)=>[mat,...pts.flat().map(n=>n.toFixed(5))].join();
let windows=0,upper=0,units=0,faces=0;
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  assert.ok(wall.frames.length>0&&wall.frames.every(n=>/^\d{10}\.\d{6}\.jpg$/.test(n)),key);
  wall.frames.forEach(n=>poses.add(n));
  assert.equal(b.c,'house',key);
  assert.equal(b.h,wall.h,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],wall.plan,key);
  const [x,z,a,c]=wall.plan,L=Math.hypot(a-x,c-z);
  const cuts=[...wall.windows,...[wall.door,wall.gate].filter(Boolean)];
  for(const [j,[l,s,r,t]] of cuts.entries()){
    assert.ok(l>=.075 && r<L-.05 && s>=0 && t<=b.h-.048 && r-l>.32 && t-s>.32,key);
    assert.ok(cuts.slice(0,j).every(([u,v,e,f])=>Math.max(l-e,u-r,s-f,v-t)>.06),key);
  }
  if(wall.upper){
    const cuts=(b.roof46??originalSections[id]).v.map(([u,v,h])=>[
      ((u-x)*(a-x)+(v-z)*(c-z))/L,((v-z)*(a-x)-(u-x)*(c-z))/L,h
    ]).filter(([u,d])=>u>=-.00002 && u<=L+.00002 && Math.abs(d)<.00002)
        .sort((a,b)=>a[0]-b[0]);
    assert.ok(cuts.length>=2,key);
    let previous=0;
    for(const [l,s,r,t] of wall.upper){
      assert.ok(l>previous+.06 && r<L && s>wall.h+.06 && t>s+.3,key);
      for(let n=1;n<cuts.length;n++){
        const [u,,a]=cuts[n-1],[v,,c]=cuts[n];
        if(v<=l || u>=r)continue;
        const line=x=>a+(c-a)*(x-u)/(v-u);
        assert.ok(Math.min(line(Math.max(u,l)),line(Math.min(v,r)))>t+.1,key);
      }
      previous=r;
      upper++;
    }
  }
  windows+=wall.windows.length;
  units+=wall.air?1:0;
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
  const render=q=>renderHouseFront58(q,edge,builder,b.yg+.14,[]);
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
  if(!s)continue;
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
console.log({houses:count,walls:Object.keys(fronts).length,windows,upper,units,views:poses.size,faces,roofs:Object.keys(sections).length});
assert.deepEqual([count,Object.keys(fronts).length,windows,upper,units,poses.size,Object.keys(sections).length],[38,47,108,12,2,43,12]);
const countField=field=>Object.values(fronts).filter(wall=>wall[field]).length;
assert.deepEqual([countField('door'),countField('gate'),countField('rail')],[3,1,4]);
assert.equal(fronts['2785_3'].windows.length,21);
assert.equal(fronts['2785_3'].door[1],.42);
assert.equal(fronts['2750_4'].upper.length,2);
assert.equal(fronts['2150_1'].upper.length,3);
assert.equal(fronts['2032_10'].gate[2]-fronts['2032_10'].gate[0],4.81);
for(const [id,h,rise] of [[2650,6.96,0],[2839,6.88,.34],[2032,6.44,.65]]){
  const b=models.find(q=>q.i===id);
  assert.equal(b.h,h);
  assert.equal(b.rise,rise);
  assert.equal(b.rf.m,id===2032?'mansard':rise?'hip':'flat');
  assert.equal(b.surveyRidge,h+rise);
  assert.deepEqual(b.rf.e,b.p);
}
