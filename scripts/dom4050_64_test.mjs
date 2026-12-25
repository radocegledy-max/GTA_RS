// v64: 4050 has two storeys (owner, 2026 ground scan, wall cut-outs): two
// rows of windows instead of three, none across the string course.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepare} from './nalezy63/prep.mjs';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {bays64,has64} from '../src/engine/windows64.js';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const data=json('../src/data/windows64.json'),clad=json('../src/data/facades63.json'),old=json('../src/data/wall-openings55.json');
const scan=json('../public/data/rs-scan-facades.json'),ads=json('../public/data/rs-ad-surfaces90.json');
const {models,dem}=prepare();
const b=models.find(m=>m.i===4050),q=data.houses[4050];
assert.ok(has64(b)&&b.p.length===q.n);
assert.ok(q.src.length>100);
const [cord,crown]=clad.boards[4050].bands;
const {lower,upper}=q.rows;
// One row under the string course, one between it and the crown cornice.
assert.ok(lower[0]>1.5&&lower[1]<cord[0]-.1);
assert.ok(upper[0]>cord[1]+.5&&upper[1]<crown[0]-.3);
assert.deepEqual(Object.keys(q.rows),['lower','upper']);
const len=i=>{const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];return Math.hypot(a-x,c-z);};
let verified=0;
for(const [i,e] of Object.entries(q.edges)){
  assert.ok(e.src.length>20,i);
  assert.equal(!!e.unverified,e.src.startsWith('NEOVERENÉ'),i);
  for(const row of ['lower','upper'])for(const u of e[row]??[])assert.ok(u-q.w/2>.08&&u+q.w/2<len(+i)-.08,i+' '+row);
  if(!e.unverified)verified+=(e.upper??[]).length;
}
// Street wall (edges 1–13): five in the upper row, as the scan counts.
const street=[1,3,5,7,9,11,13].flatMap(i=>q.edges[i]?.upper??[]);
assert.equal(street.length,5);
assert.equal(verified,7);
// The hook: windows replaced, the door kept, nothing on an unlisted wall.
const door={l:1,r:2,b:0,t:2.1,kind:'entrance'},win={l:3,r:4,b:5,t:6};
assert.deepEqual(bays64(b,5,[win],len(5)),[]);
assert.deepEqual(bays64(b,5,[door,win],len(5)),[door]);
const nine=bays64(b,9,[{l:1,r:1.96,b:-.1,t:2.1,kind:'entrance'},win],len(9));
assert.equal(nine.length,2);
assert.ok(nine[1].b===upper[0]&&nine[1].t===upper[1]);
assert.equal(bays64(b,3,null,len(3)),null);
const other=models.find(m=>m.i===4190),cells=[win];
assert.equal(bays64(other,1,cells,9),cells);
assert.equal(bays64({...b,p:b.p.map(([x,z])=>[x+1,z])},3,cells,2),cells);

// The drawn building: every pane is in one of the two rows.
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const grid=new Proxy({},{get:()=>()=>{}});
let holes=0;
const g=buildLoD3Buildings([b],dem,mats,{addQuad(){},addTri(){},addPanel(k,p){if(k==='boards63')holes+=(p.length-4)/4;}},grid,scan);
const m=new THREE.Matrix4(),p=new THREE.Vector3(),r=new THREE.Quaternion(),s=new THREE.Vector3();
const rows={lower:0,upper:0};
let doors=0;
g.traverse(o=>{
  if(!o.isInstancedMesh)return;
  const name=o.material?.name??'';
  for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);m.decompose(p,r,s);
    if(Math.hypot(p.x+667,p.z+332)>16)continue;
    if(name==='shopDoorArch')doors++;
    if(!name.startsWith('winGlass'))continue;
    const y=p.y-b.yg-.14,lo=y-s.y/2,hi=y+s.y/2;
    const row=Object.entries(q.rows).find(([,[a,c]])=>lo>a-.05&&hi<c+.05);
    assert.ok(row,'pane '+lo.toFixed(2)+'–'+hi.toFixed(2));
    assert.ok(hi<cord[0]||lo>cord[1]);
    rows[row[0]]++;
  }
});
const count=row=>Object.values(q.edges).reduce((n,e)=>n+(e[row]?.length??0),0);
// Edge 15 is a party wall in the plan; its four panes come from wall-openings55.
const rear=old.walls[4050][0];
assert.equal(rear.e,15);
for(const [u,y,w,h] of rear.win)assert.ok(y-h/2-.14>upper[0]-.05&&y+h/2-.14<upper[1]+.05);
assert.equal(rows.lower,count('lower'));
assert.equal(rows.upper,count('upper')+rear.win.length);
assert.equal(doors,1);
// The cladding of v63 is still on the 26 walls.
assert.ok(holes>=count('lower')+count('upper')-6);
// No advertising surface on this house.
for(const ad of ads)assert.ok(!b.p.some(([x,z])=>Math.hypot(ad.x-x,ad.z-z)<3),ad.id);
console.log('dom4050 ok',rows);
