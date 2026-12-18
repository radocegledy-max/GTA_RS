import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {houseFronts61,prepareHouseFronts61,renderHouseFront61} from '../src/engine/houseFronts61.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=structuredClone(models.filter(b=>[2003,2618,2844].includes(b.i)));
prepareHouseFronts61(models);
assert.deepEqual(models.filter(b=>[2003,2618,2844].includes(b.i)),before);
const keyOf=(mat,...pts)=>[mat,...pts.flat().map(n=>n.toFixed(5))].join();
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length]; return a+x*v-z*u;
},0))*.5;
const expectedCounts={'2003_0':1,'2618_6':8,'2634_6':6,'2687_3':2,'2688_11':2,'2717_1':2,'2724_5':1,
  '2840_4':3,'2844_1':3,'2845_8':2,'2851_1':2,'2884_2':3,'2890_0':1};
assert.deepEqual(Object.keys(houseFronts61).sort(),Object.keys(expectedCounts).sort());
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
let total=0,faces=0;
for(const [key,count] of Object.entries(expectedCounts)){
  const [id,edge]=key.split('_').map(Number),b=models.find(q=>q.i===id),wall=houseFronts61[key];
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],L=Math.hypot(a-x,c-z);
  const pts=new Set(),walls=[];
  let holes=0,glass=0;
  const check=(mat,p,n)=>{
    if(mat==='winGlassModern'||mat==='shopGlass'){
      assert.equal(mat,id===2618||id===2634?'shopGlass':'winGlassModern');
      glass++;
    }
    assert.ok(p.flat().every(Number.isFinite),key);
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6,key);
    for(const [X,Y,Z] of p){
      const along=((X-x)*(a-x)+(Z-z)*(c-z))/L,depth=((Z-z)*(a-x)-(X-x)*(c-z))/L;
      const h=Y-b.yg-.14;
      assert.ok(along>=-.001 && along<=L+.001 && h<(id===2844?8.541:7) && h>=-3.01 && depth>=(id===2844?-5.211:-1.81) && depth<1.7,
        key+' '+[along,h,depth]);
    }
    pts.add(keyOf(mat,...p)); faces++;
  };
  const builder={addQuad(key,A,B,C,D,s,t,u,v,n){check(key,[A,B,C,D],n);},
    addTri(key,A,B,C,s,t,u,n){check(key,[A,B,C],n);},
    addPanel(key,p,uv,idx,n){holes+=p.length/4-1;assert.ok(idx.every(i=>i<p.length),key);check(key,p,n);}};
  const render=q=>renderHouseFront61(q,edge,builder,b.yg+.14,walls);
  assert.ok(render(b),key);
  assert.equal(holes+(wall.attic?1:0),count,key);
  assert.equal(glass+(wall.gate?1:0),count,key);
  total+=count;
  assert.ok(pts.size>0);
  const changed=structuredClone(b);
  changed.p[edge][0]+=.3;
  assert.ok(!render(changed),key);
  assert.ok(!render({...b,h:b.h+.2}),key);
  assert.ok(!render({...b,sectionWindows:{[edge]:[]}}),key);
  assert.ok(!render({...b,west:'other'}),key);
  if(wall.attic)assert.ok(walls[edge].cutStrip(L*.444,L*.727,b.yg+.14+b.h,b.yg+.14+6.72,b.yg+.14+6.72));
  if(id===2844||id===2003){
    const s=b.roof46;
    assert.equal(s.crest,id===2844?8.06:5.31);
    if(id===2844){
      assert.deepEqual(s.v.slice(2,4).map(q=>q[2]),[6.72,6.72]);
      assert.equal(s.v[9][2],8.06);
      assert.equal(s.t.length,9);
    }
    assert.ok(Math.abs(s.t.reduce((sum,t)=>sum+area(t.map(j=>s.v[j])),0)-area(b.p))<.00001);
  }
  if(id===2618){assert.equal(b.rf.m,'flat');assert.ok(Math.abs(b.h+.42-4.69)<.001);}
  let hits=0;
  buildLoD3Buildings([structuredClone(b)],dem,mats,{
    addPanel(k,p){pts.delete(keyOf(k,...p));},
    addTri(k,A,B,C){pts.delete(keyOf(k,A,B,C));},
    addQuad(k,A,B,C,D){pts.delete(keyOf(k,A,B,C,D));}
  },{addPolygon(p){hits++;assert.deepEqual(p,b.p);}});
  assert.equal(hits,1,key);
  assert.equal(pts.size,0,'Rendering pass skipped '+key+' '+[...pts][0]);
}
const words=[];
const ctx=new Proxy({fillText:t=>words.push(t)},{get:(obj,key)=>obj[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
let signs=0,vertical=0;
const builder={addPanel(){},addTri(){},addQuad(key){if(key==='skolskaLetters61')signs++;if(key==='bakeryCaptions62')vertical++;}};
for(const id of [2618,2634])assert.ok(renderHouseFront61(models.find(b=>b.i===id),6,builder,0,[],mats));
assert.equal(signs,8);
assert.equal(vertical,2);
assert.equal(words.filter(x=>x.length===1).join(''),'PEKÁREŇREJAN');
assert.ok(words.includes('PEKÁREŇ REJAN')&&words.includes('Bez škodcov')&&words.includes('CFMOTO'));
console.log({walls:Object.keys(expectedCounts).length,openings:total,faces,signs});
