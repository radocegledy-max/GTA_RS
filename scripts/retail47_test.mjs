import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {localFacade47,retail47Faces,prepareRetail47,renderRetail47,renderRetailRoof47} from '../src/engine/retail47.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const ids=[934,1225,1861,1862,2075,3051,4056,4057,4165,4076,4077,4223,4226,4227,4228,4231,4235,4232,4233,1278,2566];
const tops={1225:6.76,1861:7.24,1862:5.94,4057:9.16,4165:7.83};
let walls=0,panels=0,boards=0,glazing=0;
for(const id of ids){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b),grid=new SpatialCollisionGrid();
  prepareRetail47([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  const panes=[],trims=[];
  const front=localFacade47(b,0);
  let highest=-Infinity,coverage=0,soffit=0,glass=0,pierced=0;
  const finite=(...p)=>assert.ok(p.flat().every(Number.isFinite),id+' nonfinite coordinates');
  const builder={
    addTri(k,a,c,d){
      finite(a,c,d);
      if(!k.includes('roof'))return;
      highest=Math.max(highest,a[1],c[1],d[1]);
      // The 16 smaller dormer gables are above the main roof surface.
      if(id===1225&&Math.abs(Math.max(a[1],c[1],d[1])-base-6.64)<1e-5)return;
      coverage+=area([a,c,d].map(([x,,z])=>[x,z]));
    },
    addQuad(k,a,c,d,e){
      finite(a,c,d,e);
      if(id===4235 && k==='shopGlass'){
        const s=(a[0]-front.x)*front.a+(a[2]-front.z)*front.c;
        if(s>5.4&&s<8.78)panes.push([s,a[1]-base,d[1]-base]);
      }
      if(id===4227 && k==='plasterClean' && Math.abs(d[1]-a[1]-.32)<1e-6 &&
        Math.hypot(c[2]-a[2],c[0]-a[0])>2.8)trims.push(a[1]-base);
      if(k==='winGlassModern'||k==='shopGlass')glass++;
      if(k==='roofSoffit'&&Math.abs(a[1]-base-3.72)<1e-5)soffit++;
      if(k==='retailLetters47')boards++;
      panels++;
    },
    addPanel(k,p,uv,indices){
      finite(...p,...uv);
      assert.ok(indices.length>0&&indices.every(i=>i<p.length));
      pierced++;
    },
  };
  if(id in tops){
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.surveyRidge,tops[id]);
    assert.ok(renderRetailRoof47(b,builder,base+b.h,b.r));
    assert.ok(Math.abs(coverage-area(b.p))<.003,id+' roof area '+coverage+' / '+area(b.p));
    assert.ok(Math.abs(highest-base-tops[id])<.02,id+' roof top '+(highest-base)+' / '+tops[id]);
    if(id===1225)assert.equal(glass,32);
  }
  for(let i=0;i<b.p.length;i++){
    const expected=retail47Faces.includes(id+'_'+i);
    assert.equal(renderRetail47(b,i,builder,base,dem),expected);
    if(expected)walls++;
  }
  if(id===4235){
    const upper=panes.filter(q=>q[1]>2.49),lower=panes.filter(q=>q[2]<2.49);
    assert.equal(panes.length,6);assert.equal(lower.length,3);assert.equal(upper.length,3);
    assert.ok(lower[1][1]>Math.max(lower[0][1],lower[2][1])+.09);
    assert.ok(lower[1][2]<Math.min(lower[0][2],lower[2][2])-.1);
  }
  if(id===4227)for(const y of [3.39,3.19])assert.ok(trims.some(t=>Math.abs(y-t)<1e-6));
  const expected=glass,expectedWalls=pierced;
  highest=-Infinity;soffit=glass=pierced=0;
  // Simulate the shared atlas after its first registration, without DOM.
  mats.retailLetters47={map:true};
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  if(id===4227||id===4235)for(const u of [front.L*.25,front.L*.5,front.L*.75]){
    assert.ok(grid.contains(...front.at(u,-.55)),id+' unproven through route');
  }
  assert.ok(pierced>=expectedWalls,id+' lost walls');
  assert.ok(glass>=expected,id+' lost glazing '+glass+' / '+expected);
  glazing+=glass;
  if(id in tops)assert.ok(Math.abs(highest-base-tops[id])<.02,id+' dispatch '+highest);
  if(id!==934)continue;
  const [x,z]=b.p[20],[u,v]=b.p[21],L=Math.hypot(u-x,v-z);
  const at=(s,d)=>[x+((u-x)*s-(v-z)*d)/L,z+((v-z)*s+(u-x)*d)/L];
  assert.equal(soffit,1);
  assert.equal(grid.ceilings.length,1);
  function collision(s,d){
    const [x,z]=at(s,d);
    return grid.resolve({x,z},.9).hit;
  }
  for(const s of [5.8,11.7,17.7,23.7]){
    const [x,z]=at(s,-3.8);
    const y=grid.ceilingAlong({x,z},{x:x+.02,z});
    assert.ok(Math.abs(y-base-3.72)<1e-6);
    for(let d=-4.5;d<.5;d+=.25)for(const o of [-1,0,1]){
      const pt=at(s+o,d);
      assert.ok(!grid.contains(...pt),'blocked bay '+s);
      assert.ok(y-dem.surfaceAt(...pt)>2.7,'clear height '+s);
    }
    for(let d=-3.9;d<1;d+=.1)assert.ok(!collision(s,d),'car blocked '+s);
    assert.ok(collision(s,-4.1),'car passed rear '+s);
    assert.ok(grid.contains(...at(s,-5.1)),'missing back wall '+s);
  }
  for(const s of [8.7,14.7,20.7])assert.ok(collision(s,-1.02));
  for(const s of [1.5,8.7,14.7,20.7,27.5])assert.ok(grid.contains(...at(s,-1.7)),'missing pier or return '+s);
}
// The visible red door at the loading side belongs to the single
// louvred service bay, not a second glazed shopping entrance.
const side=[];
const kaufland=blocks.get(2075);
assert.ok(renderRetail47(kaufland,6,{addPanel(k,p){side.push(p);},addQuad(k){
  assert.ok(!k.toLowerCase().includes('glass'));
}},kaufland.yg+.14,dem));
assert.equal(side.length,1);
assert.equal(side[0].length,12);
const along=p=>Math.hypot(p[0]-kaufland.p[6][0],p[2]-kaufland.p[6][1]);
assert.ok(Math.abs(Math.min(...side[0].slice(4).map(along))-33.9)<.001);
assert.ok(Math.abs(Math.max(...side[0].slice(4).map(along))-36.05)<.001);
assert.equal(walls,retail47Faces.length);
// 30 since v53: the F&F board on 4077_2 (crop 1407700_-14200_-4549).
assert.equal(boards,30);
console.log({buildings:ids.length,walls,boards,roofs:Object.keys(tops).length,glazing,panels,bays:4});

// Pass 7, original edges. At street height the long front has six
// recesses. The shorter return carries the red band over a much deeper door.
for(const i of [4,5,9,13]){
  const m=blocks.get(934),base=m.yg+.14,[x,z]=m.p[i],[u,v]=m.p[i+1],L=Math.hypot(u-x,v-z);
  const local=p=>[+(((p[0]-x)*(u-x)+(p[2]-z)*(v-z))/L).toFixed(2),+(p[1]-base).toFixed(2),
    +(((p[2]-z)*(u-x)-(p[0]-x)*(v-z))/L).toFixed(2)];
  const faces=[];
  assert.ok(renderRetail47(m,i,{addPanel(k,p,uv,idx){
    assert.ok(idx.length>0&&idx.every(j=>j<p.length));
  },addQuad(k,a,b,c){faces.push([k,local(a),local(c)]);}},base,dem));
  const display=faces.filter(([k])=>k==='shopGlass');
  if(i===4){
    assert.deepEqual(display.map(([,p])=>p[0]),[7.06,12.4,18.44,24.42,30.4,36.42]);
    assert.ok(display.every(([,p,q])=>p[1]===1.12&&q[1]===2.77&&p[2]===-.59));
    const spans=faces.filter(([,a,b])=>a[1]===-.5&&b[1]===3.71&&a[0]<b[0]);
    assert.deepEqual(spans.map(([,a])=>a[2]),[-.22,-.24,-.26,-.12,-.13]);
  }else if(i===9){
    assert.equal(display.length,1);
    assert.deepEqual(display[0][2],[8.97,2.44,-.91]);
    assert.ok(faces.some(([,p,q])=>p[0]===6.7&&q[0]===8.78&&p[2]===-.04&&q[2]===-.04));
  }else{
    assert.equal(display.length,0);
    const depth=i===5?-.46:-.41;
    assert.ok(faces.some(([,p,q])=>p[2]===depth&&q[2]===depth&&q[1]>2));
  }
}
