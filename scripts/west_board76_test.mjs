import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {localFacade47} from '../src/engine/retail47.js';
import {DemField} from '../src/engine/dem.js';
import {createTourBoards} from '../src/engine/adstudio.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===5847),dem=new DemField(get('rimavska-sobota-dem'));
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const f=localFacade47(b,0,null,b.yg+.14);
globalThis.Image=class Image{};
globalThis.document={createElement(type){
  assert.equal(type,'canvas');
  return {getContext(){return {
    createLinearGradient:()=>({addColorStop(){}}),measureText:()=>({width:700}),
    beginPath(){},lineTo(){},stroke(){},fill(){},arc(){},save(){},restore(){},translate(){},scale(){},
    fillRect(){},strokeRect(){},fillText(){}
  };}};
}};
const scene=new THREE.Scene(),tour=createTourBoards({scene,dem,repaint(){}});
try{
  await tour.ready;
  let mesh;scene.traverse(o=>{if(o.userData?.adSlotId==='rs_5847_12_1')mesh=o;});
  assert.ok(mesh?.userData.vacant);
  const grp=mesh.parent,[x,z]=f.at(14.07,-11.575);
  close(x,grp.position.x);close(z,grp.position.z);close(grp.position.y,b.yg+.14+3.42);
  close(Math.sin(grp.rotation.y),-f.n[0]);close(Math.cos(grp.rotation.y),-f.n[2]);
  const frame=grp.children.find(o=>o.geometry?.type==='BoxGeometry');
  const {width:w,height:h}=frame.geometry.parameters;
  close(w,2.93);close(h,.84);
  assert.ok(3.42+h/2<3.90&&3.42-h/2>2.87);
  console.log({id:'rs_5847_12_1',w,h,x,z});
}finally{
  tour.dispose();delete globalThis.document;delete globalThis.Image;
}
