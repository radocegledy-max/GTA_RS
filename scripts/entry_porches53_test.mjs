// v53: the tower blocks 2234, 2236 and 2311 get the entrance annex the lidar shows.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderEntryPorch53,hasPorch53} from '../src/engine/entryPorches53.js';
import porches from '../src/data/entry-porches53.json' with {type:'json'};
const models=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const inside=(x,z,p)=>{let c=false;for(let i=0,n=p.length;i<n;i++){const a=p[i],b=p[(i+1)%n];
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
assert.deepEqual(Object.keys(porches).sort(),['2234','2236','2311']);
for(const [id,cfg] of Object.entries(porches)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b&&hasPorch53(b)&&cfg.evidence.includes('lidar'),id);
  const quads=[],doors=[],polys=[];
  const builder={addQuad:(key,...a)=>quads.push([key,...a.slice(0,4)])};
  const ok=renderEntryPorch53({...b,c:'tower'},builder,{surfaceAt:()=>0},{addPolygon:p=>polys.push(p)},(...a)=>doors.push(a));
  assert.ok(ok,id);
  assert.equal(doors.length,1);assert.equal(polys.length,1);
  // The annex stands outside the tower, against the measured edge, and the door is on its front.
  const [poly]=polys,cx=poly.reduce((s,q)=>s+q[0],0)/4,cz=poly.reduce((s,q)=>s+q[1],0)/4;
  assert.ok(!inside(cx,cz,b.p),id);
  const [X,,Z,nx,nz,,,,w,h]=doors[0];
  assert.ok(!inside(X,Z,b.p)&&!inside(X+nx,Z+nz,b.p),id);
  assert.ok(w>=1.2&&h>=1.9&&h<cfg.h,id);
  for(const q of quads)for(const pt of q.slice(1))assert.ok(pt.every(Number.isFinite)&&pt[1]<=cfg.h+.2,id);
  // Other buildings and a changed footprint are left alone.
  assert.equal(renderEntryPorch53({...b,i:1},builder,{surfaceAt:()=>0},{addPolygon(){}},()=>{}),false);
  assert.equal(renderEntryPorch53({...b,p:b.p.map(([x,z])=>[x*1.1,z*1.1])},builder,{surfaceAt:()=>0},{addPolygon(){}},()=>{}),false);
}
console.log('Entry porches:',Object.keys(porches).length);
