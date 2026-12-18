import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {cornerWall83,cornerCaps83} from "../src/engine/cornerHips83.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const key=points=>JSON.stringify(points.map(p=>p.map(x=>+x.toFixed(5))));
const out={};
for(const id of [2772,2841]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,k=id===2772?1:16;
  const stale=structuredClone(b);
  stale.p[k][1]+=.14;
  assert.equal(cornerWall83(stale,k,null,base),false);
  assert.equal(cornerWall83({...b,c:'garage'},k,null,base),false);
  const hits=[],panels=[],caps=[],direct=[],all=[],rings=[];
  const builder={
    addPanel(mat,p){panels.push((p.length-4)/4);direct.push(key(p));},
    addQuad(mat,a,c,d,e,u,v,w,t,n){
      assert.ok([a,c,d,e,n].flat().every(Number.isFinite));
      direct.push(key([a,c,d,e]));
      if(mat==='winGlassModern')hits.push([a,c,d,e]);
      all.push([a,c,d,e]);
    },
    addTri(mat,a,c,d,u,v,w,n){assert.ok([a,c,d,n].flat().every(Number.isFinite));direct.push(key([a,c,d]));}
  };
  if(id===2772){
    assert.equal(b.h,3.72);
    assert.ok(Math.abs(b.surveyRidge-7.301253)<.001);
    cornerCaps83(b,builder,base+b.h,b.r);
    caps.push(all[10],all[22]);
  }
  for(let i=0;i<b.p.length;i++)cornerWall83(b,i,builder,base,[]);
  assert.deepEqual(panels,id===2772?[3,0]:[1]);
  assert.equal(hits.length,id===2772?3:1);
  const emitted=new Set(),roof=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){emitted.add(key(p));},
    addQuad(k,a,c,d,e){emitted.add(key([a,c,d,e]));},
    addTri(k,a,c,d){emitted.add(key([a,c,d]));if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);}
  },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
  for(const code of direct)assert.ok(emitted.has(code),code);
  assert.deepEqual(rings[0],b.p);
  if(id===2772){
    assert.equal(roof.length,b.roof46.t.length+7);
    for(const i of [5,17])for(const v of all[i]){
      const ray=new Ray(new Vector3(v[0],base+12,v[2]),new Vector3(0,-1,0));
      const at=roof.map(t=>ray.intersectTriangle(...t.map(p=>new Vector3(...p)),false,new Vector3())).filter(Boolean);
      assert.ok(at.some(p=>p.y>v[1]&&p.y<base+7.61));
    }
  }
  out[id]={roof,caps,hits};
}
console.log('Verified Kúpeľná 16 hip, both flues, three shuttered windows, blank return and Dukelských hrdinov side light.');
if(process.argv.includes('--report'))console.log(JSON.stringify(out));
