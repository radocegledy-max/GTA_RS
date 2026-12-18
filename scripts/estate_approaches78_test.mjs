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

import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,armLength} from '../src/engine/drivingCollision.js';
import {stairOpening} from '../src/engine/blockStairs.js';
import {prepareBartok78} from '../src/engine/estateApproaches78.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const close=(a,b)=>Math.abs(a-b)<.0003;
const b=find(2542);
test('B. Bartóka 1057: five rows above the service band, two paired and two single recessed stacks',()=>{
  assert.ok(atlas.photoKeys.includes('2542_2')&&atlas.photoKeys.includes('2542_12'));
  const info=blockInfo(b);
  assert.equal(info.floors,5);
  assert.equal(b.h,18.41);
  assert.ok(info.basement);
  let count=0,supported=0;
  for(const [i,columns] of [[2,[1,2]],[7,[1,2]],[12,[1]],[16,[0]]]){
    const cells=paint(b,i);
    const lights=cells.filter(c=>c.cellar),decks=cells.filter(c=>c.balcony);
    const first=cells.filter(c=>c.row===0);
    assert.equal(first.length,2*columns.length);
    assert.equal(lights.length,first.length*3);
    assert.equal(decks.length,5*columns.length);
    assert.ok(decks.every(c=>c.detail56==='inset'&&columns.includes(c.axis)));
    assert.ok(lights.every(c=>c.b===1.38&&c.t===2.4&&c.panes===1));
    const hits=lights.map(()=>0),deep=first.map(()=>0);
    wallPoints(b,i,(x,h,d)=>{
      if(h>1.55&&h<2.78&&d<-.675&&d>-.95){
        lights.forEach((c,j)=>{if(Math.abs(x-(c.l+c.r)/2)<.28)hits[j]++});
      }
      if(h>3.64&&h<14.25&&d<-1.11&&d>-2.84){
        first.forEach((c,j)=>{if(Math.abs(x-(c.l+c.r)/2)<1.17)deep[j]++});
      }
    });
    first.forEach((c,j)=>{
      assert.ok(c.balcony?deep[j]>=75:deep[j]<=16);
      assert.equal(cells.filter(q=>q.axis===c.axis&&q.balcony===c.balcony).length,5);
    });
    assert.ok(lights.every((c,k)=>(hits[k]<3)===Boolean(c.inferred)));
    count+=lights.length;
    supported+=hits.filter(n=>n>=3).length;
  }
  assert.equal(count,36);
  assert.equal(supported,34);
  assert.ok(paint(b,14).every(c=>!c.cellar&&!c.balcony&&c.source==='block'));
  for(const i of [0,4,5,9,10])assert.equal(paint(b,i).length,0);
  const old=structuredClone(b.series);
  prepareBartok78([b]);
  assert.deepEqual(b.series,old);
});

test('All three shaded entrance axes show a recessed door and a 22 cm rise against the local path',()=>{
  const {positions,stairs}=blockEntrance(b,null,terrain(b));
  assert.deepEqual(positions.map(d=>d.edge),[0,4,9]);
  const entries=positions.map((d,k)=>({...d,stairs:stairs[k]}));
  for(const {edge:i,x,span,stairs:s} of entries){
    const high=[],low=[],leaf=[];
    wallPoints(b,i,(u,h,d)=>{
      if(Math.abs(u-x)>.72)return;
      if(h>-.6&&h<.6){
        if(d> -1.27&&d<-.28)high.push(h);
        if(d>1.6&&d<2.14)low.push(h);
      }
      if(Math.abs(u-x)<.44&&d>-1.9&&d<.4&&h>.65&&h<2.35)leaf.push(d);
    },span);
    assert.ok(high.length>=6&&low.length>=9&&leaf.length>=17);
    assert.ok(close(median(high)-median(low),s.base-s.ground));
    assert.ok(median(leaf)<-1.42&&s.back< -1.16);
    assert.ok(s.low78&&s.count===2&&s.step===.11);
    if(span){
      const edges=blockInfo(b).edges;
      const left=stairOpening(entries,i,edges[i].len),right=stairOpening(entries,i+1,edges[i+1].len);
      assert.ok(close(left[1],edges[i].len)&&right[0]===0);
      assert.ok(close(right[1]+left[1]-left[0],s.half*2+.12));
    }
  }
});

test('Three recessed doors meet their landings, two split wall segments, three collision volumes',()=>{
  const hull=vehicleHull({width:1.94,length:4.52});
  const obstacles=new SpatialCollisionGrid(),solids=[];
  const mesh=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){solids.push(p);obstacles.addPolygon(p);}},atlas);
  assert.equal(solids.length,4);
  const doors=mesh.children.find(q=>q.material.name==='shopDoorArch');
  assert.equal(doors.count,3);
  const transforms=doors.instanceMatrix.array;
  const {positions,stairs}=blockEntrance(b,null,terrain(b));
  for(const [j,{edge:i,x:u}] of positions.entries()){
    const s=stairs[j],{tx,tz}=blockInfo(b).edges[i],[a,t]=b.p[i];
    const at=v=>({x:a+tx*u-tz*v,z:t+tz*u+tx*v});
    const {x,z}=at(s.back+.055);
    assert.ok([0,16,32].some(k=>close(transforms[k+12],x)&&close(transforms[k+14],z)&&
      close(transforms[k+13],s.base+b.yg+.14+1.10)));
    const end=s.foot+.02,foot=at(end);
    assert.ok(close(armLength(obstacles,at(end+3),at(end-1),.2),2.8));
    for(const dir of [-1,1]){
      const car={pos:at(end+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
      assert.equal(driveStep(obstacles,car,dir*8,0),1);
      assert.ok(close((car.pos.z-foot.z)*tx-(car.pos.x-foot.x)*tz,hull.l));
      assert.equal(driveStep(obstacles,car,-dir,0),0);
    }
  }
});
