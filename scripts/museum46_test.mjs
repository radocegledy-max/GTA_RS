import {museumPlan,createMuseum46,museumTop} from '../src/engine/museum46.js';
import {DemField} from '../src/engine/dem.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const colliders=[];
const g=createMuseum46(dem,mats,colliders);
const ring=read('rimavska-sobota-osm').buildings[2046].p;
assert.deepEqual(museumPlan,ring);
assert.deepEqual(colliders,[{type:'poly',pts:ring}]);
const area=p=>Math.abs(p.reduce((acc,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return acc+x*v-z*u;
},0))*.5;
g.updateMatrixWorld(true);
const box=new THREE.Box3().setFromObject(g,true);
assert.ok(Math.abs(box.max.y-g.position.y-museumTop)<.001);
let surface=0,panes=0,quads=0;
g.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const geo=mesh.geometry,{position,uv,normal}=geo.attributes;
  assert.equal(uv.count,position.count);
  for(const a of [position,uv,normal])assert.ok(a.array.every(Number.isFinite));
  if(mesh.isInstancedMesh){
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    quads+=mesh.count;
    if(mesh.material.name==='CO_plaster_526372'){
      panes+=mesh.count;
      for(let j=0;j<mesh.count;j++){
        const mat=new THREE.Matrix4();
        mesh.getMatrixAt(j,mat);
        assert.ok(mat.elements[14]<-7,'glass faces the square, not the courtyard');
      }
    }
    return;
  }
  for(let i=0;i<position.count;i+=3){
    const tri=[i,i+1,i+2];
    assert.ok(area(tri.map(j=>[uv.getX(j),uv.getY(j)]))>1e-8);
    if(mesh.material.name==='roofTerra'){
      assert.ok(normal.getY(i)>0);
      surface+=area(tri.map(j=>[position.getX(j),position.getZ(j)]));
    }
  }
});
assert.equal(panes,34);
console.log({roof:surface,plan:area(ring),panes,details:quads,top:museumTop});
assert.ok(Math.abs(surface-area(ring))<.015);
