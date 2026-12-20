import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCentreRoofs58,renderCentreRoof58} from '../src/engine/centreRoofs58.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
// SRF1 heights within +/- .44 m (55th percentile, 95th in the last
// mixed roof/wall cell on the transverse gable of 2435).
const cases=[
  [2561,10.26,'mansard',10.26,13.10,36,[
    [-123,199.7,12.1],[-118.5,199.93,12.1],[-115.6,200.08,12.12],[-112.3,200.21,11.99],
  ]],
  [4927,9.38,'flat',6.42,10.59,27,[
    [176.43241,-230.87917,9.25],[181.42989,-231.03782,9.09],[183.49234,-229.10229,7.81],
    [164.31153,-234.4964,7.97],[166.34225,-233.56036,9.41],[185.45961,-230.16525,8.45],
    [172.49788,-228.75326,7.97],[168.43644,-230.62533,9.23],
  ]],
  [2435,5.54,'mansard',5.54,10.92,13,[
    [54.82105,-107.04241,8.86],[59.34785,-101.70311,8.65],[60.75729,-101.58704,8],
    [54.29044,-109.21461,8.09],[56.64503,-103.3447,9.53],[57.17565,-101.1725,10.71],
    [51.88609,-105.86511,10.81],[59.04938,-106.6942,8.09],
  ]],
];
for(const [id,old,mode,wall,crest,n,checks] of cases){
  const b=models.find(m=>m.i===id),before=structuredClone(b),base=b.yg+.14;
  prepareCentreRoofs58([b]);
  assert.deepEqual(b,before);
  assert.deepEqual(b.p,raw.find(m=>m.i===id).p);
  assert.equal(b.h,wall);
  assert.equal(b.surveyRidge,crest);
  for(const delta of [{p:[...b.p.slice(1),b.p[0]]},{h:12},{square:true},{zbgis:true},{airborneRoof:true}]){
    const edited={...b,centreRoof58:false,h:old,rf:{m:mode},...delta};
    prepareCentreRoofs58([edited]);
    assert.equal(edited.centreRoof58,false);
    assert.equal(renderCentreRoof58({...b,...delta}),false);
  }
  const faces=[];
  let area=0,collisions=0,peak=0,sides=0;
  const surface=(a,c,d)=>new THREE.Triangle(...[a,c,d].map(q=>new THREE.Vector3(...q))).getArea();
  const builder={
    addTri(k,a,c,d){
      if(!k.toLowerCase().includes('roof'))return;
      const tri=[a,c,d];
      assert.ok(tri.flat().every(Number.isFinite));
      const projected=tri.map(([x,,z])=>[x,0,z]);
      const sz=surface(...projected);
      assert.ok(sz>.00001);
      area+=sz;
      for(const [,y] of tri)peak=Math.max(peak,y-base);
      faces.push(tri);
    },
    addPanel(){},
    addQuad(k,a,c,d,e){
      if(k!=='plasterClean'||a[1]!==base+wall||c[1]!==base+wall||d[1]<=a[1])return;
      assert.ok(surface(a,c,d)>1e-8 && surface(a,d,e)>1e-8);
      sides++;
    }
  };
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},atlas);
  const target=Math.abs(b.p.reduce((s,[x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length];return s+x*v-z*u;
  },0)/2);
  assert.equal(collisions,1);
  assert.equal(sides,n);
  assert.ok(Math.abs(area-target)<1e-5,id+' roof area');
  assert.ok(Math.abs(peak-crest)<1e-5,id+' roof peak');
  for(const [x,z,height] of checks){
    const hits=[];
    for(const tri of faces){
      const [a,c,d]=tri.map(([x,,z])=>new THREE.Vector3(x,0,z));
      const w=THREE.Triangle.getBarycoord(new THREE.Vector3(x,0,z),a,c,d,new THREE.Vector3());
      if(w && Math.min(w.x,w.y,w.z)>=-1e-8)
        hits.push(tri[0][1]*w.x+tri[1][1]*w.y+tri[2][1]*w.z-base);
    }
    assert.ok(hits.length && Math.abs(Math.max(...hits)-height)<.4,[id,x,z,height,hits]);
  }
  console.log({id,area,peak,triangles:faces.length,sides,checks:checks.length});
}
