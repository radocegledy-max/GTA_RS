import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {stacks91,houseFront91} from "../src/engine/houseSurvey91.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const result={};
for(const id of [2901,5331]){
  const b=models.find(q=>q.i===id),ground=b.yg+.14;
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  assert.equal(stacks91(stale,null,ground+b.h),false);
  assert.equal(houseFront91(stale,id===2901?3:2,null,ground,[]),false);
  assert.equal(stacks91({...b,c:'garage'},null,ground+b.h),false);
  assert.deepEqual(b.p,raw.find(q=>q.i===id).p);
  const collect=delta=>{
    const rings=[],roof=[],caps=[],panels=[],arms=[],panes=[];
    let mast=false;
    buildLoD3Buildings([structuredClone({...b,h:b.h+delta})],dem,mats,{
      antennaPass(flag){mast=flag;},
      addQuad(mat,a,c,d,e,u,v,w,t,n){
        const p=[a,c,d,e];
        assert.ok(p.flat().every(Number.isFinite));
        if(mast)arms.push(p);
        if(mat==='winGlassModern')panes.push(p);
        if(mat==='anthraciteMetal'&&n[1]>.99&&a[1]>ground+9.5+delta&&a[1]===c[1]&&c[1]===d[1]&&d[1]===e[1]){
          const size=Math.hypot(a[0]-c[0],a[2]-c[2]);
          if(size>.36&&size<.95)caps.push(p);
        }
      },
      addTri(k,a,c,d,u,v,w,n){
        assert.ok([a,c,d,n].flat().every(Number.isFinite));
        if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);
      },
      addPanel(key,p,uv,indices){
        assert.ok(p.flat().every(Number.isFinite));
        panels.push(p.length);
      }
    },{addPolygon(p){rings.push(p);},addOrientedBox(){}},scan);
    return {rings,roof,caps,arms,panels,panes};
  };
  const {rings,roof,caps,arms,panels,panes}=collect(0),higher=collect(.32);
  assert.deepEqual(rings,[b.p]);
  assert.equal(caps.length,id===2901?3:4,JSON.stringify(caps));
  assert.equal(arms.length,id===2901?6:0);
  assert.ok(panels.includes(id===2901?32:12),JSON.stringify(panels));
  assert.ok(panes.length>=(id===2901?8:2),String(panes.length));
  assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-ground-b.surveyRidge)<.001);
  for(const key of ['roof','caps','arms']){
    const original={roof,caps,arms}[key];
    assert.ok(original.flat().every((p,j)=>Math.abs(higher[key].flat()[j][1]-p[1]-.32)<.00001));
  }
  for(const cap of caps){
    const c=new Box3().setFromPoints(cap.map(p=>new Vector3(...p))).getCenter(new Vector3());
    const ray=new Ray(c,new Vector3(0,-1,0));
    const hits=roof.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
    assert.ok(hits.some(p=>p.y<c.y&&p.y>ground+6),JSON.stringify({id,c,hits}));
  }
  result[id]={rings,roof,caps,arms,ground};
}
console.log('Verified both house roofs and original footprints, seven stack caps, mast, recessed bays and height edits.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
