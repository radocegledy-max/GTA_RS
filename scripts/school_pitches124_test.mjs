import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity,BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {renderSportsPitch90} from '../src/engine/sportsCourts90.js';
import {schoolWire124Material} from '../src/engine/materials.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const osm=read('rimavska-sobota-osm'),models=read('rs-buildings-3d');
const sites=[
  [7,-714.319,146.352,-43.238,-22.35,22.35,-11.94,11.94,-1,4],
  [115,-739.237,1011.143,21.869,-18.10,18.05,-10.14,9.91,1,3.4],
  [118,-1594.438,-9.826,-47.492,-16.83,17.67,-9.05,8.17,1,3.7],
  [140,-25.589,619.429,32.31,-20.22,19.73,-10.02,10.02,-1,4],
  [142,10.994,158.703,26.55,-16.72,16.28,-9.28,8.92,-1,4.07],
  [144,477.939,111.633,35.801,-20.30,19.78,-10.22,9.82,1,4.16],
  [173,-206.031,-521.912,-51.616,-21.51,21.51,-11.31,11.31,-1,3.7]
];
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true});
const wire=schoolWire124Material();
const alpha=wire.map.image.data.filter((_,index)=>index%4===3);
assert.equal(alpha.filter(k=>k===255).length,1984);
assert.ok(wire.alphaTest>.2&&wire.side===THREE.DoubleSide&&wire.map.generateMipmaps);
let totalArea=0,totalChecks=0;
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
for(const [id,x,z,a,l,r,b,t,gate,height] of sites){
  const pk=osm.parks[id],before=structuredClone(pk);
  const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
  assert.ok(renderSportsPitch90(pk,pk.p,builder,dem,null,grid));
  assert.deepEqual(pk,before);
  const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
  const p=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
  const hit=(u,v)=>grid.contains(...p(u,v));
  assert.ok(hit(0,b)&&hit(0,t)&&hit(l,3)&&hit(r,-3));
  assert.ok(!hit(l+3.26,gate>0?t:b)&&!hit(0,0));
  const mesh=builder.buildMeshes({plasterClean:material,schoolWire124:wire},false,true);
  const hits=(X,Z)=>{
    ray.set(new THREE.Vector3(X,30,Z),down);
    return ray.intersectObject(mesh,true).map(m=>m.point.y-dem.heightAt(X,Z));
  };
  const [X,Z]=p(.1,t);
  const fenceAt=h=>{
    ray.set(new THREE.Vector3(X+s*.35,dem.heightAt(X,Z)+h,Z-c*.35),new THREE.Vector3(-s,0,c));
    return ray.intersectObject(mesh,true).some(hit=>Math.abs(hit.distance-.35)<.004);
  };
  assert.ok(fenceAt(height+.03)&&!fenceAt(height+.104),[id,height]);
  const {pos,nrm,col}=builder.buckets.get('plasterClean');
  const paint=new Set([.934,.481]);
  let area=0,painted=0;
  for(let i=0;i<pos.length;i+=9){
    if(nrm[i+1]!==1)continue;
    const [a,y,c,d,e,f,g,h,j]=pos.slice(i,i+9);
    const twice=Math.abs((d-a)*(j-c)-(f-c)*(g-a));
    assert.ok(twice>1e-6);
    const X=(a+d+g)/3,Z=(c+f+j)/3;
    const rise=(y+e+h)/3-dem.heightAt(X,Z);
    if(Math.abs(rise-.051)<.012)area+=twice*.5;
    if(!paint.has(col[i])||rise>1)continue;
    const back=hits(X,Z).find(q=>Math.abs(q-.051)<.012);
    assert.ok(rise-back>.004&&rise-back<.042,[id,X,Z,back,rise]);
    painted++;
  }
  assert.ok(Math.abs(area-(r-l)*(t-b))<.04,[id,area,(r-l)*(t-b)]);
  assert.ok(painted>65);
  totalArea+=area;
  totalChecks+=painted;
}
const ctx=new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const scene=new THREE.Scene(),parks=sites.map(([id])=>osm.parks[id]);
const {cityRoot,colliderGrid}=buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks,waterways:[],railways:[]},dem,mats);
let nets=0;
cityRoot.traverse(m=>{assert.notEqual(m.material,mats.parkLawn);if(m.material===mats.schoolWire124)nets++;});
assert.equal(nets,1);
const trees=cityRoot.children.find(m=>m.material===mats.treeBark),M=new THREE.Matrix4();
const centers=[];
for(let i=0;i<trees.count;i++){
  trees.getMatrixAt(i,M);
  const X=M.elements[12],Z=M.elements[14];
  centers.push([X,Z]);
  for(const [id,x,z,a,l,r,b,t] of sites){
    const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
    const u=(X-x)*c+(Z-z)*s,v=(Z-z)*c-(X-x)*s;
    assert.ok(u<l-.2||u>r+.2||v<b-.2||v>t+.2,[id,X,Z,u,v]);
  }
}
for(const [x,z] of [[-704.75,159.66],[-699.58,154.66],[-689.25,145.5],[-5.39,164.54],[-12.64,166.29],[36,153]]){
  assert.equal(centers.filter(([a,b])=>Math.hypot(a-x,b-z)<2.6).length,1);
  assert.ok(!colliderGrid.contains(x,z));
  for(const {p} of models){
    let inside=false;
    for(const [j,[a,c]] of p.entries()){
      const [u,v]=p[(j+1)%p.length];
      if((c>z)!==(v>z)&&x<a+(z-c)*(u-a)/(v-c))inside=!inside;
    }
    assert.ok(!inside);
  }
}
console.log('7 pitches',totalArea.toFixed(2),'m² and',totalChecks,'marked triangles checked on surveyed terrain. One shared mesh bucket.');
