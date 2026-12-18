import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {renderKupelna84} from "../src/engine/kupelna84.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2771),ground=b.yg+.14;
assert.ok(b.kupelna84);
assert.deepEqual(b.p,read('rs-buildings-3d').find(q=>q.i===2771).p);
const stale=structuredClone(b);
stale.p[2][1]+=.14;
assert.equal(renderKupelna84(stale,null,null),false);
assert.equal(renderKupelna84({...b,c:'garage'},null,null),false);
function collect(offset){
  const rings=[],roof=[],panes=[],caps=[],all=[];
  const save=(k,p,n)=>{
    assert.ok([...p.flat(),...n].every(Number.isFinite));
    const a=p[0],x=new Vector3(...a);
    const normal=new Vector3(...p[1]).sub(x).cross(new Vector3(...p[2]).sub(x));
    assert.ok(normal.length()>1e-8,JSON.stringify(p));
    if(k==='winGlassModern')panes.push(p);
    if(k==='anthraciteMetal'&&n[1]>.99&&a[1]>ground+6.85+offset)caps.push(p);
    if(k==='roofBrownTile')roof.push(p);
    all.push(...p);
  };
  buildLoD3Buildings([{...b,h:b.h+offset}],dem,mats,{
    addQuad(k,a,c,d,e,u,v,w,t,n){save(k,[a,c,d,e],n);},
    addTri(k,a,c,d,u,v,w,n){save(k,[a,c,d],n);},
    addPanel(k,p){all.push(...p);}
  },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
  return {rings,roof,panes,caps,all};
}
const {rings,roof,panes,caps,all}=collect(0),moved=collect(.32);
assert.equal(rings.length,2);
assert.deepEqual(rings[0],b.p);
assert.equal(moved.all.length,all.length);
assert.ok(moved.all.every(([x,y,z],i)=>Math.abs(all[i][1]+.32-y)<1e-7&&x===all[i][0]&&z===all[i][2]));
const [a,c]=rings[1];
assert.ok(Math.abs(Math.hypot(a[0]-c[0],a[1]-c[1])-6.04)<1e-6);
const [[x,z],[s,t]]=[b.p[5],b.p[0]],length=Math.hypot(s-x,t-z);
const U=(s-x)/length,V=(t-z)/length;
for(const [X,Z] of [a,c]){
  const u=(X-x)*U+(Z-z)*V,v=(Z-z)*U-(X-x)*V;
  assert.ok(Math.abs(v-(9.913582661541822-.013459621136588728*u))<1e-6);
}
assert.equal(roof.length,21);
assert.equal(panes.length,2);
assert.equal(caps.length,2);
for(const [h,expected] of [[2.03,true],[3.3,false],[4.3,true]]){
  const origin=new Vector3((a[0]+c[0])/2-V*2,ground+h,(a[1]+c[1])/2+U*2);
  const ray=new Ray(origin,new Vector3(V,0,-U));
  const lit=panes.some(p=>[[0,1,2],[0,2,3]].some(ix=>ray.intersectTriangle(
    ...ix.map(i=>new Vector3(...p[i])),false,new Vector3())));
  assert.equal(lit,expected);
}
console.log('Verified independent 2771 front wing, second collider, camera plane, both panes, half hip and two chimney caps.');
if(process.argv.includes('--report'))console.log(JSON.stringify({rings,roof,panes,caps}));
