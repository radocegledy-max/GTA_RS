import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,buildRimavskaSobotaCity, SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import grade from '../src/data/kosicka-pump-ground.json' with {type:'json'};

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const src=get('rimavska-sobota-dem'),osm=get('rimavska-sobota-osm');
const dem=new DemField(src),registration=new DemField(src);
const raw=get('rs-buildings-3d'),bu=get('rs-bu'),scan=get('rs-scan-facades').facades;
const estimates=get('rs-height-estimates');
addOutbuildings(raw,osm.buildings,dem);
assert.ok(dem.kosickaPumpGround);
assert.equal(registration.kosickaPumpGround,undefined);
assert.deepEqual(dem.h,registration.h);
for(const b of raw){
  if(grade.ids.includes(b.i))continue;
  for(const [x,z]of b.p)assert.equal(dem.kosickaPumpGround.delta(x,z),0,b.i);
}
const models=raw.filter(b=>grade.ids.includes(b.i));
assert.equal(models.length,5);
useMeasuredHeights(models,bu,scan,estimates);
const before=structuredClone(models);
useMeasuredHeights(models,bu,scan,estimates);
const close=(actual,want)=>assert.ok(Math.abs(actual-want)<.01,actual+' vs '+want);
const targets={5433:31.6,5151:27.45,5152:30.32};
const grid=new SpatialCollisionGrid(24);
for(const [i,b]of models.entries()){
  const builder=new BucketBuilder(),rings=[],ceilings=[];
  buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){rings.push(p);grid.addPolygon(p)},addCeiling(p,y){ceilings.push([p,y])}});
  assert.equal(b.h,before[i].h);
  const corners=b.p.map(q=>dem.heightAt(...q));
  close(b.y0,Math.min(...corners));
  if(b.c!=='canopy')close(b.yg,corners.reduce((s,v)=>s+v,0)/corners.length);
  assert.ok(Math.max(...corners)-Math.min(...corners)<.25);
  let high=-Infinity;
  for(const {pos} of builder.buckets.values()){
    assert.ok(pos.every(Number.isFinite));
    for(let i=1;i<pos.length;i+=3)high=Math.max(high,pos[i]);
  }
  console.log(b.i,b.h,b.y0,b.yg,high,rings.length,ceilings.length);
  if(b.i===5755){
    assert.equal(rings.length,0);
    assert.ok(builder.buckets.get('grass').idx.length>60);
    continue;
  }
  if(b.i===5359)continue;
  close(high,targets[b.i]);
  if(b.i===5433){
    assert.equal(rings.length,5);
    assert.equal(ceilings.length,12);
    close(ceilings[0][1],29.52);
    for(const [p,h]of ceilings)for(const v of p)assert.ok(h-dem.surfaceAt(...v)>4.4);
  }else assert.deepEqual(rings,[b.p]);
}
const patch=dem.kosickaPumpGround,{x0,z0,step,deltaMm:h}=grade;
const x1=x0+step*(h[0].length-1),z1=z0+step*(h.length-1);
for(let j=0;j<h.length;j++)for(let i=0;i<h[j].length;i++){
  const x=x0+i*step,z=z0+j*step;
  if(j===0||i===0||j===h.length-1||i===h[j].length-1)assert.equal(h[j][i],0);
  assert.ok(Math.abs(dem.heightAt(x,z)-registration.heightAt(x,z)-h[j][i]/1000)<1e-10);
}
let n=0,local=0,st=0,maxGrade=0,cross=0;
const roads=[];
for(const road of osm.roads){
  let touched=false;
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],[u,v]=road.p[i],L=Math.hypot(u-x,v-z);
    if(Math.max(x,u)<x0-6||Math.min(x,u)>x1+6||Math.max(z,v)<z0-6||Math.min(z,v)>z1+6||L===0)continue;
    for(let d=0;d<=L;d+=.2){
      const X=x+d*(u-x)/L,Z=z+d*(v-z)/L;
      if(!patch.replaces(X,Z))continue;
      if(road.t!=='service'){
        for(const offset of [-7,-5,0,5,7]){
          const a=X+offset*(v-z)/L,b=Z-offset*(u-x)/L;
          assert.equal(dem.heightAt(a,b),registration.heightAt(a,b));
          n++;
        }
        continue;
      }
      if(patch.delta(X,Z)===0)continue;
      const at=(d,s)=>dem.heightAt(X+(d*(u-x)+s*(v-z))/L,Z+(d*(v-z)-s*(u-x))/L);
      assert.ok(!grid.contains(X,Z),'blocked service lane at '+X+' '+Z);
      maxGrade=Math.max(maxGrade,Math.abs(at(.2,0)-at(0,0))/.2);
      cross=Math.max(cross,Math.abs(at(0,2.1)-at(0,-2.1))/4.2);
      touched=true;local++;
    }
  }
  if(touched)roads.push(road);
}
assert.equal(roads.length,7);
assert.ok(n>2000&&local>1200);
assert.ok(maxGrade<.10&&cross<.10);
const mats=new Proxy({}, {get(target,key){return target[key]??=new THREE.MeshBasicMaterial({name:key})}});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),{buildings:[],roads},dem,mats);
delete globalThis.document;
let maxCut=Infinity,maxFloat=-Infinity;
cityRoot.traverse(m=>{
  if(m.material!==mats.roadPlain)return;
  const p=m.geometry.attributes.position,idx=m.geometry.index.array;
  for(let j=0;j<idx.length;j+=3){
    const [a,b,c]=idx.subarray(j,j+3);
    for(let i=0;i<=6;i++)for(let k=0;k<=6-i;k++){
      const avg=v=>(i*v(a)+k*v(b)+(6-i-k)*v(c))/6;
      const x=avg(q=>p.getX(q)),z=avg(q=>p.getZ(q)),y=avg(q=>p.getY(q));
      if(!patch.delta(x,z))continue;
      const residual=y-dem.heightAt(x,z);
      maxCut=Math.min(maxCut,residual);maxFloat=Math.max(maxFloat,residual);st++;
    }
  }
});
console.log({n,local,maxGrade,cross,st,maxCut,maxFloat});
assert.ok(st>=100000&&maxCut>.11&&maxFloat<.21);
const geo=cityRoot.children.find(m=>m.material===mats.terrainOrtho).geometry;
const p=geo.attributes.position,uv=geo.attributes.uv,idx=geo.index.array;
let count=0,total=0,maxError=0,maxSlope=0;
for(let j=0;j<idx.length;j+=3){
  const [a,b,c]=idx.subarray(j,j+3);
  const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
  if(!patch.replaces(x,z))continue;
  const y=(p.getY(a)+p.getY(b)+p.getY(c))/3;
  maxError=Math.max(maxError,Math.abs(y-dem.heightAt(x,z)));
  for(const k of [a,b,c]){
    assert.ok(Math.abs(uv.getX(k)-(p.getX(k)+dem.half)/dem.span)<1e-6);
    assert.ok(Math.abs(uv.getY(k)-(dem.half-p.getZ(k))/dem.span)<1e-6);
  }
  const corner=p.getX(a)===p.getX(b)?b:c;
  maxSlope=Math.max(maxSlope,Math.hypot(p.getY(a)-p.getY(corner),p.getY(b)-p.getY(c))/step);
  const area=(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a));
  assert.equal(area,-step*step);
  total-=area/2;
  count++;
}
assert.equal(count,2*(h.length-1)*(h[0].length-1));
assert.equal(total,(x1-x0)*(z1-z0));
assert.ok(maxError<.002);
assert.ok(maxSlope<.40);
console.log({count,maxError,maxSlope});
