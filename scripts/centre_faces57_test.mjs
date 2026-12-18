import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCentreFaces57,renderCentreFace57} from '../src/engine/centreFaces57.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=structuredClone(models);
prepareCentreFaces57(models);
assert.deepEqual(models,before);
const b=models.find(m=>m.i===4922);
assert.deepEqual(b.p,raw.find(m=>m.i===4922).p);
assert.equal(b.h,6.72);
assert.equal(b.surveyRidge,18.3);
for(const delta of [{p:[...b.p.slice(1),b.p[0]]},{h:12},{square:true},{zbgis:true},{airborneRoof:true}]){
  const edited={...b,corner57:false,h:14.05,rf:{m:'flat'},...delta};
  prepareCentreFaces57([edited]);
  assert.equal(edited.corner57,false);
}
const base=b.yg+.14;
let collisions=0,panels=0,openings=0,area=0,high=0,low=100,wallArea=0;
const glass=[],faces=[];
const collect=pts=>{
  assert.ok(pts.flat().every(Number.isFinite));
  for(const [,y] of pts)high=Math.max(high,y-base);
};
const surface=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
const build={
  addPanel(key,p,uv,ix){
    collect(p);
    let cut=0,actual=0;
    for(let i=4;i<p.length;i+=4){
      cut+=2*surface(p[i],p[i+1],p[i+2]);
      openings++;
    }
    for(let i=0;i<ix.length;i+=3)actual+=surface(p[ix[i]],p[ix[i+1]],p[ix[i+2]]);
    assert.ok(Math.abs(actual+cut-2*surface(...p.slice(0,3)))<1e-5);
    wallArea+=actual+cut;
    panels++;
  },
  addTri(k,a,c,d){
    const ps=[a,c,d];collect(ps);
    if(k.toLowerCase().includes('roof')){
      const projected=ps.map(([x,,z])=>[x,0,z]);
      const sz=surface(...projected);
      assert.ok(sz>.0001);
      area+=sz;
      for(const [,y] of ps)low=Math.min(low,y-base);
      faces.push(ps);
    }
  },
  addQuad(k,a,c,d,e){
    const ps=[a,c,d,e]; collect(ps);
    if(k==='winGlassModern')glass.push(ps);
    assert.ok(surface(a,c,d)>1e-8 && surface(a,d,e)>1e-8);
  }
};
buildLoD3Buildings([b],dem,mats,build,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}});
console.log({high,low,area,triangles:faces.length,panels,openings,glass:glass.length,collisions});
const perimeter=b.p.reduce((s,[x,z],i)=>{
  const [u,v]=b.p[(i+1)%b.p.length];return s+Math.hypot(u-x,v-z);
},0);
assert.ok(Math.abs(wallArea-(b.h+3)*perimeter)<1e-5);
assert.ok(Math.abs(area-327.415)<1e-5);
assert.ok(Math.abs(high-18.3)<1e-5);
assert.ok(Math.abs(low-6.91)<1e-5);
assert.equal(collisions,1);
assert.equal(panels,20);
assert.equal(openings,25);
assert.equal(glass.length,25);
for(const [i,count] of [[9,0],[10,14],[12,2],[15,1],[16,2],[18,6]]){
  openings=0;
  assert.ok(renderCentreFace57(b,i,build,base,dem));
  assert.equal(openings,count);
}

for(const [id,edges] of [[2352,[0,1,3,8,9]],[2357,[1,3,5,7,8,9,10]]]){
  const shop=models.find(m=>m.i===id),datum=shop.yg+.14;
  for(const i of edges){
    openings=0;panels=0;
    assert.ok(renderCentreFace57(shop,i,build,datum,dem));
    assert.equal(panels,1);
    assert.equal(openings,id===2352 ? ({1:9,3:2}[i]??0) : [3,7,8].includes(i)?2:1);
    for(const delta of [{p:[...shop.p.slice(1),shop.p[0]]},{square:true},{zbgis:true},{h:12}])
      assert.equal(renderCentreFace57({...shop,...delta},i,build,datum,dem),false);
  }
}

// Independently sampled high returns in 0.5 m neighbourhoods. These
// challenge the tilted planes as well as the overall peak and plan area.
for(const [x,z,height] of [
  [85,-227,16.61],[86.14,-227.11,18.37],[104,-239,7.81],[99,-244,7.63],
  [90,-234,10.01],[91,-234,10.53],[101,-230,11.01],[92,-226,12.29],
  [100,-227,12.93],[102,-228,13.49],[94,-235,11.33],[94,-239,9.57],
]){
  const hits=[];
  for(const tri of faces){
    const [a,c,d]=tri.map(([x,,z])=>new THREE.Vector3(x,0,z));
    const w=THREE.Triangle.getBarycoord(new THREE.Vector3(x,0,z),a,c,d,new THREE.Vector3());
    if(w && Math.min(w.x,w.y,w.z)>=-1e-8)
      hits.push(tri[0][1]*w.x+tri[1][1]*w.y+tri[2][1]*w.z-base);
  }
  assert.ok(hits.length && Math.abs(Math.max(...hits)-height)<.4,[x,z,height,hits]);
}
