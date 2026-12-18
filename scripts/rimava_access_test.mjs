import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {blockInfo,apartmentLayout} from '../src/engine/blockLayout.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {rimavaShell} from '../src/engine/rimavaAccess.js';
import {vehicleHull,driveStep} from '../src/engine/drivingCollision.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(_,name)=>({name})});
const counts={2309:3,2310:8,2350:12};
const close=(a,b)=>Math.abs(a-b)<.001;

test('Rimava keeps its registered rings but stairs stop at the entrance landing',()=>{
  let total=0;
  for(const b of models){
    const original=JSON.stringify(b.p);
    const shell=rimavaShell(b);
    if(!(b.i in counts)){
      assert.equal(b,shell);
      continue;
    }
    const n=counts[b.i]*2;
    assert.equal(shell.rimavaFlights.length,n);
    assert.equal(rimavaShell(shell),shell);
    assert.equal(shell.p.length,b.p.length);
    assert.equal(shell.series.floors,8);
    assert.equal(shell.h,b.h);
    for(const e of blockInfo(b).edges){
      if(!e.ref?.windows.length)continue;
      assert.deepEqual(apartmentLayout(shell,e.i,()=>0),apartmentLayout(b,e.i,()=>0));
    }
    const grid=new SpatialCollisionGrid(),colliders=[];
    const mesh=buildLoD3Buildings([b],dem,mats,{
      addPanel(){},addTri(){},addQuad(key,...args){
        for(const v of args.slice(0,4))assert.ok(v.every(Number.isFinite));
      }
    },{addPolygon(p){colliders.push(p);grid.addPolygon(p);}},atlas);
    const doors=mesh.children.find(o=>o.material?.name==='shopDoorArch');
    assert.equal(doors.count,n,b.i);
    assert.equal(colliders.length,n+1);
    assert.equal(JSON.stringify(b.p),original);
    const transforms=doors.instanceMatrix.array;
    for(const [j,{x,z,tx,tz,courtyard,left,right}] of shell.rimavaFlights.entries()){
      total++;
      const nx=-tz,nz=tx;
      for(let k=left;k!==right;k=(k+1)%b.p.length){
        assert.ok(close((shell.p[k][0]-x)*nx+(shell.p[k][1]-z)*nz,0));
      }
      const end=(colliders[j+1][1][0]-x)*nx+(colliders[j+1][1][1]-z)*nz;
      const foot=end-.02;
      const ground=dem.surfaceAt(x+foot*nx,z+foot*nz);
      const rise=courtyard?(b.i===2350?1.79:2.06):(b.i===2350?.85:.67);
      const row=j*16;
      assert.ok(close(transforms[row+12],x+.055*nx));
      assert.ok(close(transforms[row+14],z+.055*nz));
      assert.ok(close(transforms[row+13],ground+rise+1.10));
      for(const dir of [-1,1]){
        const hull=vehicleHull({width:1.9,length:4.5});
        const d=end+hull.l+1;
        const car={pos:{x:x+d*nx,z:z+d*nz},hull,heading:Math.atan2(-dir*nx,-dir*nz)};
        assert.equal(driveStep(grid,car,dir*9,0),1,b.i+' flight '+j);
        assert.ok(close((car.pos.x-x)*nx+(car.pos.z-z)*nz,end+hull.l));
        assert.equal(driveStep(grid,car,-dir,0),0);
      }
    }
  }
  assert.equal(total,46);
});
