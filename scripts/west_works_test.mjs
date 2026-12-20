import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import grade from '../src/data/west-works-ground.json' with {type:'json'};

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const src=get('rimavska-sobota-dem'),osm=get('rimavska-sobota-osm');
const dem=new DemField(src),registration=new DemField(src);
const raw=get('rs-buildings-3d'),bu=get('rs-bu'),scan=get('rs-scan-facades').facades;
const estimates=get('rs-height-estimates');
addOutbuildings(raw,osm.buildings,dem);
assert.ok(dem.westWorksGround);
assert.equal(registration.westWorksGround,undefined);
assert.deepEqual(dem.h,registration.h);
for(const b of raw){
  if(grade.ids.includes(b.i))continue;
  for(const [x,z]of b.p)assert.equal(dem.westWorksGround.delta(x,z),0,b.i);
}
const models=raw.filter(b=>grade.ids.includes(b.i));
assert.equal(models.length,6);
useMeasuredHeights(models,bu,scan,estimates);
const before=structuredClone(models);
useMeasuredHeights(models,bu,scan,estimates);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0)/2);
const close=(actual,want)=>assert.ok(Math.abs(actual-want)<.01,actual+' vs '+want);
const targets={3991:7.25,3958:4.39,3975:4.39,3940:5.27};
for(const [i,b]of models.entries()){
  const builder=new BucketBuilder(),rings=[],ceilings=[];
  buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){rings.push(p)},addCeiling(p,y){ceilings.push([p,y])}});
  assert.equal(b.h,before[i].h);
  const corners=b.p.map(q=>dem.heightAt(...q));
  close(b.y0,Math.min(...corners));
  close(b.yg,corners.reduce((s,v)=>s+v,0)/corners.length);
  if(!targets[b.i]){
    assert.equal(rings.length,0);
    const lot=builder.buckets.get('roadPlain');
    assert.ok(lot?.idx.length>60);
    for(let i=0;i<lot.pos.length;i+=9){
      const [x,y,z]=[0,1,2].map(j=>(lot.pos[i+j]+lot.pos[i+3+j]+lot.pos[i+6+j])/3);
      assert.ok(Math.abs(y-dem.surfaceAt(x,z))<.055);
    }
    continue;
  }
  assert.equal(rings.length,1);
  assert.equal(b.estimate.source,'scan');
  assert.equal(b.c,'industrial');
  if(b.i===3975||b.i===3940)assert.deepEqual(osm.buildings[b.i].p,b.p);
  assert.ok(Math.max(...corners)-Math.min(...corners)<.45);
  const {pos,nrm}=builder.buckets.get('plasterClean');
  assert.ok(pos.every(Number.isFinite));
  let covered=0,peak=-Infinity;
  for(let j=0;j<pos.length;j+=9){
    if(nrm[j+1]<.5)continue;
    peak=Math.max(peak,pos[j+1],pos[j+4],pos[j+7]);
    if(pos[j+1]===7.25&&pos[j+4]===7.25&&pos[j+7]===7.25)continue;
    covered+=area([j,j+3,j+6].map(k=>[pos[k],pos[k+2]]));
  }
  close(covered,area(b.p));
  close(peak,targets[b.i]);
  if(b.i===3940){
    assert.equal(ceilings.length,1);
    close(area(ceilings[0][0])+area(rings[0]),area(b.p));
  }else assert.deepEqual(rings,[b.p]);
}
const patch=dem.westWorksGround,{x0,z0,step,deltaMm:h}=grade;
const x1=x0+step*(h[0].length-1),z1=z0+step*(h.length-1);
for(let j=0;j<h.length;j++)for(let i=0;i<h[j].length;i++){
  const x=x0+i*step,z=z0+j*step;
  if(j===0||i===0||j===h.length-1||i===h[j].length-1)assert.equal(h[j][i],0);
  assert.ok(Math.abs(dem.heightAt(x,z)-registration.heightAt(x,z)-h[j][i]/1000)<1e-10);
}
let n=0;
const map=get('rs-city-map');
for(const road of [...map.roads,...map.walks,...osm.cycleways])for(let i=1;i<road.p.length;i++){
  const [x,z]=road.p[i-1],[u,v]=road.p[i],L=Math.hypot(u-x,v-z);
  if(Math.max(x,u)<x0-6||Math.min(x,u)>x1+6||Math.max(z,v)<z0-6||Math.min(z,v)>z1+6||L===0)continue;
  for(let d=0;d<=L;d+=.5)for(const offset of [-5,0,5]){
    const a=x+(d*(u-x)+offset*(v-z))/L,b=z+(d*(v-z)-offset*(u-x))/L;
    if(!patch.replaces(a,b))continue;
    assert.equal(dem.heightAt(a,b),registration.heightAt(a,b));
    n++;
  }
}
assert.ok(n>200);
const mats=new Proxy({}, {get(target,key){return target[key]??=new THREE.MeshBasicMaterial({name:key})}});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),{buildings:[],roads:[]},dem,mats);
delete globalThis.document;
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
assert.ok(maxSlope<.272);
console.log('L. Svobodu · four roofs and two yards, '+count+' terrain triangles, '+n+' unchanged route samples, maximum slope '+maxSlope.toFixed(4));
