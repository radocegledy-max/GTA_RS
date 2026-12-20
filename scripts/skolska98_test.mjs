import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import {skolskaRoof98,skolskaStacks98,skolskaWire98} from '../src/engine/skolska98.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{}),reports={};
const find=id=>models.find(b=>b.i===id);
const hit=(point,mesh)=>{
  const ray=new Ray(new Vector3(...point),new Vector3(0,-1,0));
  return Math.max(...mesh.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3()))
    .filter(Boolean).map(p=>p.y));
};
for(const id of [2141,2145,2990,2985,2806]){
  const b=find(id),ground=b.yg+.14;
  assert.deepEqual(b.p,raw.find(q=>q.i===id).p);
  const collect=delta=>{
    const rings=[],roof=[],panels=[];
    const builder={
      addQuad(k,a,c,d,e,u,v,w,t,n){
        assert.ok([a,c,d,e,n??[]].flat().every(Number.isFinite));
        if(k==='plasterClean'&&n&&Math.abs(n[1])<.001)panels.push([a,c,d,e]);
      },
      addTri(k,a,c,d,u,v,w,n){
        assert.ok([a,c,d,n??[]].flat().every(Number.isFinite));
        if(/^(rs_)?roof/.test(k)&&k!=='roofSoffit')roof.push([a,c,d]);
      },
      addPanel(){}
    };
    buildLoD3Buildings([structuredClone({...b,h:b.h+delta})],dem,mats,builder,
      {addPolygon(p){rings.push(p);},addOrientedBox(){}},scan);
    return {rings,roof,panels};
  };
  const {rings,roof,panels}=collect(0);
  assert.deepEqual(rings[0],b.p);
  reports[id]={roof,ground,p:b.p};
  if(id===2141||id===2145)continue;
  const higher=collect(.38);
  assert.ok(roof.flat().every((p,j)=>Math.abs(higher.roof.flat()[j][1]-p[1]-.38)<.00001));
  assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-ground-b.surveyRidge)<.001);
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  const fn=id===2985?skolskaRoof98:skolskaStacks98;
  assert.equal(fn(stale,null,ground+b.h),false);
  const bases=[],caps=[];
  fn(b,{addQuad(k,a,c,d,e,u,v,w,t,n){
    if(n[1]<-.99&&k==='plasterClean')bases.push([a,c,d,e]);
    if(n[1]>.99&&k==='anthraciteMetal')caps.push([a,c,d,e]);
  },addTri(){}},ground+b.h,id===2985?()=>{}:undefined);
  assert.equal(bases.length,id===2985?4:id===2990?2:1);
  assert.ok(caps.length>=bases.length);
  for(const p of bases.flat()){
    const top=hit([p[0],ground+30,p[2]],roof);
    assert.ok(top>p[1]);
  }
  for(const p of caps.flat())assert.ok(Number.isFinite(hit(p,roof)));
  if(id===2985){
    assert.equal(roof.length,5);
    // The span penetrates the west gable just enough to seat its end.
    const tip=new Vector3(...skolskaWire98(8.53));
    const ray=new Ray(tip,new Vector3(-.80901699,0,-.58778525));
    const hits=panels.flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]])
      .map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3()))
      .filter(Boolean);
    assert.ok(hits.some(p=>tip.distanceTo(p)<.12));
  }
}
const countSpan=rows=>{
  let count=0;
  const b=find(2990);
  skolskaStacks98(b,{addQuad(){count++;}},b.yg+.14+b.h,rows);
  return count;
};
const single=countSpan([find(2990)]);
assert.equal(countSpan(models)-single,25*6);
assert.equal(countSpan([{...find(2985),h:11.2},find(2141)]),single);
const wire=[];
for(let i=0;i<=290;i++){
  const p=skolskaWire98(-20.42+(8.53+20.42)*i/290);
  for(const id of [2141,2145,2990])assert.ok(p[1]-hit(p,reports[id].roof)>.68);
  wire.push(p);
}
assert.ok(hit(wire[0],reports[2141].roof)>-2.18+9.62);
console.log('Verified Školská 3 gable and hip, seven stacks and Bottova span.');
if(process.argv.includes('--report'))console.log(JSON.stringify({reports,wire}));
