import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {mikszath88,mikszathWing88} from "../src/engine/mikszath88.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const result={};
for(const id of [4595,4596]){
  const b=models.find(q=>q.i===id),ground=b.yg+.14;
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  assert.equal(mikszath88(stale,null,ground+b.h),false);
  assert.equal(mikszathWing88(stale,null,ground),false);
  assert.equal(mikszath88({...b,c:'garage'},null,ground+b.h),false);
  assert.deepEqual(b.p,read('rs-buildings-3d').find(q=>q.i===id).p);
  const collect=delta=>{
    const rings=[],roof=[],caps=[],elev=[],backs=[];
    buildLoD3Buildings([structuredClone({...b,h:b.h+delta})],dem,mats,{
      addQuad(mat,a,c,d,e,u,v,w,t,n){
        const p=[a,c,d,e];assert.ok(p.flat().every(Number.isFinite));
        if(mat==='anthraciteMetal'&&n[1]>.99&&a[1]>ground+7.86+delta&&a[1]===c[1]&&c[1]===d[1]&&d[1]===e[1]){
          const size=Math.hypot(a[0]-c[0],a[2]-c[2]);
          if(size>.36&&size<.64)caps.push(p);
        }
      },
      addTri(k,a,c,d,u,v,w,n){
        assert.ok([a,c,d,n].flat().every(Number.isFinite));
        if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);
        if(k==='plasterClean'&&n[0]<-.66)backs.push([a,c,d]);
      },
      addPanel(){}
    },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
    return {rings,roof,caps,backs};
  };
  const {rings,roof,caps,backs}=collect(0),higher=collect(.32);
  assert.deepEqual(rings[0],b.p);
  assert.equal(rings.length,id===4595?2:1);
  assert.equal(caps.length,id===4595?2:1,JSON.stringify(caps));
  if(id===4595)assert.ok(backs.length>=4);
  assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-ground-b.surveyRidge)<.001);
  assert.ok(roof.flat().every((p,j)=>Math.abs(higher.roof.flat()[j][1]-p[1]-.32)<.00001));
  for(const cap of caps){
    const c=new Box3().setFromPoints(cap.map(p=>new Vector3(...p))).getCenter(new Vector3());
    const ray=new Ray(c,new Vector3(0,-1,0));
    const hits=roof.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
    assert.ok(hits.some(p=>p.y<c.y&&p.y>ground+5.8),JSON.stringify({id,c,hits}));
  }
  result[id]={rings,roof,caps,backs};
}
console.log('Verified both retained plans, rear wing, stepped roof materials, three stacks and four roof faces on K. Mikszátha.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
