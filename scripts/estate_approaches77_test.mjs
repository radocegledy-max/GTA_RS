import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
const terrain=b=>(x,z)=>dem.surfaceAt(x,z)-b.yg-.14;
const builder={addQuad(){},addPanel(){},addTri(){}};
const grid={addPolygon(){},addOrientedBox(){}};
function paint(b,i,portal){
  const info=blockInfo(b),base=b.yg+.14;
  const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
  const opening=portal?.limits(i);
  const cells=apartmentLayout(b,i,u=>terrain(b)(x+tx*u,z+tz*u))
    .filter(c=>c.kind!=='entrance'&&(!opening||c.b>opening[2]+.16));
  const result=paintEstateFacades50(builder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,cells,[1,1,1],opening);
  for(const c of result){
    assert.ok(c.l>=0&&c.r<=len&&c.t<b.h&&c.b>=.36,b.i+'_'+i);
    assert.ok(result.every(v=>v===c||v.l>=c.r||v.r<=c.l||v.b>=c.t||v.t<=c.b),b.i+'_'+i);
  }
  return result;
}
function scan(tile,inspect){
  const [bx,bz]=read('rs-wall-alignment').registration.bias;
  const data=gunzipSync(file('scan-tiles/t_'+tile+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const origin=data.readFloatLE(8+j*4),f=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>{
      val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535;
      return origin+val*f;
    };
  });
  const rgb=36+6*size;
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz,data[rgb+k],data[rgb+k+size],data[rgb+k+2*size]);
}


function wallPoints(b,i,inspect,width){
  const [x,z]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length];
  const {tx,tz,len}=blockInfo(b).edges[i];
  for(let a=Math.floor((Math.min(x,x1)-5.0)/80);a<=Math.floor((Math.max(x,x1)+5.0)/80);a++){
    for(let d=Math.floor((Math.min(z,z1)-5.0)/80);d<=Math.floor((Math.max(z,z1)+5.0)/80);d++){
      scan(a+'_'+d,(p,h,q,r,g,blue)=>{
        const u=(p-x)*tx+(q-z)*tz,v=(q-z)*tx-(p-x)*tz;
        if(u>=0&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

import {walkup76} from '../src/engine/estateApproaches76.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,armLength} from '../src/engine/drivingCollision.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const b=find(2202);
test('Jánošíkova 1531: the lowest tier has two balcony slabs, two ordinary windows and a second facade without a low deck',()=>{
  assert.ok(atlas.photoKeys.includes('2202_2')&&atlas.facades['2202_0']);
  for(const [i,columns] of [[0,[2]],[2,[1,3,5,7]]]){
    const cells=paint(b,i);
    assert.equal(cells.filter(c=>c.cellar).length,i===0?9:14);
    assert.equal(cells.filter(c=>c.balcony).length,i===0?4:10);
    assert.equal(cells.filter(c=>c.shutter77).length,i===0?3:2);
    assert.equal(cells.filter(c=>c.inferred).length,i===0?0:1);
    const decks=cells.filter(c=>c.balcony);
    assert.ok(decks.every(c=>c.deck56==='rail'&&c.deck>=1.43&&c.deck<1.50));
    const targets=columns.map(axis=>{
      const c=cells.find(c=>c.row===0&&c.axis===axis);
      return {x:(c.l+c.r)/2,axis,v:[0,0,0]};
    });
    const fans=i===0?[[9.67,9.34],[15.48,2.24]]:[[8.56,3.21],[12.68,3.21],[19.95,9.12]];
    const count=fans.map(()=>0);
    wallPoints(b,i,(x,h,d)=>{
      if(d>-.32&&d<.45)fans.forEach(([u,y],k)=>{
        if(Math.abs(x-u)<.59&&Math.abs(h-y)<.6)count[k]++;
      });
      if(d<=-.21||d>=.48)return;
      for(const p of targets)if(Math.abs(x-p.x)<.78){
        if(h>1.46&&h<2.66)p.v[0]++;
        if(h>4.33&&h<5.62)p.v[1]++;
        if(h>7.22&&h<8.53)p.v[2]++;
      }
    });
    for(const {v,axis} of targets){
      const low=i===2&&(axis===3||axis===5);
      assert.ok(v[1]>=19&&v[2]>=19);
      assert.ok(low?v[0]>=16:v[0]===0);
      assert.equal(cells.find(c=>c.row===0&&c.axis===axis).balcony,low);
    }
    assert.ok(count.every(n=>n>=5));
    for(const [u,y] of fans)
      assert.ok(cells.every(c=>c.l>=u+.37||c.r<=u-.37||c.t<=y-.32||c.b>=y+.28));
  }
  const stair=paint(b,0).filter(c=>c.landing77);
  assert.deepEqual(stair.map(c=>c.b),[3.04,6,9.15]);
  assert.ok(stair[2].shutter77&&!stair[2].balcony);
});
test('Both entrance axes have an upper threshold and a separate pavement return',()=>{
  for(const {edge:i,x} of b.series.entrances){
    const high=[],low=[];
    wallPoints(b,i,(u,h,d)=>{
      if(Math.abs(u-x)>.82||h>1.2)return;
      if(i===0?d>-.37&&d<.025:d>-.79&&d<-.42)high.push(h);
      if(i===0?d>.89&&d<1.6:d>.32&&d<.97)low.push(h);
    },i===6?2.06:undefined);
    const base=walkup76(b,i,x,()=>0,()=>{},'trim','frame',grid);
    assert.ok(high.length>=7&&low.length>=12);
    assert.ok(Math.abs(median(high)-median(low)-base)<.01);
  }
});
test('The two low thresholds meet the top treads and both ends of a car stop outside the lower step',()=>{
  const hull=vehicleHull({width:1.94,length:4.52});
  const close=(a,b)=>Math.abs(a-b)<.0003;
  for(const id of [2202]){
    const b=find(id),obstacles=new SpatialCollisionGrid(),solids=[];
    const mesh=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){solids.push(p);obstacles.addPolygon(p);}},atlas);
    assert.equal(solids.length,3);
    const doors=mesh.children.find(q=>q.material.name==='shopDoorArch');
    assert.equal(doors.count,2);
    const transforms=doors.instanceMatrix.array;
    for(const {edge:i,x:u} of b.series.entrances){
      const parts=[],poly=[];
      const base=walkup76(b,i,u,terrain(b),(key,...args)=>{
        if(key==='concrete'&&args[3]>1.80)parts.push(args);
        assert.ok(args.every(Number.isFinite)&&args.slice(3).every(x=>x>0));
      },'concrete','edgeTrim',{addPolygon(p){poly.push(p);}});
      assert.equal(parts.length,i===0?3:2);
      assert.ok(close(parts[0][1]+parts[0][4]/2,base));
      assert.ok(solids.some(p=>p.length===4&&p.every(([x,z],k)=>close(x,poly[0][k][0])&&close(z,poly[0][k][1]))));
      const {tx,tz}=blockInfo(b).edges[i],[a,t]=b.p[i];
      const at=v=>({x:a+tx*u-tz*v,z:t+tz*u+tx*v});
      const {x,z}=at(.055);
      assert.ok([0,16].some(k=>close(transforms[k+12],x)&&close(transforms[k+14],z)&&
        close(transforms[k+13],base+b.yg+.14+1.10)));
      const last=parts.at(-1),end=last[2]+last[5]/2+.012;
      const foot=at(end);
      assert.ok(close(armLength(obstacles,at(end+3),at(end-1),.2),2.8));
      for(const dir of [-1,1]){
        const car={pos:at(end+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
        assert.equal(driveStep(obstacles,car,dir*8,0),1);
        assert.ok(close((car.pos.z-foot.z)*tx-(car.pos.x-foot.x)*tz,hull.l));
        assert.equal(driveStep(obstacles,car,-dir,0),0);
      }
    }
  }
});
