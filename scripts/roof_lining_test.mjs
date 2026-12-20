import assert from 'node:assert/strict';
import {Color} from 'three';
import {BucketBuilder} from '../src/engine/city.js';
import {roofLiningMaterial} from '../src/engine/materials.js';
import records from '../src/data/outer-halls.json' with {type:'json'};

const red=records.find(r=>r.i===6574).tones[0];
assert.equal(red,'#c28d80');
const builder=new BucketBuilder();
const p=[[0,0,0],[0,0,1],[1,0,1]],uv=[[0,0],[0,1],[1,1]],n=[0,1,0];
builder.addTri('roofSoffit',...p,...uv,n,new Color(red).toArray());
builder.addTri('roofSoffit',...p,...uv,n);
builder.addPanel('roofSoffit',p,uv,[0,1,2],n,null);
builder.addTri('other',...p,...uv,n);
assert.equal(builder.buckets.get('other').hasCol,false);
const group=builder.buildMeshes({roofSoffit:roofLiningMaterial()});
assert.equal(group.children.length,1);
const [{geometry,material}]=group.children;
assert.equal(material.vertexColors,true);
const colors=geometry.getAttribute('color');
assert.equal(colors.count,9);
for(let i=0;i<colors.count;i++){
  const paint=new Color().fromBufferAttribute(colors,i).multiply(material.color);
  assert.equal(paint.getHexString(),i<3?'c28d80':'d9d3c7');
}
