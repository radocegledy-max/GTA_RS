import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCentreRoofs55} from '../src/engine/centreRoofs55.js';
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
prepareCentreRoofs55(models);
assert.deepEqual(models,before);
const area=ps=>Math.abs(ps.reduce((n,[x,z],i)=>{
  const [a,c]=ps[(i+1)%ps.length];return n+x*c-z*a;
},0))*.5;
const expected=[
  // eave datum, ridge or parapet, highest geometry, elevated flues
  [3338,3.8,3.88,3.88,0],[3339,6.72,9.02,9.8,2],[2353,5.68,6.10,6.10,0],
  [3075,2.82,8.7961,8.7961,0],[1627,6.48,6.9,11.9,4]
];
for(const [id,h,ridge,top,flues] of expected){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  assert.deepEqual(b.p,old.p);
  assert.equal(b.h,h);
  const base=b.yg+.14;
  let collisions=0,panes=0,vents=0,high=-Infinity,crest=-Infinity,stack=0,roof=0,holes=0;
  const collect=pts=>{
    assert.ok(pts.flat().every(Number.isFinite));
    for(const [,y] of pts)high=Math.max(high,y-base);
  };
  buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p,uv,ix){
      collect(p);
      if(id===3075 && p.length===26 || id===3339 && p.length===12){
        const surface=(a,c,d)=>new THREE.Triangle(...[a,c,d].map(v=>new THREE.Vector3(...v))).getArea();
        const polygon=id===3075?6:4;
        let outer=0,inner=0,actual=0;
        for(let j=2;j<polygon;j++)outer+=surface(p[0],p[j-1],p[j]);
        for(let j=polygon;j<p.length;j+=4){
          inner+=surface(p[j],p[j+1],p[j+2])+surface(p[j],p[j+2],p[j+3]);
          holes++;
        }
        for(let j=0;j<ix.length;j+=3)actual+=surface(p[ix[j]],p[ix[j+1]],p[ix[j+2]]);
        assert.ok(Math.abs(outer-inner-actual)<.0001);
      }
    },
    addTri(key,a,c,d){
      collect([a,c,d]);
      if(key.toLowerCase().includes('roof')){
        crest=Math.max(crest,a[1]-base,c[1]-base,d[1]-base);
        roof+=area([a,c,d].map(([x,,z])=>[x,z]));
      }
      if(id===3075 && key==='plasterClean' && Math.abs(a[1]-base-.96)<.01)vents++;
    },
    addQuad(key,a,c,d,e){
      const ps=[a,c,d,e];
      collect(ps);
      if(key==='winGlassModern')panes++;
      if(flues && ps.every(p=>Math.abs(p[1]-base-top-.003)<.0001))stack++;
    },
  },{addPolygon(outline){assert.deepEqual(outline,b.p);collisions++;}});
  console.log({id,high,crest,roof,expected:area(b.p),collisions,vents,holes,panes,stack});
  assert.equal(collisions,1,id);
  assert.ok(Math.abs(high-top)<.01);
  assert.equal(stack,flues);
  if(id===3338){
    assert.ok(Math.abs(crest-ridge)<.01);
    assert.ok(Math.abs(roof-area(b.p))<.001);
    assert.equal(panes,0);
  }
  if(id===3339||id===3075){
    assert.ok(Math.abs(crest-ridge)<.01);
    assert.ok(Math.abs(roof-area(b.p))<.001);
    assert.equal(panes,id===3339?2:5);
    assert.equal(holes,panes);
  }
  if(id===3075)assert.equal(vents,32);
  if(id===3338 || id===3339 || id===2353){
    for(const delta of [{p:[...old.p.slice(1),old.p[0]]},{h:12},{square:true},{zbgis:true}]){
      const edited={...old,...delta};
      prepareCentreRoofs55([edited]);
      assert.equal(edited.centre55,undefined);
    }
  }
}
