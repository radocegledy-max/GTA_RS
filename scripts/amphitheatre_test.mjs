import assert from 'node:assert/strict';
import fs from 'node:fs';
import {amphitheatreTrees,prepareAmphitheatre,renderAmphitheatre} from '../src/engine/amphitheatre.js';
const source=JSON.parse(fs.readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const ids=[4001,4003,4014,4028,4031,4034];
const group=source.filter(b=>ids.includes(b.i));
const before=structuredClone(group);
prepareAmphitheatre(group);
const once=structuredClone(group);
prepareAmphitheatre(group);
assert.deepEqual(once,group);
assert.equal(group.length,6);
assert.equal(renderAmphitheatre({i:4002}),false);
assert.ok(amphitheatreTrees.every(([x,z,h])=>x<-1430&&z<-238&&h>6));
let faces=0;
function render(b){
  let low=Infinity,top=-Infinity;
  const polygons=[],screen=[];
  const base=b.yg+.14;
  const add=(key,pts,uv,n,tint)=>{
    assert.ok([...pts,...uv,n,tint??[1,1,1]].flat().every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
    const [a,c,d]=pts;
    const [u,v,w]=a.map((x,k)=>x-c[k]),[l,m,o]=d.map((x,k)=>x-c[k]);
    assert.ok(Math.hypot(v*o-w*m,w*l-u*o,u*m-v*l)>1e-7,'zero area');
    for(const [x,y,z] of pts){
      assert.ok(x>-1580&&x<-1450&&z>-376&&z<-240);
      low=Math.min(low,y-base);top=Math.max(top,y-base);
    }
    if(key==='testScreen')screen.push(uv);
    faces++;
  };
  const builder={
    addTri(k,a,b,c,u,v,w,n,rgb){add(k,[a,b,c],[u,v,w],n,rgb);},
    addQuad(k,a,b,c,d,u,v,w,q,n,rgb){add(k,[a,b,c,d],[u,v,w,q],n,rgb);}
  };
  const grid={addPolygon(r){
    assert.ok(r.length>=3&&r.flat().every(Number.isFinite));
    polygons.push(r);
  }};
  assert.equal(renderAmphitheatre(b,builder,base,grid),true);
  assert.ok(low<0);
  assert.ok(polygons.length>=1);
  if(b.i===4003){
    assert.equal(polygons.length,12,'stage and individual stepped sectors');
    assert.ok(Math.abs(top-b.h)<1e-6);
    assert.ok(polygons.some(p=>p.length>45));
    if(b.projectionMaterial){
      assert.equal(screen.length,24);
      for(const [i,uv] of screen.entries()){
        const l=i/24,r=(i+1)/24;
        assert.deepEqual(uv,[[l,0],[r,0],[r,1],[l,1]]);
      }
    }else assert.equal(screen.length,0);
  }
  return top;
}
for(const [i,b] of group.entries()){
  assert.deepEqual(b.p,before[i].p);
  assert.equal(b.rf.m,'flat');
  console.log(b.i,'height',render(b).toFixed(2));
}
const directCount=faces;
console.log(faces,'faces');
render({...group.find(o=>o.i===4003),projectionMaterial:'testScreen'});

// Exercise the shared builder, including the Blender export path with no
// browser globals. Exactly the same faces must be produced on this pass.
const {buildLoD3Buildings}=await import('../src/engine/buildings3d.js');
let integrated=0,colliders=0;
buildLoD3Buildings(group,null,{},{
  addTri(){integrated++;},addQuad(){integrated++;}
},{addPolygon(){colliders++;}});
assert.equal(colliders,17);
assert.equal(integrated,directCount);
