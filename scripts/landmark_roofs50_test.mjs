import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {createCivicBuilding,civicTops} from '../src/engine/landmarks.js';
import {createCiernyOrol,OROL_EAVE} from '../src/engine/ciernyOrol.js';
import {createHekschov,HEKSCHOV_EAVE} from '../src/engine/hekschov.js';

const dem=new DemField(JSON.parse(readFileSync(new URL('../public/data/rimavska-sobota-dem.json',import.meta.url))));
const mats=new Proxy({}, {get:(cache,name)=>cache[name]??=new THREE.MeshStandardMaterial({name})});
const samples=[
  [6057,OROL_EAVE,20.08,[[-32,-5,19.64],[-15,4,11.9],[-9,-3,10.67],[-28.19,7.47,20.08]]],
  [2182,HEKSCHOV_EAVE,20.55,[[8,-6.5,15.2],[4,-30,15.13],[7,-18,10.2],[3.98,-8.37,15.72]]],
  [3055,civicTops[3055],15.78,[[0,-4,15.23],[5,2,11.46],[-6,1,14.91],[7,-4,11.34]]],
  [2168,civicTops[2168],4.64,[[0,5,3.79],[-9.58,.28,4.52],[-9.58,3.2,4.05]]]
];
for(const [id,nominal,top,sections] of samples){
  for(const scale of [1,1.1]){
    const colliders=[],height=nominal*scale;
    const root=id===6057?createCiernyOrol(dem,mats,height).root:
      id===2182?createHekschov(dem,mats,height):createCivicBuilding(id,dem,mats,height,colliders);
    root.updateMatrixWorld(true);
    const peak=new THREE.Box3().setFromObject(root,true).max.y-root.position.y;
    assert.ok(Math.abs(peak-top*scale)<.025,id+' peak '+peak);
    let faces=0;
    root.traverse(o=>{
      if(!o.isMesh)return;
      const a=o.geometry.attributes;
      for(const field of ['position','uv','normal'])assert.ok(a[field].array.every(Number.isFinite),id+' '+field);
      assert.equal(a.position.count,a.uv.count);
      faces+=(o.geometry.index?.count??a.position.count)/3;
    });
    for(const [x,z,y] of sections){
      const start=root.localToWorld(new THREE.Vector3(x,35,z));
      const hits=new THREE.Raycaster(start,new THREE.Vector3(0,-1,0)).intersectObject(root,true);
      assert.ok(hits.length,id+' missing surface '+[x,z]);
      const h=(hits[0].point.y-root.position.y)/scale;
      assert.ok(Math.abs(h-y)<.18,id+' '+[x,z]+' '+h+' vs '+y);
    }
    if(id===3055 || id===2168){
      assert.equal(colliders.length,id===3055?3:2);
      for(const b of colliders){
        const p=root.worldToLocal(new THREE.Vector3(b.cx,0,b.cz));
        assert.ok(Number.isFinite(p.x+p.z+b.rotY+b.hw+b.hd));
        if(id===3055)assert.ok(p.z+b.hd<7,'Keep the pavement clear');
      }
    }
    if(scale===1)console.log(id,{peak,faces});
  }
}
