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

import {roznavskaShell83,roznavskaCanopy83} from '../src/engine/estateApproaches83.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);
for(const [id,i,shift] of [[3324,13,1.69],[3326,3,1.79],[3330,5,.97]]){
 const b=find(id),before=structuredClone(b),s=roznavskaShell83(b),info=blockInfo(s);
 const {positions,stairs}=blockEntrance(s,null,terrain(s));

 const levels=Array.from({length:10},()=>({panel:[],inner:[],recess:[],sides:[]}));
 const pavement=[],upper=[],cover=[],profile=[];
 wallPoints(b,i,(u,h,v,r,g,bl)=>{
  const d=v+shift,x=u-blockInfo(b).edges[i].len/2;
  if(d>.41&&d<1.6&&h>2.32&&h<3.65)cover.push([d,h]);
  if(Math.abs(x)<.95&&h<1.1){
   if(d>.22&&d<.62)upper.push(h);if(d>1.8&&d<2.74)pavement.push(h);
  }
  if(d<-.9||d>.50)return;
  const row=Math.round((h-info.sill-.72)/info.pitch);
  if(row<0||row>=10)return;
  const center=info.sill+info.pitch*row+.72;
  if(Math.abs(h-center)<.57){
   if(Math.abs(x)<.75){
    levels[row].inner.push(d);
    if(d<-.16||bl>r+11||r+g+bl<199)levels[row].recess.push(d);
   }
   if(Math.abs(x)>1.35)levels[row].sides.push(d);
  }else if(Math.abs(h-center)>.96&&Math.abs(x)<.75)levels[row].panel.push(d);
 },4);
 test('Rožňavská '+id+' upper facade has one plane and ten aligned windows over the door',()=>{
  assert.equal(roznavskaShell83(s),s);
  assert.notEqual(s,b);
  assert.deepEqual(b,before);
  assert.ok(!info.edges[i].blind);
  const bays=paint(s,i),x=positions[0].x;
  assert.equal(bays.length,10);
  assert.deepEqual(paint(s,i-1),[]);
  assert.deepEqual(paint(s,i+1),[]);
  const adjacent=paint(s,i-2).filter(c=>!c.cellar&&!c.balcony&&c.kind==='window');
  assert.equal(bays.filter(c=>c.inferred).length,id===3324?3:0);
  for(const [row,{panel,inner,recess,sides}] of levels.entries()){
   assert.ok(panel.length>=8&&sides.length>=11);
   near(median(panel),0,.085);near(median(sides),0,.085);
   near(median(panel),median(sides),.1);
   const c=bays[row];
   near(c.b,info.sill+info.pitch*row);near((c.l+c.r)/2,x);
   assert.ok(adjacent.some(v=>Math.abs(v.b-c.b)<.005));
   assert.ok(!c.balcony&&c.panes===3);
   if(c.inferred)assert.equal(c.source,'repeat');
   else{
    assert.equal(c.source,'survey');
    assert.ok(inner.length>=4&&recess.length>=4,row);
   }
  }
 });
 test('Rožňavská '+id+' canopy follows the section. Only 863/36 has a raised threshold',()=>{
  assert.equal(positions.length,1);
  const {edge,x}=positions[0],{tx,tz}=info.edges[i],[a,t]=s.p[i];
  assert.equal(edge,i);
  const stair=stairs[0],rise=median(upper)-median(pavement);
  assert.ok(upper.length>=7&&pavement.length>=14);
  if(id===3330){
   near(rise,.64,.02);near(stair.base-stair.ground,rise,.02);
   assert.equal(stair.count,4);
   near(stair.step,.16);
  }else{
   assert.ok(Math.abs(rise)<.18);
   assert.equal(stair,undefined);
  }
  const boxes=[];
  const base=stair?.base??terrain(s)(a+tx*x,t+tz*x);
  roznavskaCanopy83(s,x,base,(...q)=>boxes.push(q),{},{},{});
  const [,u,h,d,w,height,depth]=boxes[0];
  assert.ok(cover.length>=38);
  near(u,x);near(d+depth*.5,Math.max(...cover.map(c=>c[0])),.049);
  near(h-height*.5-base,median(cover.map(c=>c[1]))-(stair?.64:0),.13);
  assert.ok(w>3.6&&w<4);
  const polygons=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
  assert.equal(polygons.length,stair?2:1);
  assert.deepEqual(polygons.find(p=>p.length>4),s.p);
  if(stair){
   const foot=polygons.find(p=>p.length===4);
   const atFoot=foot.map(([x,z])=>(z-t)*tx-(x-a)*tz);
   near(Math.max(...atFoot),stair.foot+.02);
   near(Math.min(...atFoot),-.02);
  }
  const doors=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(doors.count,1);
  const m=doors.instanceMatrix.array;
  near(m[12],a+tx*x-.055*tz);near(m[14],t+tz*x+.055*tx);
  near(m[13],s.yg+.14+base+1.11);
  assert.deepEqual(b,before);
 });
}
