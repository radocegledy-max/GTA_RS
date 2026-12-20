import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {preparePublicRoofs51,publicRoofIds,renderPublicRoof51} from "../src/engine/publicRoofs51.js";
import {renderPublicFace51,publicFaceKeys} from "../src/engine/publicFaces51.js";
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const targets=new Set(publicRoofIds);
const expected={
  1599:6.98,1621:9.9,1624:6.89,2402:9.76,2404:14.97,2409:6.52,
  2420:9.4,2421:10.96,2425:7.85,2472:8.93,2525:9.04,
  3020:10.49,3037:8.72,4733:14.49,5041:4.95,5042:4.58,
  5043:9.60,5046:8.79,5048:10.63,5360:9.37,5362:14.7
};
assert.deepEqual(publicRoofIds,Object.keys(expected).map(Number));
for (const key of publicFaceKeys)assert.ok(targets.has(parseInt(key,10)));
const close=(a,c,id)=>assert.ok(Math.abs(a-c)<.00001,id+' '+a+' vs '+c);
const layouts={1624:[0,1],2409:[6,0],2472:[11,0],2525:[60,0],5042:[0,0],5043:[16,0],5360:[3,1],5362:[24,0]};
let openings=0;
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const id of targets){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  preparePublicRoofs51([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity;
  const canopies=[];
  const rings=[];
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  const collector={
    addPanel(k,p){p.forEach(point);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(point);
      if(id===2425&&[a,c,d,e].every(p=>Math.abs(p[1]-b.yg-.14-3.55)<.001))canopies.push([a,c,d,e]);
      glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass'||k==='garageWall');},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  };
  buildLoD3Buildings([b],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
  assert.deepEqual(rings[0],b.p,id);
  if(layouts[id])assert.deepEqual([glass,doors],layouts[id],id);
  const old=glass+doors;
  close(high,expected[id],id);
  if(id===2525){
    const bucket=new BucketBuilder();
    buildLoD3Buildings([b],dem,mats,bucket,new SpatialCollisionGrid(),survey);
    const V=THREE.Vector3,triangles=[];
    for(const [key,q] of bucket.buckets){
      for(let k=0;k<q.idx.length;k+=3)
        triangles.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
    }
    const base=b.yg+.14;
    const shoot=(edge,u,d,y,down=false)=>{
      const [x,z]=b.p[edge],[a,c]=b.p[edge+1],len=Math.hypot(a-x,c-z);
      const dx=(a-x)/len,dz=(c-z)/len;
      const ray=new THREE.Ray(new V(x+u*dx-d*dz,base+y,z+u*dz+d*dx),
        down?new V(0,-1,0):new V(dz,0,-dx));
      let best=Infinity,key=null;
      const at=new V();
      for(const [material,P,Q,R] of triangles){
        if(!ray.intersectTriangle(P,Q,R,true,at))continue;
        const t=ray.origin.distanceTo(at);
        if(t<best){key=material;best=t;}
      }
      return [key,(down?y:d)-best];
    };
    for(const u of [1.05,2.47,3.87,5.38,6.90,8.34,9.77,11.23,12.71,14.15,
      15.59,17.08,18.57,20.03,21.47,22.93,24.41,25.88,27.34,28.79]){
      for(const y of [2.05,3.24,4.37]){
        const [key,d]=shoot(5,u,1,y);
        assert.equal(key,'winGlassModern');
        close(d,-.19,id);
      }
      for(const y of [2.75,3.73,5.11])assert.equal(shoot(5,u,1,y)[0],'plasterClean');
    }
    // Returns from opposite ends of the same low extension. Ground
    // offsets differ between passes, so test the relative fall.
    for(const edge of [0,2]){
      const high=shoot(edge,edge?7.53:.28,-.45,12,true);
      const low=shoot(edge,edge?.28:7.53,-.45,12,true);
      assert.equal(high[0],'rs_roofTerra');
      assert.equal(low[0],'rs_roofTerra');
      assert.ok(Math.abs((high[1]-low[1])-1.38)<.018);
      assert.ok(Math.abs(high[1]-5.78)<.035);
      assert.equal(shoot(edge,edge?.28:7.53,1,4.2)[0],'plasterClean');
    }
  }
  if(id===2425){
    assert.equal(bu[id].h,8);
    close(b.h,7.43,id);
    close(high-b.h,.42,id);
    assert.equal(canopies.length,1);
    const [x,z]=b.p[2],[a,c]=b.p[3],L=Math.hypot(a-x,c-z);
    const depth=canopies[0].map(([p,,q])=>((q-z)*(a-x)-(p-x)*(c-z))/L);
    close(Math.max(...depth),1.55,id);
    close(Math.min(...depth),0,id);
  }
  if(b.publicRoof51){
    // Include vertical transition strips of the hospital service bays.
    // They are steep plaster facets, not flat roofing material.
    for(const delta of [0,.45]){
      let covered=0,top=-Infinity,monitor=0;
      const roof={
        addTri(key,a,c,d,u,v,w){
          const q=[a,c,d];
          if(key==='winGlassModern')monitor++;
          assert.ok([...q,u,v,w].flat().every(Number.isFinite),id);
          top=Math.max(top,...q.map(p=>p[1]));
          covered+=area(q.map(([x,,z])=>[x,z]));
        },
        addQuad(){}
      };
      renderPublicRoof51({...b,h:b.h+delta},roof,b.h+delta,b.r);
      close(covered,area(b.p),id);
      if(id===1621)assert.ok(monitor>=4);
      // RS_5043 has a projection above the raised roof edge.
      close(top,(id===5043?8.23:expected[id])+delta,id);
    }
  }
  for(const key of publicFaceKeys.filter(k=>parseInt(k,10)===id)){
    const i=+key.split('_')[1];
    assert.ok(renderPublicFace51(b,i,collector,b.yg+.14,dem),key);
  }
  openings+=glass+doors-old;
}
assert.equal(publicFaceKeys.length,33);
assert.equal(openings,146);
console.log({buildings:targets.size,roofs:publicRoofIds.length,faces:publicFaceKeys.length,openings});
