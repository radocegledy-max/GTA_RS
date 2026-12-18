import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {clinicHousing62} from '../src/engine/clinic62.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const atlas=read('rs-scan-facades'),mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2405),before=structuredClone(b),base=b.yg+.14;
assert.ok(atlas.facades['2405_22']);
assert.equal(b.h,15.93);
assert.equal(b.surveyRidge,17.58);
for(const edits of [{i:2406},{zbgis:true},{p:b.p.map(([x,z])=>[x+1,z])},{roof54:null}]){
  clinicHousing62({...b,...edits},base+b.h,{addQuad(){assert.fail('stale housing');}});
}
const close=(v,w)=>assert.ok(Math.abs(v-w)<.001,v+' vs '+w);
const signature=(key,...p)=>key+p.flat().map(n=>n.toFixed(5)).join(',');
const [x,z]=b.p[22],[a,c]=b.p[23],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
const outline=b.p.map(([x,z])=>new THREE.Vector2(x,z));
const contains=([x,,z])=>{
  let inside=false;
  for(const [i,p] of outline.entries()){
    const q=outline[(i+1)%outline.length];
    if((p.y>z)!==(q.y>z)&&x<(q.x-p.x)*(z-p.y)/(q.y-p.y)+p.x)inside=!inside;
  }
  return inside;
};
let bodyPeak=-Infinity;
for(const shift of [0,.5,-.4]){
  const missing=new Set(),masts=[],tiles=[];
  let on=false,peak=-Infinity;
  clinicHousing62(b,base+b.h+shift,{
    antennaPass(v){assert.notEqual(v,on);on=v;},
    addQuad(k,a,c,d,e){
      const ps=[a,c,d,e];
      assert.ok(ps.flat().every(Number.isFinite));
      assert.ok(ps.every(contains),'outside footprint '+ps);
      if(!on)peak=Math.max(peak,...ps.map(p=>p[1]-base-shift));
      else {assert.equal(k,'anthraciteMetal');masts.push(ps);}
      if(!shift)missing.add(signature(k,...ps));
    }
  });
  assert.equal(on,false);
  close(peak,20.48);
  for(const [index,u,v,tip] of [[4,22.8,9.15,32.32],[22,24.24,9.11,30.72]]){
    const ps=masts[index],X=ps.reduce((s,p)=>s+p[0]/4,0),Z=ps.reduce((s,p)=>s+p[2]/4,0);
    close((X-x)*dx+(Z-z)*dz,u);close((X-x)*dz-(Z-z)*dx,v);
    close(ps[0][1]-base-shift,tip);
  }
  if(shift)continue;
  let collision=0,mastPasses=0;
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(v){assert.notEqual(v,on);on=v;if(v)mastPasses++;},
    addQuad(m,a,c,d,e){
      missing.delete(signature(m,a,c,d,e));
      if(!on)bodyPeak=Math.max(bodyPeak,...[a,c,d,e].map(p=>p[1]-base));
    },
    addTri(k,a,c,d){
      if(k.toLowerCase().includes('roof'))tiles.push([a,c,d].map(p=>new THREE.Vector3(...p)));
      bodyPeak=Math.max(bodyPeak,...[a,c,d].map(p=>p[1]-base));
    },
    addPanel(){}
  },{addPolygon(p){assert.deepEqual(p,b.p);collision++;}},atlas);
  assert.equal(collision,1);
  assert.equal(mastPasses,1);
  assert.equal(missing.size,0,[...missing][0]);
  assert.equal(on,false);
  close(bodyPeak,20.48);
  for(const i of [4,22]){
    const [x,t,z]=masts[i][0],foot=masts[i+1][0][1];
    const ray=new THREE.Ray(new THREE.Vector3(x,t,z),new THREE.Vector3(0,-1,0));
    const hits=tiles.map(q=>ray.intersectTriangle(...q,false,new THREE.Vector3())).filter(Boolean);
    assert.ok(hits.some(p=>p.y>=foot&&p.y<t));
  }
}
assert.deepEqual(b,before);
console.log({building:b.i,roof:b.surveyRidge,housing:+bodyPeak.toFixed(2),mastTips:[32.32,30.72]});
