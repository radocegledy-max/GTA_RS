import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity,BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {addSchoolTracks122} from '../src/engine/schoolTracks122.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const b=new BucketBuilder(),grid=new SpatialCollisionGrid();
assert.deepEqual(addSchoolTracks122(b,dem,grid,[models.find(m=>m.i===1282)]),[]);
assert.equal(b.buckets.size,0);
const both=models.filter(m=>m.i===1286||m.i===3082);
const tree=addSchoolTracks122(b,dem,grid,both);
assert.equal(tree.length,1);
const [x,z,height]=tree[0];
assert.ok(grid.resolve({x:x-.45,z},.12).hit);
assert.ok(!grid.resolve({x:x-.8,z},.12).hit);

const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true});
const mesh=b.buildMeshes({plasterClean:material},false,true).children[0];
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
const hits=(x,z)=>{
  ray.set(new THREE.Vector3(x,20,z),down);
  return ray.intersectObject(mesh).map(h=>h.point.y-dem.heightAt(x,z));
};

// Independent lookups at the exposed zebra stripes, line ends and
// inter-stripe gaps in two GKÚ/NLC HRES tiles. Use pixel-edge coordinates,
// 30 m across each 480 px image. No aerial photographs are bundled.
const refs=[
  [-817,340,[[404,268],[413,274],[424,281],[393,215],[296,332],[287,375],[135,279],[380,289],[414,311],[283,436]],
    [[409,271],[418,278],[95,253]]],
  [-327,661,[[279,299],[279,303],[279,327],[278,376],[278,404],[215,295],[215,331],[246,372],[214,313],[186,238],[58,247],[154,269],[152,349],[137,269]],
    [[278,351],[236,313],[163,237]]]
];
for(const [x0,z0,white,gaps] of refs){
  for(const [u,v] of [...white,...gaps]){
    const r=hits(x0+u/16,z0+v/16);
    assert.ok(r.some(y=>y>.038&&y<.063),[x0,u,v,r]);
    assert.equal(r.some(y=>y>.063&&y<.082),white.some(([a,c])=>a===u&&c===v),[x0,u,v,r]);
  }
}
const {pos,nrm,col}=b.buckets.get('plasterClean');
const area=[0,0],stripes=[0,0];
for(let i=0;i<pos.length;i+=9){
  if(nrm[i+1]!==1)continue;
  const [a,y,c,d,e,f,g,h,j]=pos.slice(i,i+9);
  const k=a< -600?0:1;
  const twice=Math.abs((d-a)*(j-c)-(f-c)*(g-a));
  assert.ok(twice>1e-5);
  if(col[i]<.9)area[k]+=twice/2;
  else {
    stripes[k]++;
    // Check clearance at the centre of every painted triangle over
    // the triangulated pavement, not just at the DEM grid vertices.
    const X=(a+d+g)/3,Z=(c+f+j)/3;
    const rise=(y+e+h)/3-dem.heightAt(X,Z);
    const base=hits(X,Z).find(v=>v<.063);
    assert.ok(rise-base>.006&&rise-base<.035,[X,Z,base,rise]);
  }
}
assert.ok(Math.abs(area[0]-19.16*22.49)<.001);
assert.ok(Math.abs(area[1]-27.9*13.34)<.001);
assert.ok(stripes[0]>210&&stripes[1]>280);

// Integration must not duplicate the large crown or turn the play
// area into a traffic road. Keep the two original school outlines.
const ctx=new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const scene=new THREE.Scene(),before=structuredClone(both);
const result=buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[],waterways:[],railways:[]},dem,mats,[],both);
assert.deepEqual(both.map(m=>m.p),before.map(m=>m.p));
assert.equal(result.trafficPaths.length,0);
const root=result.cityRoot;
const trunks=root.children.find(q=>q.material===mats.treeBark);
const leaves=root.children.find(q=>q.material===mats.treeLeafCard);
const M=new THREE.Matrix4(),trees=[];
for(let i=0;i<trunks.count;i++){
  trunks.getMatrixAt(i,M);
  if(Math.hypot(M.elements[12]-x,M.elements[14]-z)<2.6)trees.push(i);
}
assert.equal(trees.length,1);
const box=new THREE.Box3();
for(let j=trees[0]*8;j<trees[0]*8+8;j++){
  leaves.getMatrixAt(j,M);
  for(let k=0;k<4;k++)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(leaves.geometry.attributes.position,k).applyMatrix4(M));
}
assert.ok(Math.abs(box.max.y-dem.heightAt(x,z)+.15-height)<.005);
assert.ok(Math.abs(box.max.y-before.find(b=>b.i===1286).yg-.14-15.01)<.04);
assert.ok(box.min.y-dem.heightAt(x,z)>2.15);
assert.ok(box.max.x-box.min.x>10&&box.max.z-box.min.z>10);
console.log('Dobšinského. 30 paint samples, two paved courts',area,'m², paint triangles',stripes,'and one measured crown.');
