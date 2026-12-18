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

import {dobsinskehoEntry80,dobsinskehoDeck80} from '../src/engine/estateApproaches80.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,armLength} from '../src/engine/drivingCollision.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const close=(a,b)=>Math.abs(a-b)<.0003;
const mid=c=>(c.l+c.r)/2;
const ids=[2358,2361];
test('Dobšinského 1527 and 1529: two distinct courtyard approaches per slab opposite the two high flights',()=>{
  for(const id of ids){
    const b=find(id);
    const {positions,stairs}=blockEntrance(b,null,terrain(b));
    assert.deepEqual(positions,b.series.entrances);
    assert.deepEqual(positions.map(q=>q.edge),[3,3,1,1]);
    assert.ok(stairs.slice(0,2).every(s=>s.count>=8));
    assert.ok(stairs.slice(2).every(s=>!s));
    const pts=[];
    wallPoints(b,1,(x,h,d)=>pts.push([x,h,d]));
    for(const{x:u}of positions.slice(2)){
      const on=pts.filter(([x])=>Math.abs(x-u)<.69);
      const top=on.filter(([,h,d])=>h<.83&&h>0&&d>-.22&&d<.79).map(p=>p[1]);
      const low=on.filter(([,h,d])=>h<.83&&h>0&&d>1.17&&d<1.6).map(p=>p[1]);
      const cover=pts.filter(([x,h,d])=>Math.abs(x-u)<1.9&&h>2.42&&h<3.49&&d>.18&&d<1.35);
      const rail=pts.filter(([x,h,d])=>Math.abs(x-u+1.22)<.18&&h>.73&&h<1.8&&d>.02&&d<1.46);
      assert.ok(top.length>=10&&low.length>=4&&cover.length>=44&&rail.length>=8);
      const entry=dobsinskehoEntry80(b,1,u,()=>0,()=>{},'trim','frame','iron',grid);
      assert.ok(close(entry.base,median(top)-median(low)));
      assert.ok(close(entry.base,id===2358?.16:0));
    }
  }
});
test('Staggered stair openings, service triplets, shutters and two different balcony depths',()=>{
  let lights=0,hits=0,stacks=0;
  for(const id of ids){
    const b=find(id);
    for(const i of [1,3]){
      const cells=paint(b,i),pts=[];
      assert.ok(atlas.facades[id+'_'+i]);
      wallPoints(b,i,(x,h,d)=>pts.push([x,h,d]));
      const vents=cells.filter(q=>q.cellar);
      assert.equal(vents.length,24);
      assert.ok(vents.every(c=>c.panes===1&&c.skol60));
      for(const q of vents){
        lights++;
        if(pts.filter(([x,h,d])=>Math.abs(x-mid(q))<.32&&h>1.44&&h<2.83&&d<-.48&&d>-.95).length>=3)hits++;
      }
      const doors=b.series.entrances.filter(d=>d.edge===i);
      for(const d of doors)assert.ok(vents.every(q=>Math.abs(mid(q)-d.x)>2.43));
      if(i===1){
        assert.equal(cells.filter(c=>c.shutter80).length,id===2358?5:0);
        const decks=cells.filter(c=>c.deck80);
        assert.equal(decks.length,20);
        for(const q of decks.filter(c=>c.row===0)){
          const returns=pts.filter(([x,h,d])=>Math.abs(x-mid(q))<1.65&&h>3.32&&h<12.5&&d>.22&&d<1.5);
          const far=returns.filter(([,h,d])=>d>1.15);
          assert.ok(returns.length>=170);
          assert.ok(id===2358?far.length===0:far.length>=69);
          const parts=[];
          assert.ok(dobsinskehoDeck80(b,1,q,builder,b.yg+.14,(key,...a)=>parts.push(a),'trim'));
          assert.ok(parts.every(a=>a.every(Number.isFinite)&&a.slice(3).every(n=>n>0)));
          assert.ok(close(parts[0][5],id===2358?.93:1.68));
          stacks++;
        }
      }else{
        for(const{x:u} of doors){
          const landings=cells.filter(c=>c.landing80&&Math.abs(mid(c)-u)<.05);
          assert.equal(landings.length,4);
          for(const q of landings){
            const measured=pts.filter(([x,h,d])=>Math.abs(x-u)<1.14&&Math.abs(h-(q.b+q.t)/2)<.55&&d<-.51&&d>-.95);
            assert.ok(measured.length>=15&&close(q.t-q.b,.8)&&q.panes===2);
          }
        }
      }
    }
  }
  assert.equal(stacks,8);
  assert.equal(lights,96);
  assert.equal(hits,93);
});
test('Each additional entrance is covered, reachable and protected against reversing into the step or rail',()=>{
  const hull=vehicleHull({width:1.94,length:4.52});
  for(const id of ids){
    const b=find(id),obstacles=new SpatialCollisionGrid(),solids=[];
    const mesh=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){solids.push(p);obstacles.addPolygon(p);}},atlas);
    assert.equal(solids.length,5);
    const doors=mesh.children.find(c=>c.material.name==='shopDoorArch');
    assert.equal(doors.count,4);
    const transforms=doors.instanceMatrix.array;
    for(const {x:u} of b.series.entrances.filter(d=>d.court80)){
      const poly=[];
      const entry=dobsinskehoEntry80(b,1,u,terrain(b),(key,...a)=>{
        assert.ok(a.every(Number.isFinite)&&a.slice(3).every(n=>n>0));
      },'trim','frame','iron',{addPolygon(p){poly.push(p)}});
      assert.equal(poly.length,1);
      const [x,z]=b.p[1],{tx,tz}=blockInfo(b).edges[1];
      const at=(d,s=0)=>({x:x+tx*(u+s)-tz*d,z:z+tz*(u+s)+tx*d});
      assert.ok([0,16,32,48].some(k=>close(transforms[k+12],at(.055).x)&&close(transforms[k+14],at(.055).z)&&
        close(transforms[k+13],entry.base+b.yg+.14+1.10)));
      const width=id===2358?1.652:1.078;
      assert.ok(close(entry.width,width));
      const [ax,az]=poly[0][1],end=(az-z)*tx-(ax-x)*tz,off=id===2358?0:-1.177;
      const foot=at(end,off);
      assert.ok(close(armLength(obstacles,at(end+3,off),at(end-1,off),.2),2.8));
      for(const dir of [-1,1]){
        const car={pos:at(end+hull.l+1,off),hull,heading:Math.atan2(dir*tz,-dir*tx)};
        assert.equal(driveStep(obstacles,car,dir*8,0),1);
        assert.ok(close((car.pos.z-foot.z)*tx-(car.pos.x-foot.x)*tz,hull.l));
        assert.equal(driveStep(obstacles,car,-dir,0),0);
      }
    }
  }
});
