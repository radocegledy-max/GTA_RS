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

import {deck85,threshold85} from '../src/engine/estateApproaches85.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep} from '../src/engine/drivingCollision.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);
for(const [id,front,high,shift1,shift2] of [[2354,1,[3,4],.48,.38],[2379,3,[1],.44,.49],[2380,2,[0],1.49,1.13]]){
 const b=find(id),info=blockInfo(b);
 const {positions,stairs}=blockEntrance(b,null,terrain(b));
 const traces={};
 for(const i of [front,...high]){
   const pts=traces[i]=[];
   wallPoints(b,i,(x,h,v,r,g,blue)=>{
     const d=v+(i===front?shift1:shift2);
     pts.push({x,h,d,r,g,blue});
   });
 }
 const frontBays=paint(b,front),rears=high.flatMap(i=>paint(b,i));
 const decks=frontBays.filter(c=>c.deck85);
 const vents=[...frontBays,...rears].filter(c=>c.cellar);
 test('Five aligned rows, four surveyed loggia axes and two distinct service grids, '+id,()=>{
  const keys=id===2354?['2354_0','2354_2']:[id===2379?'2379_0':'2380_1'];
  for(const k of keys)assert.ok(atlas.photoKeys.includes(k)&&atlas.facades[k]);
  assert.equal(vents.length,id===2354?46:48);
  assert.equal(vents.filter(c=>c.inferred).length,id===2354?3:id===2379?18:48);
  const stairLights=rears.filter(c=>c.landing85);
  assert.equal(stairLights.length,8);
  assert.ok(stairLights.every(c=>c.row>=1&&c.panes===2&&c.b>5));
  if(id===2354)for(const i of [0,2])assert.ok(paint(b,i).every(c=>!c.cellar));
  assert.equal(decks.length,20);
  for(const c of decks.filter(c=>!c.row)){
   const pts=traces[front].filter(p=>Math.abs(p.x-(c.l+c.r)/2)<1.65&&p.h>3.32&&p.h<16.6&&p.d>.66&&p.d<1.27);
   const slabs=[];
   assert.ok(deck85(b,front,c,builder,b.yg+.14,(mat,...values)=>slabs.push(values),{}));
   const depth=slabs[0][5];
   assert.ok(pts.length>200);
   assert.ok(pts.filter(p=>Math.abs(p.d-depth)<.125).length>=50);
   assert.ok(slabs.every(v=>v.every(Number.isFinite)&&v.slice(3).every(n=>n>0)));
  }
 });
 test('Opposite entrances remain clear, and each surveyed change of grade has a corresponding flight, '+id,()=>{
  assert.equal(positions.length,4);
  assert.equal(positions.filter(d=>d.low85).length,2);
  assert.equal(stairs.filter(Boolean).length,id===2354?2:4);
  const old=structuredClone(b),grid=new SpatialCollisionGrid(),polys=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);grid.addPolygon(p);}},atlas);
  assert.equal(polys.length,5);
  const doors=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(doors.count,4);
 for(const [j,{x,edge:i,low85:low}] of positions.entries()){
   const pts=traces[i].filter(p=>Math.abs(p.x-x)<.86);
   const upper=pts.filter(p=>p.d>(low?.23:id===2354?.69:2.08)&&p.d<(low?.99:id===2354?1.31:2.72)&&p.h<2.31);
   const lower=pts.filter(p=>p.d>(low?(id===2354?1.58:2.22):id===2354?3.52:4.85)&&p.d<(low?(id===2354?2.16:3.26):id===2354?4.7:5.54)&&p.h<1.07);
   const slab=pts.filter(p=>p.d>.56&&p.d<1.75&&p.h>2.65&&p.h<3.51);
   const jamb=pts.filter(p=>Math.abs(p.d-stairs[j]?.back)<.19&&p.h>2.32&&p.h<4.2);
   const rise=low?(id===2354?.16:.64):id===2354?1.44:id===2379?1.76:1.61;
   if(id!==2380||low||j===0){
    assert.ok(upper.length>=7&&lower.length>=7);
    const diff=median(upper.map(q=>q.h))-median(lower.map(q=>q.h));
    // The front edge of the top platform is already one or two
    // treads lower in the oblique pass. Check both section limits.
    const extent=Math.max(...upper.map(q=>q.h))-median(lower.map(q=>q.h));
    assert.ok(diff<=rise+.17&&extent>rise-.18,id+' '+j+' '+extent);
    if(low)assert.ok(slab.length>=9);
    else assert.ok(jamb.length>=26);
   }else{
    // The upper entry on 1717. Trees hide the upper landing. Use the other rise
    // while preserving the separately surveyed entrance axis.
    near(stairs[j].step,stairs[0].step);
   }
   const [a,t]=b.p[i],{tx,tz}=info.edges[i];
   const at=v=>({x:a+tx*x-tz*v,z:t+tz*x+tx*v});
   if(stairs[j]){
     const s=stairs[j];
     near(s.step*s.count,rise);
     near(s.back,low||id===2354?0:id===2379?1.38:1.16);
   }else{
     const p=[];
     const base=threshold85(b,x,terrain(b),()=>{},{},{},{addPolygon:q=>p.push(q)});
     const edge=at(1.18),hull=vehicleHull({width:1.94,length:4.52});
     near(base-terrain(b)(edge.x,edge.z),rise);
     assert.deepEqual(polys.find(q=>q[0][0]===p[0][0][0]),p[0]);
     for(const dir of [-1,1]){
       const car={pos:at(1.18+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
       assert.equal(driveStep(grid,car,dir*8,0),1);
       near((car.pos.z-edge.z)*tx-(car.pos.x-edge.x)*tz,hull.l);
       assert.equal(driveStep(grid,car,-dir,0),0);
     }
   }
  }
  assert.deepEqual(b,old);
 });
}

test('P. Hostinského 1717: the green gable rectangle stops below the top band',()=>{
  const b=find(2380),info=blockInfo(b),i=1;
  const [x,z]=b.p[i],{tx,tz,len}=info.edges[i],base=b.yg+.14;
  const patches=[],green=[];
  wallPoints(b,i,(u,h,v,r,g,blue)=>{
    if(v> -1.2&&v<-.28&&u<8&&g>r+14&&g>blue+2&&h>4&&h<18)green.push([u,h]);
  });
  const mesh={...builder,addQuad(key,a,c,d,e,...rest){
    const u=p=>(p[0]-x)*tx+(p[2]-z)*tz;
    patches.push({l:u(a),r:u(c),b:a[1]-base,t:d[1]-base,rgb:rest[5]});
  }};
  const cells=paintEstateFacades50(mesh,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,[],[1,1,1],null);
  assert.equal(cells.length,0);
  const fields=patches.filter(p=>p.rgb[1]>p.rgb[0]+.15&&p.rgb[1]>p.rgb[2]+.15);
  assert.ok(green.length>=110);
  const hits=green.filter(([x,h])=>fields.some(p=>{
    const u=len*(x-1.13)/(len-2.62);
    return u>p.l-.12&&u<p.r+.12&&h>p.b-.10&&h<p.t+.10;
  }));
  assert.ok(hits.length>green.length*.89);
  assert.ok(fields.every(p=>p.t<16&&p.b>6.8));
  assert.ok(patches.some(p=>p.rgb[0]<.36&&p.b>2.6&&Math.abs(p.r-len)<.01));
});
