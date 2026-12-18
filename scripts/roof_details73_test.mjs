import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import {roofDetails73,plantBays73} from '../src/engine/roofDetails73.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const near=(x,y)=>Math.abs(x-y)<1e-5;
for(const [id,tip,boxes,masts] of [[2912,12.2,6,1],[5098,10.96,4,1],[3922,11.84,4,0],[5589,6.23,2,0]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  if(id===5589){
    assert.equal(b.use,'industrial');
    assert.equal(b.c,'industrial');
    assert.equal(b.h,3.83);
    assert.equal(b.estimate.source,'scan');
    assert.equal(plantBays73(b,7).length,1);
    assert.ok(plantBays73(b,7)[0].r<b.p[7][0]-b.p[0][0]);
    assert.deepEqual(plantBays73(b,0),[]);
  }
  const rel=([x,y,z])=>[x,y-base,z];
  const collect=delta=>{
    const ps=[];
    roofDetails73(b,{addQuad(k,a,c,d,e){ps.push([a,c,d,e].map(rel));}},base+b.h+delta);
    return ps;
  };
  const expected=collect(0),higher=collect(.8);
  assert.equal(expected.length,boxes*6);
  assert.ok(expected.flat(2).every(Number.isFinite));
  assert.ok(near(Math.max(...expected.flat().map(p=>p[1])),tip));
  assert.ok(higher.flat().every((p,j)=>near(p[1],expected.flat()[j][1]+.8)));
  const stale=structuredClone(b);
  stale.p[1][0]+=.01;
  const fail={addQuad(){assert.fail('stale geometry '+id);}};
  roofDetails73(stale,fail,base+b.h);
  roofDetails73({...b,c:'garage'},fail,base+b.h);
  const hits=[],triangles=[],rings=[];
  let on=false,runs=0;
  const accept=(key,p)=>{
    const a=p.map(rel);
    if(on)assert.equal(key,'anthraciteMetal');
    if(/^((rs_)?roof)/.test(key)){
      for(let j=1;j<a.length-1;j++)triangles.push([a[0],a[j],a[j+1]]);
    }
    if(a.length===4)hits.push(JSON.stringify(a));
  };
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(flag){assert.notEqual(on,flag);on=flag;if(flag)runs++;},
    addPanel(k,verts){accept(k,verts);},
    addQuad(k,a,c,d,e){accept(k,[a,c,d,e]);},
    addTri(k,a,c,d){accept(k,[a,c,d]);}
  },{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
  assert.deepEqual(rings,[b.p]);
  assert.equal(on,false);
  assert.equal(runs,masts,id);
  for(const q of expected)assert.ok(hits.includes(JSON.stringify(q)),id+' omitted quad');
  for(const k of id===3922?[0,2]:[0]){
    const center=expected[k*6+5].reduce((r,p)=>r.addScaledVector(new Vector3(...p),.25),new Vector3());
    const ray=new Ray(new Vector3(center.x,tip,center.z),new Vector3(0,-1,0));
    const slopes=triangles.map(q=>ray.intersectTriangle(
      ...q.map(v=>new Vector3(...v)),false,new Vector3())).filter(Boolean);
    assert.ok(slopes.some(p=>p.y>=center.y&&p.y<tip),id+' roof contact '+center.y+' '+slopes.map(c=>c.y));
  }
}
console.log('Verified four roof contacts plus second flue, two antenna passes, shell and editor guards.');
