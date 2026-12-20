import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import sides from "../src/data/house-sides67.json" with {type:"json"};
import {houseSide67} from "../src/engine/houseSides67.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
let cells=0,openings=0;
for(const [key,s] of Object.entries(sides)){
  const [id,i]=key.split('_').map(Number),b=models.find(q=>q.i===id);
  const [x,z,u,v]=s.p,L=Math.hypot(u-x,v-z),tx=(u-x)/L,tz=(v-z)/L,base=b.yg+.14;
  const ground=q=>dem.surfaceAt(x+q*tx,z+q*tz)-base;
  const plan=houseSide67(b,i,L,ground);
  assert.ok(plan,key);
  assert.equal(houseSide67({...b,west:true},i,L,ground),null);
  assert.equal(houseSide67({...b,homeDoors:{[i]:1}},i,L,ground),null);
  assert.equal(houseSide67({...b,h:b.h+.01},i,L,ground),null);
  assert.equal(houseSide67({...b,sectionWindows:{[i]:['edit']}},i,L,ground),null);
  assert.equal(houseSide67({...b,p:b.p.map(([x,z])=>[x-.02,z])},i,L,ground),null);
  assert.deepEqual(plan.windows.map(q=>[q.l,q.b,q.r,q.t]),s.openings);
  assert.match(s.photo,/^\d+\.\d+\.jpg$/);
  for(const a of plan.windows)for(const d of plan.windows){
    if(d!==a)assert.ok(a.r+.12<d.l||d.r+.12<a.l||a.t+.12<d.b||d.t+.12<a.b,key);
  }
  const rings=[],faces=[],holes=[],dish=[];
  const project=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,(Z-z)*tx-(X-x)*tz,Y-base];
  const same=(a,b)=>Math.abs(a-b)<.00001;
  const rec=verts=>{
    const ps=verts.map(project);assert.ok(ps.flat().every(Number.isFinite));
    for(const [a,d,h] of ps)if(same(d,0))holes.push([a,h]);
  };
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,verts){rec(verts);},
    addQuad(k,a,c,d,e){
      const ps=[a,c,d,e].map(project);assert.ok(ps.flat().every(Number.isFinite));
      if(k==='plasterClean'&&ps.every(q=>same(q[1],.077)))faces.push(ps);
    },
    addTri(k,a,c,d){
      rec([a,c,d]);
      const [x,w,h]=project(a);
      if(k==='plasterClean'&&same(x,8.45)&&same(w,.43)&&same(h,3.05))dish.push(a);
    }
  },{addPolygon(q){rings.push(q);}});
  if(id===2723){
    // Both flights project beyond the cadastral footprint.
    assert.deepEqual(rings[0],b.p);
    assert.equal(rings.length,3);
    assert.ok(rings.slice(1).every(r=>r.length===4));
  }else assert.deepEqual(rings,[id===2758?b.p.slice(0,4):b.p]);
  assert.equal(dish.length,id===2687?16:0,key);
  for(const [l,y,r,t] of s.openings){
    for(const x of [l,r])for(const h of [y,t])assert.ok(holes.some(([u,v])=>same(x,u)&&same(h,v)),key+' opening '+[x,h]);
    assert.ok(faces.some(q=>same(q[1][0],l)&&same(q[1][2],y-(id===2785?.13:.055))),key+' trim');
  }
  cells+=s.cells;openings+=s.openings.length;
}
assert.equal(Object.keys(sides).length,17);
assert.equal(openings,41);assert.equal(cells,35609);
console.log('17 photographed house sides, 41 registered openings, 35609 surface returns');
