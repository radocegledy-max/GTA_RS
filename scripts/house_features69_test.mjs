import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import sections from "../src/data/house-features69.json" with {type:"json"};
import {houseFace69,renderFeature69} from "../src/engine/houseFeatures69.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
import oldSections from '../src/data/house-sections.json' with {type:'json'};
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
let samples=0,attic=0,sky=0,blank=0,split=0;
const ids=new Set();
for(const [key,s] of Object.entries(sections)){
  const [id,i]=key.split('_').map(Number),b=models.find(q=>q.i===id),base=b.yg+.14;
  ids.add(id);
  const plan=houseFace69(b,i);
  assert.ok(plan,key);
  assert.equal(houseFace69({...b,west:true},i),null);
  assert.equal(houseFace69({...b,homeDoors:{[i]:1}},i),null);
  assert.equal(houseFace69({...b,h:b.h+.01},i),null);
  assert.equal(houseFace69({...b,sectionWindows:{[i]:['edit']}},i),null);
  assert.equal(houseFace69({...b,p:b.p.map(([x,z])=>[x-.02,z])},i),null);
  assert.match(s.photo,/^\d+\.\d+\.jpg$/);
  const [x,z,u,v]=s.p,L=Math.hypot(u-x,v-z),tx=(u-x)/L,tz=(v-z)/L;
  const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,(Z-z)*tx-(X-x)*tz,Y-base];
  const rings=[],faces=new Set(),holes=[],panes=[],lights=[];
  const tag=(k,points)=>JSON.stringify([k,points]);
  const builder={
    addPanel(k,verts){
      const ps=verts.map(local);
      if(ps.every(([u,d])=>u>-.01&&u<L+.01&&Math.abs(d)<.00001))holes.push(ps);
    },
    addQuad(k,a,c,d,e){
      const ps=[a,c,d,e];assert.ok(ps.flat().every(Number.isFinite));
      faces.add(tag(k,ps));
      if(k==='winGlassModern'&&a[1]>base+b.h&&ps.every(q=>Math.abs(local(q)[1])<1.10))panes.push(ps);
      if(k==='shopGlass'&&a[1]>base+b.h)lights.push(ps);
    },
    addTri(k,a,c,d){
      const ps=[a,c,d];assert.ok(ps.flat().every(Number.isFinite));
      faces.add(tag(k,ps));
    }
  };
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}});
  assert.deepEqual(rings,[id===2758?b.p.slice(0,4):b.p]);
  const check=(k,...points)=>assert.ok(faces.has(tag(k,points)),key+' integrated '+k);
  renderFeature69(b,i,{
    addQuad(k,a,c,d,e){check(k,a,c,d,e);},
    addTri(k,a,c,d){check(k,a,c,d);}
  },base,[],plan);
  if(!['2668_2','2866_1'].includes(key)){
    assert.equal(holes.length,1,key);
    if(plan.solid){assert.equal(holes[0].length,4,key);blank++;}
  }
  if(key!=='2840_0'){
    assert.equal(panes.length,[2666,2725,2760,2840].includes(id)?1:0,key);
    assert.equal(lights.length,[2718,2840].includes(id)?1:0,key);
    attic+=panes.length;sky+=lights.length;
  }
  const mesh=b.roof46??oldSections[id];
  if([2666,2725,2760].includes(id)){
    const r=mesh.reprofile69;
    assert.equal(r.key,key);
    assert.equal(r.photo,s.photo);
    assert.ok(r.after25>r.before25);
    const top=mesh.v.map(([x,z,y])=>local([x,y+base,z])).filter(([u,d])=>Math.abs(d)<.00002&&u>0&&u<L);
    const expected=({2666:6.11,2725:7.53,2760:6.65})[id];
    assert.ok(Math.abs(Math.max(...top.map(v=>v[2]))-expected)<.0001,key);
    split++;
  }
  samples+=s.cells;
}
assert.deepEqual([ids.size,Object.keys(sections).length,samples,attic,sky,blank,split],[20,21,45580,4,2,2,3]);
console.log({houses:ids.size,walls:21,samples,attic,sky,blank,split});
