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

import {loggia87,approach87} from '../src/engine/estateApproaches87.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep} from '../src/engine/drivingCollision.js';
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const b=find(2378),info=blockInfo(b),{positions}=blockEntrance(b,null,terrain(b));
const pts=[];
const joint=info.edges[3].len;
for(const i of [3,4]){
  wallPoints(b,i,(x,h,v,r,g,blue)=>{
    const u=i===3?x:x+joint;
    // The survey plane diverges by about 0.016 m per metre from
    // edge 3. Edge 4 is rotated by approximately 0.0045 radians.
    const d=v+1.652-.016*u+(i===4?.0045*x:0);
    pts.push({u,h,d,r,g,blue});
  });
}
test('Hostinského 1793 has three pairs of green loggias supported all the way to grade',()=>{
 assert.ok(atlas.photoKeys.includes('2378_5')&&atlas.facades['2378_5']);
 assert.ok(!atlas.photoKeys.includes('2378_3')&&!atlas.photoKeys.includes('2378_4'));
 const fronts=[3,4].map(i=>paint(b,i));
 const vents=fronts.flat().filter(c=>c.cellar);
 assert.equal(vents.length,10);
 assert.equal(vents.filter(c=>c.inferred).length,5);
 assert.equal(vents.filter(c=>c.panes===2).length,6);
 assert.ok(vents.every(c=>c.b>=1.75&&c.t===2.63));
 const piers=[];
 for(const [k,cells] of fronts.entries()){
   const i=k+3;
   const decks=cells.filter(c=>c.pier87);
   assert.equal(decks.length,18);
   for(const c of decks){
     const x=(c.l+c.r)/2+(k?joint:0),boxes=[];
     assert.ok(loggia87(b,i,c,builder,b.yg+.14,terrain(b),{addPolygon:p=>piers.push(p)},
      (mat,...values)=>boxes.push(values),{}));
     assert.ok(boxes.every(q=>q.every(Number.isFinite)&&q.slice(3).every(n=>n>0)));
     const d=boxes[0][5];
     near(d,1.49);
     if(c.row)continue;
     const nearAxis=pts.filter(p=>Math.abs(p.u-x)<1.50&&p.h>3.5&&p.h<16);
     assert.ok(nearAxis.filter(p=>Math.abs(p.d-d)<.19).length>100);
     for(const side of [-1,1]){
       const support=pts.filter(p=>Math.abs(p.u-x-1.6*side)<.43&&p.d>.21&&p.d<d+.19&&p.h>.68&&p.h<2.77);
       assert.ok(support.length>=5);
     }
   }
 }
 assert.equal(piers.length,12);
});
test('The three covered steps match the street return, without a second canopy or a phantom door at the wall joint',()=>{
 const old=structuredClone(b),grid=new SpatialCollisionGrid(),polys=[];
 const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);grid.addPolygon(p);}},atlas);
 assert.equal(positions.length,3);
 assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch').count,3);
 assert.equal(polys.length,16);
 for(const {edge:i,x} of positions){
   const u=x+(i===3?0:joint);
   const traced=pts.filter(p=>Math.abs(p.u-u)<1.29);
   const doors=traced.filter(p=>p.h>.4&&p.h<1.6&&Math.abs(p.d)<.42&&p.blue>122&&p.g>92);
   assert.ok(doors.length>4);
   if(i===3)assert.ok(doors.filter(p=>p.u<u-.66).length>=12);
   const leaf=doors.filter(p=>i!==3||p.u>=u-.66);
   near(median(leaf.map(p=>p.u)),u,.28);
   const [a,t]=b.p[i],{tx,tz}=info.edges[i];
   const at=v=>({x:a+tx*x-tz*v,z:t+tz*x+tx*v});
   const boxData=[];
   const base=approach87(b,i,x,terrain(b),(m,...q)=>boxData.push(q),{},{},
     {addPolygon(p){assert.ok(polys.some(q=>JSON.stringify(q)===JSON.stringify(p)));}});
   const ramp=boxData[2],foot=ramp[2]+ramp[5]/2;
   const grade=at(foot);
   near(base-terrain(b)(grade.x,grade.z),.32);
   const level=(lo,hi)=>{
     const h=traced.filter(p=>p.d>lo&&p.d<hi&&p.h<.48&&p.h>-.27).map(p=>p.h);
     assert.ok(h.length>6);
     return median(h);
   };
   const porch=level(.33,1.93),pavement=level(foot+.19,foot+.88);
   near(porch-pavement,.32,.025);
   near(level(foot-.46,foot-.03)-pavement,.16,.025);
   const edge=at(foot+.012),hull=vehicleHull({width:1.94,length:4.52});
   for(const dir of [-1,1]){
     const car={pos:at(foot+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
     assert.equal(driveStep(grid,car,dir*8,0),1);
     near((car.pos.z-edge.z)*tx-(car.pos.x-edge.x)*tz,hull.l);
     assert.equal(driveStep(grid,car,-dir,0),0);
   }
 }
 assert.deepEqual(b,old);
});
