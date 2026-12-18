import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {renderYards68} from '../src/engine/yards68.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=get('rs-buildings-3d'),raw=get('rimavska-sobota-osm').buildings,dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),calibrate=ms=>useMeasuredHeights(ms,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const before=structuredClone(all);
addOutbuildings(all,raw,dem);
calibrate(all);
const selected=all.filter(m=>m.yardRow68||m.yardTank68);
assert.deepEqual(selected.map(m=>m.i).sort(),[2416,2625,2627,2631,2632,2637]);
const after=structuredClone(selected);calibrate(selected);assert.deepEqual(selected,after);
const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of selected){
  const saved=before.find(t=>t.i===b.i);
  const base=b.yg+.14,grid=new SpatialCollisionGrid(),tank=b.i===2416;
  for(const k of ['i','p','f','yg','y0'])assert.deepEqual(b[k],saved[k]);
  assert.equal(b.estimate.source,'scan');
  for(const delta of [{i:0},{p:b.p.slice(1)},{h:12},{square:true},{rf:{m:'shed'}},{zbgis:true},{ho:[b.p]}])
    assert.equal(renderYards68({...b,...delta},null,base),false);
  let top=-Infinity,total=0,panels=0,arc=0,strips=0;
  const f=localFacade47(b,tank?1:b.garageEntry,null,base);
  const uv=([x,,z])=>[(x-f.x)*f.a+(z-f.z)*f.c,(x-f.x)*f.n[0]+(z-f.z)*f.n[2]];
  const inspect=(k,p,n,col)=>{
    assert.ok([...p.flat(),...n,...(col??[])].every(Number.isFinite));
    top=Math.max(top,...p.map(q=>q[1]));
    const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
    const cross=y.sub(x).cross(z.sub(x));
    assert.ok(cross.length()>1e-8,'degenerate '+k);
    if(k===b.r){
      total+=area(p.map(([x,,z])=>[x,z]));
      for(const q of p)close(q[1],-.96);
    }
    if(tank && p.length===4 && p.some(q=>q[1]-base>4.65)&&p.some(q=>q[1]-base<.67)){
      arc++;
      for(const q of p){
        const [u,v]=uv(q);close(Math.hypot(u-4.93,v+4.04223-2.18),.96);
      }
      const [u,v]=uv(p[0]);
      const dir=n[0]*f.a+n[2]*f.c,normal=n[0]*f.n[0]+n[2]*f.n[2];
      assert.ok(dir*(u-4.93)+normal*(v+4.04223-2.18)>.90);
    }
    if(!tank && p.length===4 && p.every(q=>Math.abs(uv(q)[1]+.274)<.001)){
      strips++;
      const c=new THREE.Color().fromArray(col).convertLinearToSRGB();
      assert.deepEqual(c.toArray().map(q=>Math.round(q*255)),b.photoGates[b.garageEntry][0]);
    }
  };
  buildLoD3Buildings([b],dem,mats,{
    addTri(k,a,c,d,s,t,v,n,col){inspect(k,[a,c,d],n,col);},
    addQuad(k,a,c,d,e,s,t,v,w,n,col){inspect(k,[a,c,d,e],n,col);},
    addPanel(k,p,uvs,ix,n,col){
      panels++;
      assert.equal(p.length,8);
      const l=uv(p[4])[0],r=uv(p[6])[0];
      assert.ok(l>.3&&r<f.L-.3);close(r-l,2.42,.022);
      close(p[5][1],-1.62);close(p[4][1],dem.surfaceAt(...f.at((l+r)/2,0))-.025);
      for(let i=0;i<ix.length;i+=3)inspect(k,ix.slice(i,i+3).map(j=>p[j]),n,col);
    }
  },grid,atlas);
  close(top,base+b.surveyRidge);
  assert.equal(panels,tank?0:1);assert.equal(strips,tank?0:26);
  assert.equal(arc,tank?24:0);
  assert.equal(b.c,tank?'industrial':'garage');
  close(total,tank?0:area(b.p));
  if(tank)close(top-base,5.11);
  else{
    close(top,-.96);
    close(top-dem.surfaceAt(...f.at(f.L/2,0)),2.72,.068);
    assert.ok(atlas.photoKeys.includes(b.i+'_'+b.garageEntry));
  }
  assert.ok(grid.contains(...f.at(f.L/2,-.25))&&!grid.contains(...f.at(f.L/2,.25)));
  console.log({id:b.i,top,panels,total,strips,arc});
}
