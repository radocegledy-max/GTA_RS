// node scripts/catholic_church_test.mjs
// Residuals describe the registered survey used for fitting, not a holdout.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCatholicChurch,churchTips} from '../src/engine/landmarks.js';
import {catholicParts,catholicPlan,catholicSlopes,CATHOLIC_TIP} from '../src/engine/catholicChurch.js';
import {DemField} from '../src/engine/dem.js';
const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
const dem=new DemField(JSON.parse(read('data/rimavska-sobota-dem.json')));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const church=createCatholicChurch(dem,mats);
assert.equal(churchTips[2165],45.05);
assert.equal(catholicPlan.length,16);
assert.equal(catholicParts.length,5);
for(const [g,h] of [[church,CATHOLIC_TIP],[createCatholicChurch(dem,{},37),37]]){
  const high=new THREE.Box3().setFromObject(g,true).max.y;
  assert.ok(Math.abs(high-g.position.y-h)<.00001);
  assert.ok(g.children.length<25);
  for(const obj of g.children)for(const attr of Object.values(obj.geometry.attributes))
    assert.ok(attr.array.every(Number.isFinite));
  for(const [x,z,hw,hd] of catholicParts){
    assert.ok(g.children.some(o=>o.geometry.type==='BoxGeometry' &&
      Math.abs(o.position.x-x)<.001 && Math.abs(o.position.z-z)<.001 &&
      Math.abs(o.geometry.parameters.width*.5-hw)<.001 &&
      Math.abs(o.geometry.parameters.depth*.5-hd)<.001));
  }
}
const triangles=[];
for(const p of catholicSlopes)for(let i=2;i<p.length;i++){
  const [a,b,c]=[p[0],p[i-1],p[i]];
  const ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-a[0],vz=c[1]-a[1],det=ux*vz-uz*vx;
  triangles.push((x,z)=>{
    const u=((x-a[0])*vz-(z-a[1])*vx)/det,v=(ux*(z-a[1])-uz*(x-a[0]))/det;
    return u>=0 && v>=0 && u+v<=1 ? a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]):-Infinity;
  });
}
const {file,origin,step,stride}=JSON.parse(read('airborne/index.json'));
const raw=gunzipSync(read('airborne/'+file));
let top=-Infinity;
const loss=[],finial=[];
for(let j=0;j<raw.length;j+=stride){
  if(raw[j+6]===2)continue;
  const X=origin[0]+raw.readUInt16LE(j)*step,Z=origin[2]+raw.readUInt16LE(j+4)*step;
  if(X< -344 || X> -294 || Z< -127 || Z> -86)continue;
  const Y=origin[1]+raw.readUInt16LE(j+2)*step;
  const p=church.worldToLocal(new THREE.Vector3(X,Y,Z));
  const x=p.x,v=15-p.z,h=p.y;
  if(Math.abs(x)<4 && Math.abs(v)<4) {
    top=Math.max(top,h);
    if(h>41.35 && h<42.52)finial.push(Math.hypot(x+.23,v-.25));
  }
  if(v<4.2)continue;
  const expected=Math.max(...triangles.map(t=>t(x,v)));
  if(Number.isFinite(expected))loss.push(Math.abs(h-expected));
}
loss.sort((a,b)=>a-b);
const median=loss[Math.floor(.5*loss.length)],p90=loss[Math.floor(.9*loss.length)];
console.log({roofPoints:loss.length,median,p90,top,finial:finial.length});
assert.ok(Math.abs(top-CATHOLIC_TIP)<.03);
assert.ok(finial.length>=10 && Math.max(...finial)<.65);
assert.ok(loss.length>9000 && median<.21 && p90<.67);
