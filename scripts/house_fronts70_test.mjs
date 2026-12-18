import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import roofs from "../src/data/house-roofs44.json" with {type:"json"};
import {ground70} from "../src/engine/houseFronts70.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
for(const [id,i,panes,count] of [[2764,11,0,1],[2879,0,1,2],[2866,1,0,2]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,v-z),tx=(u-x)/L,tz=(v-z)/L;
  const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,(Z-z)*tx-(X-x)*tz,Y-base];
  const rings=[],holes=[],glass=[],ends=[];
  const profile=ground70(b,i,L,k=>dem.surfaceAt(x+k*tx,z+k*tz)-base);
  if(id===2866){
    assert.equal(profile,null);
    assert.deepEqual(b.roofMesh44,roofs[id].mesh);
    const m=b.roofMesh44;
    assert.equal(m.ends.length,0);
    assert.equal(m.tested,184);
    assert.equal(m.new,38);assert.equal(m.hip70.prior,47);
    assert.equal(m.hip70.after25,87);
    assert.equal(m.hip70.before25,69);
    const [X,Z]=m.nodes.at(-1),[s,d]=local([X,0,Z]);
    assert.ok(Math.abs(s-4.2)<.001&&Math.abs(d+3.1)<.001);
  }else{
    assert.equal(profile.windows.length,count);
    assert.equal(ground70({...b,homeDoors:{[i]:1}},i,L,()=>0),null);
    assert.equal(ground70({...b,h:b.h+.1},i,L,()=>0),null);
    assert.equal(ground70({...b,p:b.p.map(([x,z])=>[x-.02,z])},i,L,()=>0),null);
  }
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,verts){
      const ps=verts.map(local);
      if(ps.every(([u,d])=>u>-.01&&u<L+.01&&Math.abs(d)<.00001))holes.push(ps);
    },
    addQuad(k,a,c,d,e){
      const ps=[a,c,d,e];assert.ok(ps.flat().every(Number.isFinite));
      if(k==='winGlassModern'&&a[1]>base+b.h)glass.push(ps);
    },
    addTri(k,a,c,d){
      const ps=[a,c,d];assert.ok(ps.flat().every(Number.isFinite));
      if(k==='plasterClean'&&ps.map(local).every(q=>Math.abs(q[1])<.001))ends.push(ps);
    }
  },{addPolygon(q){rings.push(q);}});
  assert.deepEqual(rings,[b.p]);
  if(profile){
    assert.equal(holes.length,1,id);
    assert.equal(holes[0].length,4+count*4,id);
    for(const {l,r,b:y,t} of profile.windows)
      for(const x of [l,r])for(const h of [y,t])
        assert.ok(holes[0].some(([u,d,v])=>Math.hypot(x-u,h-v,d)<.0001),id);
  }
  assert.equal(ends.length,id===2866?0:1,id);
  assert.equal(glass.length,panes,id);
}
console.log('3 fronts, 1 attic, 184 validation cells on the hip, 47 to 38 cm MAE');
