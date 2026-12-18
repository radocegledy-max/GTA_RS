import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {createCivicBuilding,civicTops} from '../src/engine/landmarks.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,name)=>cache[name]??=new THREE.MeshStandardMaterial({name})});
const profiles=[
  [3868,6.54,[[-6.2,-4,6.54],[6.2,8,6.54],[0,2,5.39],[-12.22,7,5.42]]],
  [3897,6.96,[[-17,-4,6.96],[17,-4,6.96],[-17,2,5.32],[17,8,4.58]]],
];
for(const [id,top,sections] of profiles){
  for(const scale of [1,1.15]){
    const colliders=[];
    const root=createCivicBuilding(id,dem,mats,civicTops[id]*scale,colliders);
    root.updateMatrixWorld(true);
    assert.equal(root.name,'RS_'+id);
    const peak=(new THREE.Box3().setFromObject(root,true).max.y-root.position.y)/scale;
    assert.ok(Math.abs(peak-top)<.025,id+' peak '+peak);
    let faces=0;
    root.traverse(o=>{
      if(!o.isMesh)return;
      const a=o.geometry.attributes;
      for(const field of ['position','uv','normal'])assert.ok(a[field].array.every(Number.isFinite),id+' '+field);
      assert.equal(a.position.count,a.uv.count);
      faces+=(o.geometry.index?.count??a.position.count)/3*(o.isInstancedMesh?o.count:1);
    });
    function ray(start,direction){
      const o=root.localToWorld(new THREE.Vector3(...start));
      const d=new THREE.Vector3(...direction).transformDirection(root.matrixWorld);
      const hits=new THREE.Raycaster(o,d).intersectObject(root,true);
      assert.ok(hits.length,id+' missing surface '+start);
      return hits[0];
    }
    for(const [x,z,y] of sections){
      const hit=ray([x,55,z],[0,-1,0]);
      const h=(hit.point.y-root.position.y)/scale;
      assert.ok(Math.abs(h-y)<.2,id+' '+[x,z]+' '+h+' vs '+y);
    }
    const front=(x,y)=>ray([x,y,20],[0,0,-1]).object.material.name;
    const side=(z,y)=>ray([27,y,z],[-1,0,0]).object.material.name;
    if(id===3868){
      for(const x of [-10.2,-6.8,-1.34,1.3,6.8,10.26]){
        assert.equal(ray([x,4.14,-25],[0,0,1]).object.material.name,'glassCurtain');
      }
    }else{
      for(const x of [-17.4,-.65,5.06,11.3,17.02])assert.equal(front(x,2.77),'glassCurtain');
      assert.equal(side(-5.4,2.45),'glassCurtain');
    }
    assert.equal(colliders.length,1);
    const [c]=colliders;
    assert.equal(c.cx,root.position.x);assert.equal(c.cz,root.position.z);
    assert.equal(c.rotY,root.rotation.y);
    if(scale===1)console.log(id,{peak,faces});
  }
}
