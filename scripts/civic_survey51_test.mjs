import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {createCivicBuilding,createTeatrium,civicTops} from '../src/engine/landmarks.js';
import {evanjelickyPlan} from '../src/engine/civicSurvey51.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,name)=>cache[name]??=new THREE.MeshStandardMaterial({name})});
const osm=read('rimavska-sobota-osm').buildings;
assert.deepEqual(evanjelickyPlan,osm[4049].p);
const teaHeight=read('rs-bu')[2351].h;
assert.equal(teaHeight,5);
const profiles=[
  [2133,7.8,[[0,0,5.23],[2.3,3.95,7.8],[2.3,-4.44,6.81]]],
  [2351,9.65,[[0,0,5.35],[-2.93,1.62,9.65],[-4.32,1.09,7.36]]],
  [3213,19.2,[[-12,6,19.2],[11,-4,15.2],[8,-3,19.2],[15.35,5,15.2]]],
  [4049,46.94,[[.3,6.76,46.94],[0,-4,16.75],[.2,-22,11.67],[5,6.58,15.72]]],
];

for(const [id,top,sections] of profiles){
  for(const scale of [1,1.15]){
    const colliders=[];
    const root=id===2351?createTeatrium(dem,mats,teaHeight*scale):
      createCivicBuilding(id,dem,mats,civicTops[id]*scale,colliders);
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
      faces+=(o.geometry.index?.count??a.position.count)/3;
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
    const side=(z,y)=>ray([20,y,z],[-1,0,0]).object.material.name;
    if(id===3213){
      for(const y of [5.06,8.03,11.02,14,16.97]){
        for(const x of [-12.03,-8.53,-6.34,-4.33,4.19,6.36,8.65,11.95])assert.equal(front(x,y),'glassCurtain');
        assert.notEqual(front(7.43,y),'glassCurtain');
      }
    }
    if(id===2351){
      for(const z of [-4.8,-.56,3.57,7.56])assert.equal(side(z,1.52),'glassCurtain');
      for(const x of [-.13,3.22])assert.equal(front(x,1.5),'glassCurtain');
      assert.notEqual(side(-8.66,1.52),'glassCurtain');
    }
    if(id===2133){
      assert.notEqual(front(0,1.8),'glassCurtain');
      assert.equal(side(8.42,2.29),'glassCurtain');
    }
    if(id===4049){
      assert.deepEqual(colliders,[{type:'poly',pts:osm[id].p}]);
      assert.equal(front(.51,1.9),'CO_wood_533123');
      const oldTower=new THREE.Raycaster(root.localToWorld(new THREE.Vector3(0,55,13.6)),new THREE.Vector3(0,-1,0));
      assert.equal(oldTower.intersectObject(root,true).length,0);
    }else if(id!==2351){
      assert.equal(colliders.length,1);
      const [c]=colliders;
      assert.equal(c.cx,root.position.x);assert.equal(c.cz,root.position.z);
      assert.equal(c.rotY,root.rotation.y);
    }
    if(scale===1)console.log(id,{peak,faces});
  }
}
