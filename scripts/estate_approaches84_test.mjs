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

import {estateBoards67} from '../src/engine/estateBoards67.js';
import {evaluateSlotSchedule} from '../src/engine/billing.js';
const b=find(4711),info=blockInfo(b);
const front=paint(b,0),rear=paint(b,2),gable=paint(b,1);
const doors=blockEntrance(b,null,terrain(b)).positions;
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);
const rows=[0,1,2].map(i=>{
  assert.ok(atlas.facades['4711_'+i]);
  const points=[];
  wallPoints(b,i,(x,y,v,r,g,blue)=>points.push({x,y,v,r,g,blue}));
  return points;
});
test('Gorkého 307 has 23 small front lights, 13 in the rear and six taller staircase lights',()=>{
  const frontVents=front.filter(c=>c.cellar),rearVents=rear.filter(c=>c.cellar);
  assert.equal(frontVents.length,23);
  assert.equal(rearVents.length,13);
  assert.equal(rearVents.filter(c=>c.inferred).length,1);
  assert.ok(frontVents.every(c=>!c.inferred&&c.panes===1));
  assert.equal(front.filter(c=>!c.cellar&&c.panes===2).length,36);
  assert.equal(rear.filter(c=>!c.cellar&&c.panes===3).length,36);
  assert.equal(doors.length,3);
  assert.equal(front.filter(c=>c.landing84).length,6);
  for(const [k,d] of doors.entries()){
    const windows=front.filter(c=>c.landing84&&Math.abs((c.l+c.r)/2-d.x)<.01);
    assert.deepEqual(windows.map(c=>c.b),[3.54,6.68]);
    for(const c of windows){
      assert.ok(c.transom&&c.t-c.b>1.9);
      const points=rows[0].filter(p=>Math.abs(p.x-[8.4,24.07,39.77][k])<.64&&
        p.y>c.b&&p.y<c.t&&p.v>-.99&&p.v<.05&&p.blue>p.r+15);
      assert.ok(points.length>=8,k+' '+c.b+' n='+points.length);
    }
  }
  for(const i of [0,2]){
    const points=rows[i].filter(p=>p.v> -1.3&&p.v<-.05);
    const green=points.filter(p=>p.y>.74&&p.y<1.17&&p.g>p.r+8);
    assert.ok(green.length>48,i+' '+green.length);
  }
  // The cut below the garden door reaches below the terrain mesh.
  // Reserve the axis. Do not turn that door into an upper window.
  assert.ok(rearVents.every(c=>c.l>25.04||c.r<22.98));
  assert.ok(rows[2].filter(p=>p.x>23.7&&p.x<25.1&&p.y<-.9).length>=19);
});

test('All three openings have a measured lintel and two projecting jambs in the collider',()=>{
  const p=[];
  const old=structuredClone(b);
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){p.push(q);}},atlas);
  assert.deepEqual(b,old);
  assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch').count,3);
  assert.equal(p.length,7);
  const [x,z]=b.p[0],{tx,tz}=info.edges[0];
  const local=p.filter(q=>q!==b.p).map(q=>q.map(([a,t])=>
    [(a-x)*tx+(t-z)*tz,(t-z)*tx-(a-x)*tz]));
  for(const [j,{x:u}] of doors.entries()){
    const lintel=rows[0].filter(p=>Math.abs(p.x-[8.4,24.07,39.77][j])<1.57&&
      p.y>=2.36&&p.y<=3.05&&p.v>-.11&&p.v<.35);
    assert.ok(lintel.length>=12,lintel.length);
    const pair=local.filter(q=>q.every(([x])=>Math.abs(x-u)<1.33));
    assert.equal(pair.length,2);
    for(const q of pair){
      assert.ok(q.every(([x])=>Math.abs(x-u)>.93));
      near(Math.max(...q.map(a=>a[1])),.39);
    }
  }
});

test('Gorkého gable slot aligns with the observed upper sign and remains vacant by default',()=>{
  const slot=estateBoards67.find(s=>s.id==='rs_4711_1');
  assert.ok(slot.gable&&slot.builtin&&slot.enabled&&!slot.imageData&&!slot.title&&!slot.subtitle&&!slot.url);
  assert.ok(evaluateSlotSchedule(slot).visible);
  assert.ok(!evaluateSlotSchedule({...slot,enabled:false}).visible);
  const {tx,tz,len}=info.edges[1],[a,d]=b.p[1];
  const {x,z,rotY,w,h,yOff}=slot;
  near((z-d)*tx-(x-a)*tz,.16);
  near(rotY,Math.atan2(-tz,tx));
  const u=(x-a)*tx+(z-d)*tz,y=dem.heightAt(x,z)+yOff-b.yg-.14;
  near(u,5.28);near(y,7.63);
  assert.ok(u>w/2&&u+w/2<len&&y>h/2+6.11&&y+h/2<b.h);
  assert.equal(gable.length,0);
  for(let k=0;k<4;k++){
    const l=u-w/2+k*w/4;
    const points=rows[1].filter(p=>p.x>=l&&p.x<l+w/4&&p.y>y-h/2&&p.y<y+h/2&&p.v>-.55&&p.v<.1);
    assert.ok(points.length>32,k+' '+points.length);
    const dark=points.filter(p=>p.r<100&&p.g<110);
    assert.ok(dark.length>=3,k+' '+dark.length);
  }
});
