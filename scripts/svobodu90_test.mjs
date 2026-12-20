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
        if(u>=-2&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

import {prepareSvobodu90,svobodu90} from '../src/engine/svobodu90.js';
const b=find(5872),info=blockInfo(b);
const close=(v,w,tol=1e-5)=>Math.abs(v-w)<tol;
const quantile=(values,t)=>values.sort((a,b)=>a-b)[Math.floor(values.length*t)];
function finish(i){
  const cells=paint(b,i),zones=[];
  svobodu90(b,i,cells,info.edges[i].len,b.h,(...p)=>zones.push(p));
  return zones;
}
const isGreen=([r,g])=>g-r>.24;
test('The two end walls of L. Svobodu 1670 have mirrored motifs, independently located in SRF1',()=>{
  for(const i of [3,1]){
    const L=info.edges[i].len,points=[];
    wallPoints(b,i,(x,h,v,r,g)=>{
      const onWall=i===3?Math.abs(v-1.26+.034*x)<.43:Math.abs(v)<.32;
      if(onWall&&x>1&&x<L-1&&h>5&&h<25.5&&g-r>28)points.push([x,h]);
    });
    const patches=finish(i).filter(q=>isGreen(q[4]));
    assert.equal(patches.length,1);
    const [[l,r,low,top]]=patches;
    assert.equal(paint(b,i).length,0);
    assert.ok(points.length>=(i===3?900:275));
    assert.ok(close(l,quantile(points.map(p=>p[0]),.01),.31));
    assert.ok(close(r,quantile(points.map(p=>p[0]),.99),.31));
    assert.ok(close(low,quantile(points.map(p=>p[1]),.01),.31));
    assert.ok(close(top,quantile(points.map(p=>p[1]),.99),.31));
    assert.ok(points.filter(([x,h])=>x>l-.13&&x<r+.13&&h>low-.13&&h<top+.13).length>points.length*.93);
    assert.equal((l+r)/2<L/2,i===3);
  }
});
test('Window recesses, service row, six green balcony lips per storey and four opaque stair axes',()=>{
  const front=paint(b,2),rear=paint(b,0);
  assert.equal(front.filter(c=>c.cellar).length,14);
  assert.equal(rear.filter(c=>c.cellar).length,18);
  const stair=blockEntrance(b,null,terrain(b));
  assert.equal(stair.positions.length,4);
  for(const [k,{x}] of stair.positions.entries()){
    assert.equal(stair.stairs[k].count,11);
    assert.ok(close(stair.stairs[k].step,.16));
    assert.ok(front.every(c=>x<=c.l-1.6||x>=c.r+1.6));
  }
  const decks=rear.filter(c=>c.balcony);
  assert.equal(decks.length,48);
  assert.equal(decks.filter(c=>c.hood).length,6);
  assert.ok(decks.every(c=>c.skol60&&c.reach===1.13&&c.slabPaint[1]>c.slabPaint[0]+.25));
  for(let n=0;n<8;n++){
    const row=front.filter(c=>c.row===n);
    assert.equal(row.length,14);
    assert.equal(rear.filter(c=>c.row===n).length,18);
    assert.equal(decks.filter(c=>c.row===n).length,6);
    assert.ok(row.every(c=>close(c.b,4.15+2.8*n)));
  }
  const frontPoints=[];
  const L=info.edges[2].len;
  wallPoints(b,2,(x,h,v)=>{
    const u=(x+.02)*L/(L+1.31);
    if(Math.abs(v-.37+.003*x)<.5)frontPoints.push([u,h,v]);
  },L+1.31);
  for(let n=0;n<3;n++){
    const panes=front.filter(c=>c.row===n),low=panes[0].b;
    const axis=frontPoints.filter(([x])=>panes.some(c=>x>c.l+.12&&x<c.r-.12));
    const median=(a,z)=>quantile(axis.filter(([,h])=>h>a&&h<z).map(p=>p[2]),.5);
    assert.ok(median(low+.35,low+1.11)<median(low+1.65,low+2.26)-.09);
  }
  const counts=Array(9).fill(0);
  wallPoints(b,0,(x,h,v,r,g)=>{
    if(v<.23||v>1.17||g-r<24)return;
    for(let n=0;n<=8;n++)if(close(h,3.32+n*2.8,.33))counts[n]++;
  });
  assert.ok(counts.every(n=>n>35));
});
test('All four faces are continuous around the actual holes, no second skin, no layout changes in neighbouring blocks',()=>{
  for(let i=0;i<4;i++){
    const {tx,tz,len:L}=info.edges[i],[x,z]=b.p[i];
    const cells=apartmentLayout(b,i,u=>terrain(b)(x+tx*u,z+tz*u));
    let area=0;
    const recorder={addQuad(key,a,c,d,e){
      const w=Math.hypot(c[0]-a[0],c[2]-a[2]),h=e[1]-a[1];
      assert.ok(w>0&&h>0);
      assert.ok([a,c,d,e].every(p=>close((p[2]-z)*tx-(p[0]-x)*tz,0)));
      area+=w*h;
    }};
    const panes=paintEstateFacades50(recorder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],b.yg+.14,.36,cells,[1,1,1]);
    const holes=panes.reduce((sum,c)=>sum+(c.t-c.b)*(c.r-c.l),0);
    assert.ok(close(area+holes,L*(b.h-.36)));
  }
  const before=structuredClone(b),polygons=[];
  prepareSvobodu90(b);
  const g=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
  assert.equal(polygons.length,5);
  assert.equal(g.children.find(o=>o.material?.name==='shopDoorArch').count,4);
  assert.deepEqual(b,before);
  for(const id of [5724,5783]){
    const old=structuredClone(find(id));
    prepareSvobodu90(find(id));
    assert.deepEqual(find(id),old);
    assert.equal(find(id).series.svobodu90,undefined);
  }
});
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,armLength} from '../src/engine/drivingCollision.js';
test('Drive along both gables and reverse against the ends with both neighbouring slabs present',()=>{
  const grid=new SpatialCollisionGrid(),hull=vehicleHull({width:1.94,length:4.52});
  buildLoD3Buildings([b,find(5724),find(5783)],dem,mats,builder,grid,atlas);
  for(const i of [1,3]){
    const [x,z]=b.p[i],{tx,tz,len:L}=info.edges[i];
    const at=(u,d)=>({x:x+tx*u-tz*d,z:z+tz*u+tx*d});
    const car={pos:at(-1,4),heading:Math.atan2(tx,tz),hull};
    assert.equal(driveStep(grid,car,L+2,0),0);
    const end=at(L+1,4);
    assert.ok(close(car.pos.x,end.x,.001)&&close(car.pos.z,end.z,.001));
    for(const u of [2.4,L/2,L-2.4]){
      const along=d=>at(u,d);
      const reverse={pos:along(hull.l+1),heading:Math.atan2(-tz,tx),hull};
      assert.equal(driveStep(grid,reverse,-7,0),1);
      const stop=along(hull.l);
      assert.ok(close(reverse.pos.x,stop.x,.001)&&close(reverse.pos.z,stop.z,.001));
      assert.ok(close(armLength(grid,along(3),along(-1),.2),2.8,.001));
      assert.equal(driveStep(grid,reverse,1,0),0);
    }
  }
});
