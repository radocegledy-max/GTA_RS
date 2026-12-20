import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Color,Matrix4,Vector3,MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {prepareJanosikova94} from '../src/engine/janosikova94.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

import {wallCamera} from '../src/engine/wallComparison.js';
import blends from '../src/data/wall-blends.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const ids=[2208,2215,2210,2205,2213,2211];
const group=ids.map(i=>models.find(b=>b.i===i));
const raw=structuredClone(group);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.deepEqual(group.map(b=>b.janosikova94),[1,2,3,4,5,6]);
for(const q of [structuredClone(group.slice(1)),structuredClone(group)]){
  if(q.length===6)q[0].p[1][0]+=.09;
  prepareJanosikova94(q);
  assert.ok(q.every(b=>!b.janosikova94),'Partial or stale row');
}
const before=structuredClone(group);
prepareJanosikova94(group);
assert.deepEqual(group,before);
const [x0,z0]=raw[0].p[0],[x1,z1]=raw.at(-1).p[3];
const L=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/L,dz=(z1-z0)/L;
const U=(x,z)=>dx*(x-x0)+dz*(z-z0),V=(x,z)=>dx*(z-z0)-dz*(x-x0);
const polygons=[],windows=[],gates=[],pixels=[];
const {camera}=wallCamera(raw[0],0,blends['2208_0']);
const project=p=>{
  const v=new Vector3(...p).project(camera);
  return [(1+v.x)*27.5,(1-v.y)*29];
};
const root=buildLoD3Buildings(group,dem,mats,{
  addQuad(k,a,b,c,d){
    assert.ok([a,b,c,d].flat().every(Number.isFinite));
    if(k==='winGlassModern'){
      windows.push([U(a[0],a[2]),U(c[0],c[2])]);
      pixels.push([project(a),project(d)]);
    }
  },
  addTri(k,a,b,c){assert.ok([a,b,c].flat().every(Number.isFinite));},
  addPanel(){}
},{addPolygon:p=>polygons.push(p)},atlas);
assert.deepEqual(polygons,raw.map(b=>b.p),'Keep six original collision polygons');
for(const mesh of root.children)if(mesh.isInstancedMesh&&/^gateSteel/.test(mesh.material.name)){
  assert.equal(mesh.material.name,'gateSteel6');
  for(let i=0;i<mesh.count;i++){
    const m=new Matrix4(),colour=new Color();
    mesh.getMatrixAt(i,m);mesh.getColorAt(i,colour);
    const {x,y,z}=new Vector3().setFromMatrixPosition(m);
    const sz=new Vector3().setFromMatrixScale(m),u=U(x,z);
    assert.ok(Math.abs(V(x,z)-.06)<.001);
    assert.ok(Math.abs(y-sz.y/2-dem.surfaceAt(x,z))<.001);
    gates.push({l:u-sz.x/2,r:u+sz.x/2,height:sz.y,rgb:colour.convertLinearToSRGB().toArray().map(c=>Math.round(c*255))});
  }
}
assert.equal(gates.length,5);assert.equal(windows.length,5);
const [[left,bottom],[,top]]=pixels[0];
assert.ok(Math.abs(left-14)<2 && Math.abs(bottom-28)<2 && Math.abs(top-22)<2);
for(const [j,g] of gates.entries()){
  const [a,z]=windows[j];
  assert.ok(g.l<a&&a<z&&z<g.r);
  assert.ok(g.height>1.8&&g.height<2);
  if(j)assert.ok(g.l-gates[j-1].r>.5);
}
// Independently picked jambs, expressed in the 6 atlas crops in pixel
// order. Each pair spans the shared cadastral edge between those crops.
const obs=[[11,55,10,50],[23,50,18,59],[32,59,19,56],[35,56,27,54],[47,54,39,54]];
const cuts=raw.map((b,j)=>U(...b.p[group[j].garageEntry])).concat(L);
for(const [j,[l,w,r,h]] of obs.entries()){
  const a=cuts[j]+l/w*(cuts[j+1]-cuts[j]);
  const z=cuts[j+1]+r/h*(cuts[j+2]-cuts[j+1]);
  assert.ok(Math.abs(a-gates[j].l)<.08 && Math.abs(z-gates[j].r)<.08);
}
console.log(JSON.stringify({gates,windows}));
