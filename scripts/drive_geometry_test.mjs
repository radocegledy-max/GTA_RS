import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BucketBuilder} from '../src/engine/city.js';
import {partitionDriveGeometry,sectorMeshes} from '../src/engine/driveGeometry.js';

test('Driving sectors share all original vertices, preserve shadows and bound every triangle including long spans',()=>{
  const b=new BucketBuilder();
  for(let i=0;i<35000;i++){
    const x=(i%7-3)*500, z=(i%9-4)*500;
    b.addTri('face',[x,1,z],[x,1,z+2],[x+(i===114?510:1),2,z],
      [0,0],[0,1],[1,0],[0,1,0],[.3,.6,.7]);
  }
  const mat=new THREE.MeshStandardMaterial();
  const city=new THREE.Group(), group=b.buildMeshes({face:mat});
  city.add(group);
  const source=group.children[0];
  const g=source.geometry;
  mat.transparent=true;
  assert.equal(sectorMeshes(source),undefined);
  mat.transparent=false;
  partitionDriveGeometry(city);
  const parts=group.children[0].children;
  assert.equal(parts.length,63);
  const seen=new Set(), vertex=new THREE.Vector3();
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.PerspectiveCamera(54,1,.1,2200).projectionMatrix);
  let visible=0;
  for(const m of parts){
    const {index,attributes,boundingBox,drawRange:{start,count}}=m.geometry;
    assert.equal(index,parts[0].geometry.index);
    assert.ok(m.material===mat && m.castShadow && m.receiveShadow);
    for(const k of Object.keys(g.attributes))assert.equal(attributes[k],g.attributes[k]);
    if(frustum.intersectsObject(m))visible+=count;
    for(let j=start;j<start+count;j++){
      const id=index.array[j];
      assert.equal(id%3,j%3);
      if(j%3)assert.equal(id,index.array[j-1]+1);
      seen.add(id);
      assert.ok(boundingBox.containsPoint(vertex.fromBufferAttribute(attributes.position,id)));
    }
  }
  assert.equal(seen.size,g.index.count);
  assert.ok(visible>0 && visible<.4*g.index.count);
});
