import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {renderCemetery69} from '../src/engine/cemetery69.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=get('rs-buildings-3d'),raw=get('rimavska-sobota-osm').buildings,dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),calibrate=ms=>useMeasuredHeights(ms,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const before=structuredClone(all);
addOutbuildings(all,raw,dem);
calibrate(all);
const selected=all.filter(m=>m.cemetery69);
assert.deepEqual(selected.map(m=>m.i).sort(),[5554,5557,5558,5564]);
const after=structuredClone(selected);calibrate(selected);assert.deepEqual(selected,after);
const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of selected){
  const saved=before.find(t=>t.i===b.i);
  const base=b.yg+.14,grid=new SpatialCollisionGrid(),large=b.i===5558;
  for(const k of ['i','p','f','yg','y0'])assert.deepEqual(b[k],saved[k]);
  assert.equal(b.estimate.source,'scan');
  for(const delta of [{i:0},{p:b.p.slice(1)},{h:12},{square:true},{rf:{m:'shed'}},{zbgis:true},{ho:[b.p]}])
    assert.equal(renderCemetery69({...b,...delta},null,base),false);
  let top=-Infinity,bottom=Infinity,panels=0,grade=[],angles=[];
  const f=localFacade47(b,large?9:4,null,base);
  const inspect=(k,p,n,col)=>{
    assert.ok([...p.flat(),...n,...(col??[])].every(Number.isFinite));
    assert.equal(k,'plasterClean');
    const y=p.map(q=>q[1]-base);top=Math.max(top,...y);bottom=Math.min(bottom,...y);
    const [x,a,z]=p.map(q=>new THREE.Vector3(...q));
    assert.ok(a.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+k);
    if(p.length===3&&n[1]>.99)grade.push(...y);
    if(n[1]<.999&&n[1]>.01)angles.push(n);
    if(p.length===4&&p.every(q=>Math.abs((q[0]-f.x)*f.n[0]+(q[2]-f.z)*f.n[2]+(large?.73:b.i===5554?.38:.31))<.001))
      panels++;
  };
  buildLoD3Buildings([b],dem,mats,{
    addTri(k,a,c,d,s,t,v,n,col){inspect(k,[a,c,d],n,col);},
    addQuad(k,a,c,d,e,s,t,v,w,n,col){inspect(k,[a,c,d,e],n,col);},
  },grid,atlas);
  close(top,base+b.surveyRidge-base);close(b.h+b.rise,top);
  assert.equal(b.c,'historic');
  assert.ok(panels>=12&&angles.length>=20&&bottom<-1);
  const expected={5554:[1.79,3.55,5.34],5557:[3.38,3.69,4.44],5558:[4.81,5.95,7.69,9.37],5564:[3.56,3.87,4.87]}[b.i];
  for(const h of expected)assert.ok(grade.some(y=>Math.abs(h-y)<.001),b.i+' absent roof level '+h);
  assert.ok(grid.contains(...f.at(f.L/2,-.25))&&!grid.contains(...f.at(f.L/2,1.2)));
  if(large)assert.ok(grid.contains(...f.at(f.L/2,.67)));
  console.log({id:b.i,top,panels,levels:expected});
}
