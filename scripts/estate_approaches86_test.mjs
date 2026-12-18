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

import {step86} from '../src/engine/estateApproaches86.js';
import {renderEstateBay56} from '../src/engine/estateFacades56.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep} from '../src/engine/drivingCollision.js';
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
for(const [id,rear,offset] of [[2356,6,.52],[2363,2,.38]]){
 const first=id===2356,b=find(id),info=blockInfo(b);
 const {positions}=blockEntrance(b,null,terrain(b));
 const front=paint(b,0),back=paint(b,rear),pts=[];
 wallPoints(b,0,(x,h,v,r,g,blue)=>pts.push({x,h,d:v+offset,l:(r+g+blue)/3}));
 const [a,t]=b.p[0],{tx,tz}=info.edges[0];
 test('Dobšinského '+id+' has twenty inset loggias and paired small service lights',()=>{
   assert.ok(atlas.facades[id+'_0']);
   assert.ok(!atlas.photoKeys.includes(id+'_0'));
   if(!first)assert.ok(atlas.photoKeys.includes('2363_6'));
   assert.ok(paint(b,first?7:6).every(c=>!c.cellar));
   const service=[...front,...back].filter(c=>c.cellar);
   assert.equal(service.length,32);
   assert.equal(service.filter(c=>c.inferred).length,first?15:20);
   assert.ok(service.every(c=>c.t-c.b<.48&&c.b>2.66&&c.panes===1));
   const landing=back.filter(c=>c.landing86);
   assert.equal(landing.length,8);
   assert.equal(landing.filter(c=>c.inferred).length,first?6:8);
   assert.ok(landing.every(c=>c.b>6&&c.row>=1));
   const insets=front.filter(c=>c.balcony);
   assert.deepEqual(insets.filter(c=>c.enclosed86).map(c=>[c.axis,c.row]),first?[[9,0]]:[[0,1]]);
   assert.equal(insets.length,20);
   for(const c of insets){
     assert.equal(c.detail56,'inset');
     const depth=[],mesh={addQuad(key,...vs){
       for(const [x,y,z] of vs.slice(0,4))depth.push((z-t)*tx-(x-a)*tz);
     }};
     const boxes=[];
     assert.ok(renderEstateBay56(b,0,c,mesh,b.yg+.14,(mat,...values)=>boxes.push(values),{},{},{}));
     assert.ok(boxes.every(([x,h,d,w,H,D])=>Number.isFinite(x+h+d+w+H+D)&&Math.min(w,H,D)>0&&d+D/2<0));
     assert.ok(Math.max(...depth)<.00001);
     near(Math.min(...depth),-1.38);
     if(!c.row){
       const stack=pts.filter(p=>Math.abs(p.x-(c.l+c.r)/2)<1.42&&p.h>4&&p.h<16);
       const recess=stack.filter(p=>Math.abs(p.d+1.38)<.19);
       assert.ok(recess.length>50);
       assert.ok(recess.length>stack.filter(p=>p.d>.86&&p.d<1.46).length);
     }
   }
 });
 test('Dobšinského '+id+' places each door to the right of a scanned canopy and protects the raised approach',()=>{
   const before=structuredClone(b),grid=new SpatialCollisionGrid(),polys=[];
   const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);grid.addPolygon(p);}},atlas);
   assert.equal(group.children.find(o=>o.material?.name==='shopDoorArch').count,2);
   assert.equal(positions.length,2);
   assert.equal(polys.length,3);
   for(const {x,edge} of positions){
     assert.equal(edge,0);
     const mid=x-(first?1.01:.98),depth=first?1.79:1.55;
     const dark=pts.filter(p=>Math.abs(p.x-mid)<1.57&&Math.abs(p.d)<.30&&p.h>1.82&&p.h<3.22&&p.l<55);
     assert.ok(dark.length>=6);
     near(median(dark.map(p=>p.x)),x,.18);
     const cover=pts.filter(p=>Math.abs(p.x-mid)<2.06&&p.d>.71&&p.d<1.48&&p.h>3.32&&p.h<3.96);
     assert.ok(cover.length>25);
     assert.ok(cover.some(p=>p.x<mid-1.4)&&cover.some(p=>p.x>mid+1.4));
     const grade=pts.filter(p=>Math.abs(p.x-mid)<1.74&&p.h<1.27&&p.h>.25);
     const walk=grade.filter(p=>p.d>2.05&&p.d<2.8),top=grade.filter(p=>p.d>.18&&p.d<.82);
     assert.ok(walk.length>=20&&top.length>=10);
     const base=step86(b,x,terrain(b),()=>{},{},{},{},{addPolygon:p=>assert.ok(polys.some(q=>JSON.stringify(q)===JSON.stringify(p)))});
     const at=v=>({x:a+tx*mid-tz*v,z:t+tz*mid+tx*v});
     const toe=at(depth),edgePt=at(depth+.013);
     const rise=base-terrain(b)(toe.x,toe.z);
     near(rise,first?.16:.32);
     near(median(top.map(p=>p.h))-median(walk.map(p=>p.h)),rise,.05);
     const hull=vehicleHull({width:1.94,length:4.52});
     for(const dir of [-1,1]){
       const car={pos:at(depth+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
       assert.equal(driveStep(grid,car,dir*8,0),1);
       near((car.pos.z-edgePt.z)*tx-(car.pos.x-edgePt.x)*tz,hull.l);
       assert.equal(driveStep(grid,car,-dir,0),0);
     }
   }
   assert.deepEqual(b,before);
 });
}
