// v64: 4050 has two storeys (owner, 2026 ground scan, wall cut-outs): two
// rows of windows, none across the string course. v65 redrew the house on
// its straight plan (house4050_65.js); the two rows must still hold there.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepare} from './nalezy63/prep.mjs';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {bays64,has64} from '../src/engine/windows64.js';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const data=json('../src/data/windows64.json'),house=json('../src/data/house4050_65.json'),old=json('../src/data/wall-openings55.json');
const scan=json('../public/data/rs-scan-facades.json');
const {models,dem}=prepare();
const b=models.find(m=>m.i===4050);
// The v64 entry sat on the toothed plan and is withdrawn; its hook is idle.
assert.equal(data.houses[4050],undefined);
assert.ok(!has64(b));
const cells=[{l:3,r:4,b:5,t:6}];
assert.equal(bays64(b,5,cells,9),cells);
const {lower,upper}=house.window,[cord0,cord1]=house.cordon,crown=house.crown[0];
// One row under the string course, one between it and the crown cornice.
assert.ok(lower[0]>1.5&&lower[1]<cord0-.1);
assert.ok(upper[0]>cord1+.5&&upper[1]<crown-.3);

// The drawn building: every pane is in one of the two rows.
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const grid=new Proxy({},{get:()=>()=>{}});
const rows={lower:0,upper:0},base=b.yg+.14;
const g=buildLoD3Buildings([b],dem,mats,{addTri(){},addPanel(){},addQuad(k,...v){
  if(k!=='sashPane')return;
  const ys=v.slice(0,4).map(p=>p[1]-base),lo=Math.min(...ys),hi=Math.max(...ys);
  const row=lo>lower[0]-.01&&hi<lower[1]+.01?'lower':lo>upper[0]-.01&&hi<upper[1]+.01?'upper':null;
  assert.ok(row,'pane '+lo.toFixed(2)+'–'+hi.toFixed(2));
  rows[row]++;
}},grid,scan);
const count=row=>house.walls.reduce((n,w)=>n+w[row].length,0);
assert.equal(rows.lower,count('lower'));
assert.equal(rows.upper,count('upper'));
// The derived panes of the wall towards the neighbour (wall-openings55) are in the upper row too.
const rear=old.walls[4050][0];
for(const [u,y,w,h] of rear.win)assert.ok(y-h/2-.14>upper[0]-.05&&y+h/2-.14<upper[1]+.05);
const m=new THREE.Matrix4(),p=new THREE.Vector3(),r=new THREE.Quaternion(),s=new THREE.Vector3();
let glass=0;
g.traverse(o=>{
  if(!o.isInstancedMesh||!(o.material?.name??'').startsWith('winGlass'))return;
  for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);m.decompose(p,r,s);
    if(Math.hypot(p.x+667,p.z+332)>16)continue;
    const y=p.y-base;
    assert.ok(y-s.y/2>upper[0]-.05&&y+s.y/2<upper[1]+.05);
    glass++;
  }
});
assert.equal(glass,rear.win.length);
console.log('dom4050 ok',rows,glass);
