import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareService64,renderService64} from '../src/engine/service64.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>[2474,2475,2476,2477,2478,2479].includes(b.i)));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const blocks=models.filter(b=>b.service64);
assert.deepEqual(blocks.map(b=>b.i).sort(),[2474,2475,2476,2477,2478,2479]);
const copy=structuredClone(blocks);prepareService64(blocks);
assert.deepEqual(blocks,copy);
const peaks={2474:6.16,2475:7.36,2476:6.16,2477:7.98,2478:5.57,2479:6};
for(const b of blocks){
  const old=before.find(g=>g.i===b.i);
  for(const k of ['p','f','i','yg','y0','c','zbgis'])assert.deepEqual(old[k],b[k]);
  for(const other of [{h:4},{ho:[b.p]},{p:b.p.slice(1)},{f:[1,1,1,1]}])
    assert.equal(renderService64({...b,...other},null,b.yg+.14),false);
  let high=-Infinity,total=0,circles=0,glazing=0,collisions=0;
  const windows=[];
  const measure=(key,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]));
    if(key.includes('roof'))total+=area(p.map(([x,,z])=>[x,z]));
    if(key==='winGlassModern')glazing++;
    if(p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      const magnitude=y.sub(x).cross(z.sub(x)).length();
      assert.ok(magnitude>1e-8,'degenerate '+b.i);
      if(key==='plasterClean'&&magnitude<.01)circles++;
    }
  };
  const scene=buildLoD3Buildings([b],dem,mats,{
    antennaPass(){},
    addTri(k,a,c,d){measure(k,[a,c,d]);},
    addQuad(k,a,c,d,e){measure(k,[a,c,d,e]);},
    addPanel(k,p,uv,ix){
      measure(k,p);
      for(let j=4;j<p.length;j+=4){
        const [x,y,z]=p[j],[u,v,w]=p[j+2];
        windows.push(Math.hypot(u-x,w-z));
        close(y-b.yg-.14,.49);close(v-b.yg-.14,2.16);
      }
    }
  },{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},atlas);
  assert.equal(collisions,1);
  assert.ok(scene.children.every(mesh=>!/^gateSteel/.test(mesh.material?.name)));
  console.log({id:b.i,total,high,vents:circles/10,glazing});
  close(high,peaks[b.i]);
  close(high,b.surveyRidge+b.yg+.14);
  close(total,area(b.p));
  assert.equal(glazing,b.i===2477?10:0);
  assert.equal(windows.length,b.i===2477?5:0);
  windows.forEach(w=>close(w,1.012));
  assert.equal(circles/10,({2474:2,2478:1,2479:11})[b.i]??0);
}
