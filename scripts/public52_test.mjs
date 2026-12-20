import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {preparePublicRoofs52,publicRoofIds,renderPublicRoof52} from "../src/engine/publicRoofs52.js";
import {renderPublicFace52,publicFaceKeys} from "../src/engine/publicFaces52.js";
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const targets=new Set([...publicRoofIds,...publicFaceKeys.map(k=>parseInt(k,10))]);
const expected={1617:8.02,3666:7.17,4911:10.92,5139:8.44,5543:7.54,5551:6.86};
assert.deepEqual(publicRoofIds,Object.keys(expected).map(Number));
assert.equal(targets.size,9);
const close=(a,c,id)=>assert.ok(Math.abs(a-c)<.00001,id+' '+a+' vs '+c);
const layouts={1:[1,1],1617:[0,1],2827:[1,0],3111:[0,0],3666:[2,2],4911:[24,1],5139:[15,0],5543:[0,0],5551:[0,0]};
let openings=0;
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const id of targets){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  preparePublicRoofs52([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity;
  const rings=[];
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));high=Math.max(high,y-b.yg-.14);};
  const collector={
    addOrientedBox(){},addPanel(k,p){p.forEach(point);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(point);glass+=+(k==='winGlassModern');doors+=+(k===(id===3666?'gateSteel1':id===1617?'gateSteel0':'shopGlass'));},
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  };
  buildLoD3Buildings([b],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
  assert.ok(rings.some(p=>JSON.stringify(p)===JSON.stringify(b.p)),id);
  glass=doors=0;
  if(expected[id]){
    assert.ok(b.publicRoof52,id);
    close(high,expected[id],id);
  }
  if(b.publicRoof52){
    // Include vertical transition strips of the rooftop equipment.
    // They are steep plaster facets, not flat roofing material.
    for(const delta of [0,.45]){
      let covered=0,top=-Infinity;
      const lights=[];
      const roof={
        addTri(key,a,c,d,u,v,w){
          const q=[a,c,d];
          assert.ok([...q,u,v,w].flat().every(Number.isFinite),id);
          top=Math.max(top,...q.map(p=>p[1]));
          if(id!==3666 || key!=='trimWhite')covered+=area(q.map(([x,,z])=>[x,z]));
        },
        addQuad(key,...args){
          if(key==='winGlassModern')lights.push(args.slice(0,4));
        }
      };
      renderPublicRoof52({...b,h:b.h+delta},roof,b.h+delta,b.r);
      // At 3666 the sheet projects past all four walls.
      close(covered,id===3666?13.48*12.40:area(b.p),id);
      close(top,expected[id]+delta,id);
      if(id===5543){
        assert.equal(lights.length,14);
        const {x,z,tx,tz}=b.publicRoof52;
        const slope=4.45/3.6;
        for(const light of lights)for(const [X,Y,Z] of light){
          const u=(X-x)*tx+(Z-z)*tz,v=(X-x)*tz-(Z-z)*tx;
          assert.ok(u>2&&u<30.6&&v>.45&&v<1.46);
          close((Y-b.h-delta-slope*v)/Math.hypot(1,slope),.054,id);
        }
      }
    }
  }
  for(const key of publicFaceKeys.filter(k=>parseInt(k,10)===id)){
    const i=+key.split('_')[1];
    assert.ok(renderPublicFace52(b,i,collector,b.yg+.14,dem),key);
  }
  assert.deepEqual([glass,doors],layouts[id],id);
  openings+=glass+doors;
}
assert.equal(publicFaceKeys.length,15);
assert.equal(openings,48);
console.log({buildings:targets.size,roofs:publicRoofIds.length,faces:publicFaceKeys.length,openings});

// The blank wall and lower strip must be seen in the actual game mesh.
// Check the cross wings, two shorter dormer roofs and the shared deck.
for(const [id,edge] of [[5543,19],[5551,1]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const V=THREE.Vector3;
  const at=(u,v,h)=>new V(x+dx*u+dz*v,base+h,z+dz*u-dx*v);
  const builder=new BucketBuilder();
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(){}},survey);
  const scene=builder.buildMeshes(mats);
  const hit=(p,n)=>new THREE.Raycaster(p,n).intersectObject(scene,true)[0];
  const elevation=(u,v)=>hit(at(u,v,14),new V(0,-1,0)).point.y-base;
  if(id===5551){
    for(const u of [1.01,4.98,13.43,17.23]){
      const facade=hit(at(u,-3,1.58),new V(dz,0,-dx));
      assert.equal(facade.object.material.name,'plasterClean');
      assert.ok(Math.abs(facade.distance-3)<.00004,id);
    }
    assert.ok(elevation(15.45,3)>6.81);
    close(elevation(16.12,3),3.76,id);
    close(elevation(18,3),3.76,id);
  }else{
    close(elevation(1.7,3),3.09,id);
    assert.ok(elevation(2.4,3.55)>7.44);
    for(const [u,v] of [[4.83,8.6],[10.98,6.99],[16.32,12.2],[21.69,7],[27.89,8.6]]){
      const ridge=elevation(u,v);
      assert.ok(ridge-elevation(u-1,v)>1.18&&ridge-elevation(u+1,v)>1.18,id);
    }
  }
}
