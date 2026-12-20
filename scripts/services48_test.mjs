import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {prepareServices48,renderServices48,renderServicesRoof48,serviceFaces48} from '../src/engine/services48.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(all.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(all.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const ids=[1,1360,1591,1610,1627,3036,4928,5135,5295,5576];
const top={1360:7.65,1591:7.54,1610:7.95,5295:6.12};
let walls=0,bays=0;
for(const id of ids){
  const b=blocks.get(id),base=b.yg+.14,copy=structuredClone(b),grid=new SpatialCollisionGrid();
  prepareServices48([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  let highest=-Infinity,coverage=0,glass=0,pierced=0,edge;
  const finite=(...p)=>assert.ok(p.flat().every(Number.isFinite),id+' nonfinite coordinates');
  const builder={
    addTri(k,a,c,d){
      finite(a,c,d);
      if(!k.includes('roof'))return;
      highest=Math.max(highest,a[1],c[1],d[1]);
      coverage+=area([a,c,d].map(([x,,z])=>[x,z]));
    },
    addQuad(k,a,c,d,e){
      finite(a,c,d,e);
      if(k==='winGlassModern'||k==='shopGlass')glass++;
    },
    addPanel(k,p,uv,indices){
      finite(...p,...uv);
      assert.ok(indices.length>0&&indices.every(i=>i<p.length));
      pierced++;
      if(edge==null)return;
      const bounds=[];
      for(let j=4;j<p.length;j+=4){
        const [x,y,z]=p[j],l=Math.hypot(x-p[0][0],z-p[0][2]);
        const [a,t,c]=p[j+2],r=Math.hypot(a-p[0][0],c-p[0][2]),L=Math.hypot(p[1][0]-p[0][0],p[1][2]-p[0][2]);
        assert.ok(y<t&&t<p[2][1]&&l<r&&r<L,id+'_'+edge+' outside face');
        assert.ok(bounds.every(q=>q.r<=l||q.l>=r||q.y>=t||q.t<=y),id+'_'+edge+' overlap');
        bounds.push({l,r,y,t});
        bays++;
      }
    },
  };
  if(id===5135)assert.equal(b.h,4.07);
  if(id in top){
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.surveyRidge,top[id]);
    assert.ok(renderServicesRoof48(b,builder,base+b.h,b.r));
    assert.ok(Math.abs(coverage-area(b.p))<.003,id+' roof area '+coverage+' / '+area(b.p));
    assert.ok(Math.abs(highest-base-top[id])<.02,id+' roof top '+(highest-base)+' / '+top[id]);
  }
  for(let i=0;i<b.p.length;i++){
    const expected=serviceFaces48.includes(id+'_'+i);
    edge=i;
    assert.equal(renderServices48(b,i,builder,base,dem),expected);
    if(expected)walls++;
  }
  edge=null;
  const expected=glass,expectedWalls=pierced;
  highest=-Infinity;glass=pierced=0;
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.ok(pierced>=expectedWalls,id+' lost walls');
  assert.ok(glass>=expected,id+' lost glazing '+glass+' / '+expected);
  if(id in top)assert.ok(Math.abs(highest-base-top[id])<.02,id+' dispatch '+highest);
  if(id===1610){
    assert.ok(scan.photoKeys.includes('1610_7'));
    const [x,z]=b.p[7],[a,c]=b.p[0],L=Math.hypot(a-x,c-z);
    const at=(u,v)=>({x:x+((a-x)*u-(c-z)*v)/L,z:z+((c-z)*u+(a-x)*v)/L});
    const pile=at(11.5,.4),apron=at(11.5,1.26),beyond=at(11.5,1.62);
    assert.ok(grid.contains(pile.x,pile.z));
    assert.ok(!grid.contains(apron.x,apron.z));
    assert.ok(Math.abs(grid.ceilingAlong(apron,apron)-base-3.15)<.001);
    assert.ok(!Number.isFinite(grid.ceilingAlong(beyond,beyond)));
  }
  if(id!==3036)continue;
  assert.equal(grid.ceilings.length,12);
  for(const [i,s,v]of [[2,5.18,5.31],[4,4.69,5.47]]){
    const [x,z]=b.p[i],[u,w]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,w-z);
    const at=(s,d)=>({x:x+((u-x)*s-(w-z)*d)/L,z:z+((w-z)*s+(u-x)*d)/L});
    const p=at(s,v);
    assert.ok(grid.contains(p.x,p.z));
    assert.ok(grid.resolve(at(s,v+.45),.9).hit);
    for(let d=1.1;d<6.1;d+=.3){
      const car=at(2.5,d);
      assert.ok(!grid.resolve({...car},.9).hit);
      const above=grid.ceilingAlong(car,car);
      assert.ok(above-base>3.32&&above-base<4.2&&above-dem.surfaceAt(car.x,car.z)>2.38);
    }
  }
}
assert.equal(walls,serviceFaces48.length);
console.log({buildings:ids.length,walls,bays,roofs:Object.keys(top).length,canopies:4});

// Photo 1_11 looks into a recess with two landings, not a row of glass.
{
  const service=blocks.get(1),base=service.yg+.14,grid=new SpatialCollisionGrid();
  const [x,z]=service.p[11],[u,v]=service.p[12],L=Math.hypot(u-x,v-z);
  const at=(s,d)=>[x+((u-x)*s-(v-z)*d)/L,z+((v-z)*s+(u-x)*d)/L];
  const depth=([px,,pz])=>((pz-z)*(u-x)-(px-x)*(v-z))/L;
  const floor=[];
  assert.ok(renderServices48(service,11,{addPanel(k,p){assert.equal(p.length,8);},
    addQuad(k,a,b,c,d,uv,st,qt,rt,n){
      assert.ok(!k.toLowerCase().includes('glass'));
      if(n[1]===1&&Math.min(...[a,b,c,d].map(depth))<-.4)floor.push([a[1]-base,depth(a)]);
    }},base,dem,grid));
  assert.ok(floor.some(([y,z])=>Math.abs(y-.55)<.001&&z< -1.18));
  assert.ok(floor.some(([y,z])=>Math.abs(y-1.87)<.001&&z< -5.51));
  assert.ok(grid.contains(...at(5.4,1.11)));
  assert.ok(!grid.contains(...at(5.4,1.56)));
}
