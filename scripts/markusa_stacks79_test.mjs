import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {markusaStacks79} from '../src/engine/markusaStacks79.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const cases={5078:1,5079:2,5080:0,5082:1,5086:2,5093:2,5096:1,5097:2,5101:1,5105:2,5114:2};
const report={};
const near=(x,y)=>Math.abs(x-y)<1e-5;
for(const [id,n] of Object.entries(cases)){
  const b=models.find(q=>q.i===+id),base=b.yg+.14;
  const V=([x,y,z])=>new Vector3(x,y-base,z);
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  const fail={addQuad(){assert.fail('stale geometry '+id);}};
  markusaStacks79(stale,fail,base+b.h);
  markusaStacks79({...b,c:'garage'},fail,base+b.h);
  markusaStacks79({...b,rf:{m:'gable'}},fail,base+b.h);
  function collect(offset){
    const quads=[],aerial=[];
    let active=false;
    markusaStacks79(b,{
      antennaPass(flag){active=flag;},
      addQuad(k,a,c,d,e){
        assert.ok([a,c,d,e].flat().every(Number.isFinite));
        if(quads.length%6===0)aerial.push(active);
        quads.push([a,c,d,e].map(V));
      }
    },base+b.h+offset);
    assert.ok(!active);
    return {quads,aerial};
  }
  const {quads:expected,aerial}=collect(0),higher=collect(.46).quads;
  assert.equal(expected.length,6*(n*2+({5080:4,5086:1,5093:1,5101:1}[id]||0)),id);
  assert.equal(aerial.filter(Boolean).length,({5080:4,5086:1}[id]||0),id);
  assert.ok(higher.flat().every((p,j)=>near(p.y,expected.flat()[j].y+.46)));
  const boxes=aerial.map((_,i)=>new Box3().setFromPoints(expected.slice(i*6,i*6+6).flat()));
  const hits=[],roofs=[],rings=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,v,uv,indices){
      if(/^(rs_)?roof/.test(k))for(let j=0;j<indices.length;j+=3)
        roofs.push(indices.slice(j,j+3).map(i=>V(v[i])));
    },
    addQuad(k,a,c,d,e){
      hits.push([a,c,d,e].map(V));
      if(/^(rs_)?roof/.test(k))roofs.push([a,c,d].map(V),[a,d,e].map(V));
    },
    addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roofs.push([a,c,d].map(V));}
  },{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
  assert.deepEqual(rings,[b.p]);
  for(const q of expected)assert.ok(hits.some(h=>h.every((p,j)=>p.distanceTo(q[j])<1e-5)),id);
  const attached=new Set();
  for(let i=0;i<boxes.length;i++){
    if(i<n*2&&i%2===0||i===0){
      for(const p of expected[i*6+5]){
        const ray=new Ray(new Vector3(p.x,14,p.z),new Vector3(0,-1,0));
        const profiles=roofs.map(t=>ray.intersectTriangle(...t,false,new Vector3())).filter(Boolean);
        assert.ok(profiles.some(hit=>hit.y>p.y&&hit.y<boxes[i].max.y),[id,p,...profiles]);
      }
      attached.add(i);
    }else{
      assert.ok([...attached].some(j=>boxes[i].intersectsBox(boxes[j])),[id,i]);
      attached.add(i);
    }
  }
  report[id]=boxes.map((_,i)=>expected.slice(i*6,i*6+6).map(q=>q.map(v=>v.toArray())));
}
console.log('Checked 11 flat-roofed houses, 16 stacks, two raised outlets and two aerials.');
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
