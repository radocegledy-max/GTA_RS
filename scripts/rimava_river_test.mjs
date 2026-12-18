// node scripts/rimava_river_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildRimava} from '../src/engine/rimavaRiver.js';
import {DemField} from '../src/engine/dem.js';

const data=name=>JSON.parse(readFileSync(new URL('../public/data/rimavska-sobota-'+name+'.json',import.meta.url)));
const dem=new DemField(data('dem'));
const path=data('osm').waterways.find(w=>w.t==='river'&&w.n==='Rimava').p;
assert.deepEqual(path[0],[-3026.4,-3930.8]);
const mats={},rows=new Map();
let water=0,banks=0,min=Infinity,flipped=0,under=0;
function sample(a,b,c){
  const area=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]);
  if(area>=0)flipped++;
  const [x,y,z]=a.map((v,i)=>(v+b[i]+c[i])/3);
  const step=15.75,u=Math.floor(x/step)*step,v=Math.floor(z/step)*step;
  const dx=(x-u)/step,dz=(z-v)/step;
  const h=dem.heightAt(u,v)*(1-Math.max(dx,dz))+dem.heightAt(u+step,v+step)*Math.min(dx,dz)
    +Math.abs(dx-dz)*(dx>dz?dem.heightAt(u+step,v):dem.heightAt(u,v+step));
  min=Math.min(min,y-h);
  if(y<h)under++;
}
buildRimava(path,dem,mats,{
  addQuad(key,a,b,c,d,uv0,uv1,uv2,uv3){
    assert.ok([a,b,c,d,uv0,uv1,uv2,uv3].flat().every(Number.isFinite));
    if(key==='rimavaBank'){banks++;return;}
    assert.equal(key,'rimavaFlow');
    water++;
    sample(a,b,c);sample(a,c,d);
    for(const [point,[t,s]] of [[a,uv0],[b,uv1],[c,uv2],[d,uv3]]){
      if(!rows.has(s))rows.set(s,new Map());
      const row=rows.get(s);
      if(row.has(t))assert.deepEqual(point,row.get(t));
      row.set(t,point);
    }
  }
});
function width(s){
  const row=rows.get(s),a=row.get(0),b=row.get(1);
  return Math.hypot(a[0]-b[0],a[2]-b[2]);
}
assert.ok(Math.abs(width(4400)-19.5)<.1);
assert.ok(width(6500)<10);
assert.ok(width(5242.5)<width(5210)-3);
assert.equal(banks,water);
assert.ok(rows.size>2400);
const shader={...THREE.ShaderLib.standard,uniforms:{}};
mats.rimavaFlow.onBeforeCompile(shader);
assert.equal(shader.uniforms.riverTime,mats.rimavaFlow.userData.time);
assert.ok(shader.vertexShader.includes('riverCoord=uv'));
assert.ok(shader.fragmentShader.includes('mat3(viewMatrix)*vec3(drift.x'));
console.log({water,banks,min,flipped,under,sections:rows.size});
assert.equal(flipped,0);
assert.equal(under,0);
