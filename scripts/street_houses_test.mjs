import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {streetHouseKeys,streetHouseOpenings,renderStreetHouse,measuredParapets,applyStreetHouseHeights} from '../src/engine/streetHouses.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const blocks=new Map(models.map(b=>[b.i,b]));
for(const [id,top] of Object.entries(measuredParapets)){
  const b=blocks.get(+id);
  assert.equal(b.rf.m,'flat',id);
  assert.ok(Math.abs(b.h+.42-top)<1e-5,id);
  assert.equal(b.estimate.source,'scan');
  const copy=structuredClone(b);
  applyStreetHouseHeights(b);
  assert.deepEqual(b,copy);
}
const ids=new Set(),counts={window:0,door:0,gate:0,blank:0,atlas:0,quads:0};
for(const key of streetHouseKeys){
  const [id,i]=key.split('_').map(Number);
  const b=blocks.get(id),base=b.yg+.14;
  ids.add(id);
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
  assert.ok(x>=-700&&Math.hypot(x+327,z+86)>250,key);
  const dx=(a-x)/len,dz=(c-z)/len,ground=u=>dem.surfaceAt(x+dx*u,z+dz*u)-base;
  const cells=streetHouseOpenings(b,i,len,ground);
  assert.ok(cells,key);
  if(!cells.length)counts.blank++;
  if(scan.facades[key])counts.atlas++;
  for(const [j,q] of cells.entries()){
    counts[q.kind]++;
    assert.ok(q.l>.055&&q.r<len-.055&&q.l<q.r&&q.b<q.t&&q.t<=b.h-.17,key);
    assert.ok(cells.slice(0,j).every(r=>q.l>=r.r||q.r<=r.l||q.b>=r.t||q.t<=r.b),key);
  }
  let panel=0,glass=0;
  function point([X,Y,Z]){
    const U=(X-x)*dx+(Z-z)*dz;
    assert.ok(Number.isFinite(Y)&&U>=-1e-5&&U<=len+1e-5,key);
  }
  const builder={
    addQuad(mat,p,q,r,s){for(const v of [p,q,r,s])point(v);counts.quads++;if(mat==='sashPane')glass++;},
    addPanel(mat,pts,uv,index){
      pts.forEach(point);
      let area=0;
      for(let j=0;j<index.length;j+=3){
        const [u,v,w]=index.slice(j,j+3).map(k=>uv[k]);
        area+=Math.abs((v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]))*4.2**2/2;
      }
      const net=len*(b.h+3)-cells.reduce((sum,c)=>sum+(c.r-c.l)*(c.t-c.b),0);
      assert.ok(Math.abs(area-net)<1e-5,key);
      panel++;
    },
  };
  assert.ok(renderStreetHouse(b,i,builder,base,dem),key);
  assert.equal(panel,1,key);
  assert.equal(glass,cells.filter(c=>c.kind!=='gate').length,key);
  assert.equal(renderStreetHouse({...b,c:'garage'},i,builder,base,dem),false);
  assert.equal(renderStreetHouse({...b,f:{[i]:1}},i,builder,base,dem),false);
}
console.log({houses:ids.size,walls:streetHouseKeys.length,heights:Object.keys(measuredParapets).length,...counts});

// Exercise the actual dispatch too. A competing handler must not hide a
// measured elevation or leave two walls occupying one plane.
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
for(const id of ids){
  const b=blocks.get(id), walls=streetHouseKeys.filter(k=>k.startsWith(id+'_')).map(k=>+k.split('_')[1]);
  const seen=new Set();
  let actual=0,expected=0,modern=0;
  for(const i of walls)renderStreetHouse(b,i,{
    addPanel(){},addQuad(key){if(key==='sashPane')expected++;},
  },b.yg+.14,dem);
  buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p){
      for(const i of walls){
        if(p[0][0]!==b.p[i][0]||p[0][2]!==b.p[i][1])continue;
        assert.ok(!seen.has(i),id+'_'+i);
        // 1776946236.837885 shows a condenser on a solid wall.
        if(+id===2702&&i===4)assert.equal(p.length,4);
        seen.add(i);
      }
    },
    addQuad(key){if(key==='sashPane')actual++;if(key==='winGlassModern')modern++;},addTri(){},
  },{addPolygon(){}});
  // At 3046 the new gate on edge 8 has its own separate window.
  if(+id===3046){
    assert.equal(b.westGates[8].length,1);
    assert.equal(b.sectionWindows[8][1].length,1);
    expected++;
  }
  if(+id===2702){
    assert.equal(expected,1);
    assert.ok(seen.has(4));
    expected=0;
  }
  if(+id===2772){
    // Kúpeľná 16 uses the surveyed recessed windows with roller shutters.
    assert.ok(seen.has(1));
    assert.equal(expected,3);
    assert.equal(modern,3);
    expected=0;
  }
  if(+id===2884){
    // Frame 1776946060.447690 resolves two windows and a glazed door,
    // all cut by the newer measured facade rather than separate sashes.
    assert.deepEqual(walls,[2]);
    assert.ok(seen.has(2));
    assert.equal(expected,2);
    assert.equal(modern,3);
    expected=0;
  }
  assert.equal(actual,expected,String(id));
  assert.equal(seen.size,walls.length,String(id));
}

// Validate the final colour and the relief in the renderer. The low
// curved hood at 550/25 must not become an upper balcony row.
const streetCovers = new Map([
  [3044,[1,.94,1]],
  [5096,[3,1.52,2]], [5097,[3,1.15,1]], [5098,[0,1.19,10]],
  [5101,[0,1.04,8]], [5104,[2,.96,1]]
]);
for(const [id,[edge,depth,segments]] of streetCovers){
  const b=blocks.get(id), [x,z]=b.p[edge], [a,c]=b.p[(edge+1)%b.p.length];
  const len=Math.hypot(a-x,c-z);
  const projection=p=>((p[2]-z)*(a-x)-(p[0]-x)*(c-z))/len;
  const walls=new Map();
  let tops=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p,uv,tri,n,rgb){
      const j=b.p.findIndex(([X,Z])=>p[0][0]===X&&p[0][2]===Z);
      if(j>=0)walls.set(j,new THREE.Color().fromArray(rgb).getHexString());
    },
    addQuad(key,p,q,r,s,_a,_b,_c,_d,n){
      if(key!=='plasterClean'||!n||n[1]<.5)return;
      const front=Math.max(...[p,q,r,s].map(projection));
      if(Math.abs(front-depth)>.00001)return;
      const y=p[1]-b.yg-.14;
      assert.ok(y>=2.2 && y<=3.35,id+' raised entry canopy');
      tops++;
    },addTri(){}
  },{addPolygon(){}});
  assert.equal(tops,segments,id+' missing entry canopy');
  if(id===5098)for(const edge of [0,1,3])assert.equal(walls.get(edge),'c75768');
}
