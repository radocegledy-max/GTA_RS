import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity} from '../src/engine/city.js';
import {courtCrowns67,courtSpires67,spireCards67} from '../src/engine/courtTrees67.js';
import {DemField} from '../src/engine/dem.js';
import {prepareYard64} from '../src/engine/yard64.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
prepareYard64(models,null,dem);
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const V=THREE.Vector3;
const scene=new THREE.Scene();
const ctx = new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[],waterways:[],railways:[]},dem,mats);
const root=scene.getObjectByName('RS_City_Root');
const trunks=root.children.find(q=>q.material===mats.treeBark);
const leaves=root.children.find(q=>q.material===mats.treeLeafCard);
const M=new THREE.Matrix4(),stems=[];
for(let i=0;i<trunks.count;i++){
  trunks.getMatrixAt(i,M);
  stems.push(new V().setFromMatrixPosition(M));
}
const survey=[
  [2151,20.01],[2151,19.79],[2151,17.6],[2070,14.74],
  [3079,17.08],[3079,14.43],[3079,11.48],[3174,12.3],
  [2473,14.99],[2473,14.03],[2473,14.03],[5434,11.98],
  [2160,10.56],[2160,14.72],
  [1428,12.68],[1503,17.21],[5018,20.16],
  [1448,14.38],[1034,10.97],
  [3046,14.98],[3046,14.02],
  [4637,14.12],[4637,15.88],[1059,18.28],[1061,15.86],[1061,19.86],
  [1828,20.11],[1828,17.91],
  [5043,19.84],[5043,16.16],
  [3086,14.82],[3086,14.18],
  [1608,13.98],[1608,14.78],[1608,16.38],
  [1610,12.59],[1610,11.95],[1610,11.31],[1610,13.07],
  [1282,17.77],
  [3082,12.63],[3082,14.39],[3082,21.59],[3082,12.63],[3082,13.75],[3082,14.23],
  [3174,17.98],[5053,20.77],[1061,24.34],[3046,17.38],[1628,19.58],
  [1286,19.27],[1286,18.31],[1286,16.87],
  [1282,17.45],[1282,20.01],[1282,20.17],[1282,17.29],
  [3082,20.63],[3082,18.71],[3082,18.07]
];
const trees=[...courtCrowns67,...courtSpires67];
assert.equal(trees.length,survey.length);
// No third stem at the former canopy midpoint on Dobšinského.
assert.equal(stems.filter(p=>Math.hypot(p.x+705.5,p.z-347.5)<2.6).length,0);
const linkIndex=stems.findIndex(p=>Math.hypot(p.x+725.50,p.z-375.83)<.001);
assert.ok(linkIndex>=0);
assert.equal(stems.filter(p=>Math.hypot(p.x+725.50,p.z-375.83)<2.6).length,1);
let card=(trunks.count-trees.length)*8;
// Apply the same strict footprint, height and shape checks to the
// existing broadleaf instance reassigned to the missing school tree.
for(const [k,[x,z]] of [...trees,[-725.50,375.83]].entries()){
  const reused=k===trees.length;
  const stemIndex=reused?linkIndex:trunks.count-trees.length+k;
  const broad=reused||k<courtCrowns67.length;
  const [id,top]=reused?[1282,15.37]:survey[k],base=models.find(q=>q.i===id).yg+.14;
  assert.equal(stems.filter(v=>Math.hypot(v.x-x,v.z-z)<2.6).length,1);
  assert.ok(Math.hypot(stems[stemIndex].x-x,stems[stemIndex].z-z)<.001);
  // A canopy may cross a wall, but the bark must stand clear of
  // all footprints, including the corrected outbuilding at 3079.
  for(const {p,i} of models){
    let inside=false;
    for(const [j,[a,c]] of p.entries()){
      const [u,v]=p[(j+1)%p.length];
      if((c>z)!==(v>z)&&x<a+(z-c)*(u-a)/(v-c))inside=!inside;
      const t=Math.max(0,Math.min(1,((x-a)*(u-a)+(z-c)*(v-c))/((a-u)**2+(c-v)**2||1)));
      const d=Math.hypot(a+t*(u-a)-x,c+t*(v-c)-z);
      assert.ok(d>1,[i,id,d].join(' '));
    }
    assert.ok(!inside,[id,i].join(' '));
  }
  const points=[],count=broad?8:spireCards67;
  for(let i=0;i<count;i++){
    leaves.getMatrixAt(reused?8*stemIndex+i:card++,M);
    for(let j=0;j<4;j++)points.push(new V().fromBufferAttribute(leaves.geometry.attributes.position,j).applyMatrix4(M));
  }
  const box=new THREE.Box3().setFromPoints(points);
  assert.ok(Math.abs(box.max.y-base-top)<.095,id+' crown top');
  assert.ok(box.min.y-base>(broad?4.7:.47),id+' crown base');
  const spread=box.getSize(new V());
  assert.ok(spread.x>4.5&&spread.z>5&&spread.x<16&&spread.z<16);
  if(!broad)assert.ok(spread.y>1.98*Math.max(spread.x,spread.z));
  const stemTop=stems[stemIndex].y+(reused?15.76:trees[k][2])*.48;
  assert.ok(box.min.y<stemTop&&stemTop<box.max.y);
}
assert.equal(card,leaves.count);
console.log('Verified',trees.length+1,'crowns, including',courtSpires67.length,'tapering profiles');

// Repositioned garden trees use the same eight cards as before.
for(const [x,z,height] of [[209.599,460.314,5.23],[202.751,460.901,6.99]]){
  const i=stems.findIndex(p=>Math.hypot(p.x-x,p.z-z)<.002);
  assert.ok(i>=0);
  const points=[];
  for(let j=8*i;j<8*i+8;j++){
    leaves.getMatrixAt(j,M);
    for(let k=0;k<4;k++)points.push(new V().fromBufferAttribute(leaves.geometry.attributes.position,k).applyMatrix4(M));
  }
  const box=new THREE.Box3().setFromPoints(points);
  assert.ok(Math.abs(box.max.y-models.find(b=>b.i===2775).yg-.14-height)<.01);
}
