import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareKupelna64,renderKupelna64} from '../src/engine/kupelna64.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>[2769,5835].includes(b.i)));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const blocks=models.filter(b=>b.kupelna64);
assert.deepEqual(blocks.map(b=>b.i).sort(),[2769,5835]);
const copy=structuredClone(blocks);prepareKupelna64(blocks);
assert.deepEqual(blocks,copy);
const plans={};
for(const b of blocks){
  const old=before.find(g=>g.i===b.i);
  const links=plans[b.i]=[];
  for(const k of ['p','f','i','yg','y0','c','zbgis'])assert.deepEqual(old[k],b[k]);
  for(const other of [{h:4},{ho:[b.p]},{p:b.p.slice(1)},{f:[0,1]}])
    assert.equal(renderKupelna64({...b,...other}),false);
  const y0=b.yg+.14;
  let high=-Infinity,total=0,ridge=0,lights=0,soffit=0,cap=0;
  const windows=[];
  const measure=(key,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    high=Math.max(high,...p.map(q=>q[1]-y0));
    const a=area(p.map(([x,,z])=>[x,z]));
    if(key.includes('roofTerra')){total+=a;ridge=Math.max(...p.map(q=>q[1]-y0),ridge);}
    if(key==='winGlassModern'&&a>.1)lights++;
    if(key.includes('roofFlatWhite'))cap+=a;
    if(key==='roofSoffit')soffit+=a;
    if(p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+b.i);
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
        windows.push([+Math.hypot(u-x,w-z).toFixed(2),+(y-y0).toFixed(2),+(v-y0).toFixed(2)]);
      }
    }
  },{addPolygon(p){links.push(p);}},atlas);
  assert.deepEqual(links[0],b.p);
  assert.ok(scene.children.every(mesh=>!/^gateSteel/.test(mesh.material?.name)));
  console.log({id:b.i,total,high,ridge,lights,windows,areas:links.map(area),soffit,cap});
  close(ridge,b.surveyRidge);
  if(b.i===2769){
    close(high,8.36);assert.equal(lights,3);
    close(total,5.7*Math.hypot(5.1,9.1)+(12.48-5.7)*9.19);
    assert.deepEqual(windows,[[1.58,1.75,3.28],[1.84,1.75,3.28],[1.74,1.8,3.45],[.99,5.16,6.36],[1.23,1.85,3.43]]);
    assert.equal(links.length,2);
    close(area(links[1]),(12.48-5.7)*9.19);
  }else{
    close(high,6.64);assert.equal(lights,1);
    assert.deepEqual(windows,[[1.34,1.74,3.1],[2.02,2.38,3.17]]);
    assert.equal(links.length,3);
    close(total+cap-soffit,area(b.p)+area(links[1]));
    close(area(links[2]),(8.99-1.90458)*1.95);
  }
}
// The low passage ends on the rear facade of the house. No uncovered
// sliver is permitted between independently registered plans.
const [,,a,d]=plans[2769][1];
for(const [x,z]of plans[5835][1].slice(1,3))close(area([a,d,[x,z]]),0);
