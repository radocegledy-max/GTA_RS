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
function scan(tile,inspect,registered=false){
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
  const registry=registered&&JSON.parse(readFileSync(new URL('../src/data/scan-registration.json',import.meta.url)));
  const entry=registry&&registry.tiles['t_'+tile+'.srf.gz'];
  const cm=entry&&gunzipSync(file('scan-registration/'+entry.key.slice(0,20)+'.bin.gz'));
  if(cm)assert.equal(cm.length,size*2);
  const rgb=36+6*size;
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k)-(cm?cm.readInt16LE(k*2)/100:0),Z(k)-bz,data[rgb+k],data[rgb+k+size],data[rgb+k+2*size]);
}


function wallPoints(b,i,inspect,width,registered=false){
  const [x,z]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length];
  const {tx,tz,len}=blockInfo(b).edges[i];
  for(let a=Math.floor((Math.min(x,x1)-5.0)/80);a<=Math.floor((Math.max(x,x1)+5.0)/80);a++){
    for(let d=Math.floor((Math.min(z,z1)-5.0)/80);d<=Math.floor((Math.max(z,z1)+5.0)/80);d++){
      scan(a+'_'+d,(p,h,q,r,g,blue)=>{
        const u=(p-x)*tx+(q-z)*tz,v=(q-z)*tx-(p-x)*tz;
        if(u>=0&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      },registered);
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

test('Rožňavská 847/1 has ten windows over the door and a low cover on level ground',()=>{
  const b=find(3818),before=structuredClone(b),s=roznavskaShell83(b),info=blockInfo(s);
  assert.notEqual(s,b);
  assert.equal(info.floors,10);
  assert.equal(info.edges[2].blind,false);
  const {positions,stairs}=blockEntrance(s,null,terrain(s));
  assert.equal(positions.length,1);
  assert.equal(positions[0].edge,2);
  assert.equal(stairs[0],undefined);
  const bays=paint(s,2);
  assert.equal(bays.length,10);
  assert.deepEqual(paint(s,1),[]);
  assert.deepEqual(paint(s,3),[]);
  const recess=bays.map(()=>0),pavement=[],door=[],visor=[];
  wallPoints(b,2,(u,h,v,r,g,blue)=>{
    if(Math.abs(u-1.9)<1.17&&h>-.5&&h<.94){
      if(v>-.63&&v<.19)door.push(h);
      if(v>.92&&v<2.77)pavement.push(h);
    }
    if(h>2.45&&h<3.12&&v>-.75&&v<.35)visor.push(h);
    if(v< -1.9||v> -1.23||Math.abs(u-1.9)>.86||blue<r*.88)return;
    for(const c of bays)if(Math.abs(h-(c.b+c.t)/2)<.92)recess[c.row]++;
  });
  assert.ok(pavement.length>=24&&door.length>=9&&visor.length>=16);
  near(median(door),median(pavement),.05);
  for(const c of bays){
    near((c.l+c.r)/2,positions[0].x);
    assert.ok(c.panes===3&&recess[c.row]>=8);
  }
  const cover=[];
  roznavskaCanopy83(s,positions[0].x,median(door),(...q)=>cover.push(q),{},{},{});
  near(cover[0][2],median(visor),.10);
  const polygons=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
  assert.deepEqual(polygons,[s.p]);
  assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch').count,1);
  assert.deepEqual(b,before);
});

test('3818_4 and 3818_10 switch the balcony between two measured axes, not the entire grid',()=>{
  const b=roznavskaShell83(find(3818));
  for(const [i,xs,vents] of [[0,[6.67],3],[4,[5.55,9.20],3],[10,[5.93,20.36,23.94],4]]){
    const bays=paint(b,i),counts=Array.from({length:10},()=>xs.map(()=>0));
    assert.equal(bays.filter(c=>c.cellar).length,vents);
    wallPoints(b,i,(u,h,v)=>{
      if(h<2.66||v<.12||v>.87)return;
      const j=Math.floor((h-2.58)/2.84);
      if(j>=10||h>4.43+2.84*j)return;
      xs.forEach((x,k)=>{if(Math.abs(u-x)<1.76)counts[j][k]++;});
    });
    for(const [row,hits] of counts.entries()){
      const cells=bays.filter(c=>c.row===row);
      const measured=xs.filter((x,k)=>hits[k]>=8);
      assert.equal(measured.length,i===10?2:1);
      const decks=cells.filter(c=>c.deck59);
      assert.equal(decks.length,measured.length);
      decks.forEach((c,j)=>near((c.l+c.r)/2,measured[j]));
      for(const x of xs)assert.ok(cells.some(c=>Math.abs((c.l+c.r)/2-x)<.01));
    }
  }
  for(const i of [9,15])assert.equal(paint(b,i).length,20);
});

test('3818 has two continuous 31.15 m roof edges and a smaller central plant room',()=>{
  const b=find(3818),[x,z]=b.p[10],{tx,tz}=blockInfo(b).edges[10];
  const rim=[[],[]],top=[];
  for(const tile of ['6_4','6_5'])scan(tile,(p,h,q)=>{
    const u=(p-x)*tx+(q-z)*tz,v=(p-x)*tz-(q-z)*tx,y=h-b.yg-.14;
    if(u>.6&&u<26.4&&y>30.1&&y<31.6){
      if(v>-.6&&v<.67)rim[0].push(y);
      if(v>11.45&&v<12.69)rim[1].push(y);
    }
    if(u>10&&u<19.65&&v>1.85&&v<6.75&&y>31.73&&y<34.15)top.push(y);
  });
  for(const points of rim){
    assert.ok(points.length>=290);
    near(b.h+.42,points.sort((a,c)=>a-c)[Math.floor(points.length*.95)],.04);
  }
  assert.equal(b.series.rooms.length,1);
  const [room]=b.series.rooms;
  near((room.x-x)*tx+(room.z-z)*tz,14.85);
  near((room.x-x)*tz-(room.z-z)*tx,4.26);
  assert.ok(top.length>300);
  near(b.h+.42+room.rise,Math.max(...top),.18);
});

test('849/5 has its own measured canopy, ten upper rows and a smaller roof room',()=>{
  const b=find(2530),before=structuredClone(b),s=roznavskaShell83(b),info=blockInfo(s);
  assert.equal(info.floors,10);
  const bays=paint(s,3),recess=bays.map(()=>0),visor=[],door=[],pavement=[];
  wallPoints(b,3,(u,h,v,r,g)=>{
    if(h>-.5&&h<.85){
      if(v> -1.38&&v< -.88)door.push(h);
      if(v>1.72&&v<3.04)pavement.push(h);
    }
    if(v> -1.31&&v<.08&&h>2.22&&h<3.2)visor.push(h);
    if(Math.abs(u-1.98)>.87||v< -2.13||v> -1.21||g<=r+6)return;
    for(const c of bays)if(Math.abs(h-(c.b+c.t)/2)<.92)recess[c.row]++;
  });
  assert.equal(bays.length,10);
  assert.deepEqual(bays.filter(c=>c.inferred).map(c=>c.row),[7]);
  for(const c of bays)if(!c.inferred)assert.ok(recess[c.row]>=9);
  assert.ok(visor.length>=26&&pavement.length>=30&&door.length>=10);
  near(median(door),median(pavement),.05);
  const {positions,stairs}=blockEntrance(s,null,terrain(s));
  assert.equal(positions.length,1);
  assert.equal(positions[0].edge,3);
  assert.equal(stairs[0],undefined);
  const cover=[];
  roznavskaCanopy83(s,positions[0].x,median(door),(...q)=>cover.push(q),{},{},{});
  near(cover[0][2],median(visor),.10);
  const [x,z]=b.p[11],{tx,tz}=info.edges[11],rim=[[],[]],top=[];
  scan('6_4',(p,h,q)=>{
    const u=(p-x)*tx+(q-z)*tz,v=(p-x)*tz-(q-z)*tx,y=h-b.yg-.14;
    if(u>2&&u<25&&y>29.9&&y<31.96){
      if(v>-.72&&v<.6)rim[0].push(y);
      if(v>10.85&&v<11.91)rim[1].push(y);
    }
    if(u>8&&u<21&&v>.5&&v<8&&y>32&&y<34)top.push(y);
  });
  for(const points of rim){
    assert.ok(points.length>=180);
    near(b.h+.42,points.sort((a,c)=>a-c)[Math.floor(points.length*.95)],.04);
  }
  assert.equal(b.series.rooms.length,1);
  assert.ok(top.length>=170);
  near(b.h+.42+b.series.rooms[0].rise,top.sort((a,c)=>a-c)[Math.floor(top.length*.95)],.04);
  const polygons=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
  assert.deepEqual(polygons,[s.p]);
  assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch').count,1);
  assert.deepEqual(b,before);
});

test('849/5 has four balcony positions per floor and fourteen visible vents',()=>{
  const b=roznavskaShell83(find(2530));
  for(const [i,xs,plane,vents] of [[1,[6.46],-.99,4],[5,[6.12,9.76],-1.11,4],[11,[5.70,20.07,23.61],.21,6]]){
    const bays=paint(b,i),counts=Array.from({length:10},()=>xs.map(()=>0));
    assert.equal(bays.filter(c=>c.cellar).length,vents);
    wallPoints(b,i,(u,h,v)=>{
      if(h<2.42||v<plane+.46||v>plane+1.23)return;
      const j=Math.floor((h-2.42)/2.81);
      if(j>=10||h>4.16+2.81*j)return;
      xs.forEach((x,k)=>{if(Math.abs(u-x)<1.18)counts[j][k]++;});
    });
    for(const [row,hits] of counts.entries()){
      const cells=bays.filter(c=>c.row===row),decks=cells.filter(c=>c.deck59);
      assert.equal(decks.length,i===11?2:1);
      const measured=i===1?xs:xs.slice(-2).filter((x,j)=>hits.at(j-2)>hits.at(-1-j));
      near((decks.at(-1).l+decks.at(-1).r)/2,measured[0]);
      if(i!==5)assert.ok(hits[0]>=15);
      for(const x of xs)assert.ok(cells.some(c=>Math.abs((c.l+c.r)/2-x)<.01));
    }
  }
  for(const i of [0,10])assert.equal(paint(b,i).length,20);
});

// Cross-sections in the registered scene datum. Distinguish the level
// beside the door from the road and the separate bedroom window grid.
for(const [id,entry,plane,grade,rim,end,endPlane,rear,rearPlane] of [
  [2313,6,-1.02,-2.00,29.65,3,-.57,14,.23],
  [2314,2,-1.18,-1.83,29.77,15,-1.02,10,-.12],
  [2315,13,-1.32,-1.84,29.73,9,-.98,4,.13],
  [2316,4,-1.58,-1.68,30.02,0,-1.02,12,.13]
]){
  const b=find(id),before=structuredClone(b),s=roznavskaShell83(b),info=blockInfo(s);
  const base=b.yg+.14;
  test('Sídlisko Rimava '+id+' retains the measured height over its own pavement and a two-step entrance',()=>{
    assert.equal(info.floors,10);
    const landing=[],pavement=[],visor=[];
    wallPoints(b,entry,(u,y,v)=>{
      const h=y+base,d=v-plane;
      if(h> -2.25&&h< -.95){
        if(d>.1&&d<.71)landing.push(h);
        if(d>1.83&&d<3.83)pavement.push(h);
      }
      if(d>.4&&d<1.8&&h>.45&&h<1.53)visor.push(h);
    },undefined,true);
    assert.ok(landing.length>=7&&pavement.length>=25&&visor.length>=4);
    near(median(pavement),grade,.025);
    const {positions,stairs}=blockEntrance(s,null,terrain(s));
    assert.equal(positions.length,1);
    assert.equal(positions[0].edge,entry);
    const [stair]=stairs;
    assert.equal(stair.count,2);
    near(stair.base-stair.ground,median(landing)-grade,.03);
    near(b.h+.42-stair.ground,rim-grade,.08);
    const boxes=[];
    roznavskaCanopy83(s,positions[0].x,stair.base,(...q)=>boxes.push(q),{},{},{});
    near(boxes[0][2]-stair.ground,median(visor)-grade,.14);
    const stairsLit=paint(s,entry);
    assert.equal(stairsLit.length,10);
    assert.equal(stairsLit.filter(c=>c.inferred).length,({2313:10,2314:1,2315:5,2316:0})[id]);
    const polygons=[];
    const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
    assert.deepEqual(polygons.find(p=>p.length>4),s.p);
    assert.equal(polygons.length,2);
    assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch').count,1);
    assert.deepEqual(b,before);
  });
  test('Sídlisko Rimava '+id+' has ten measured end rows and a fixed grid with alternating rear balconies',()=>{
    const endCells=paint(s,end);
    assert.equal(endCells.length,20);
    const levels=Array(10).fill(0);
    wallPoints(b,end,(u,y,v,r,g,blue)=>{
      if(Math.abs(u-1.5)>.97||v<endPlane-.65||v>endPlane-.15||blue<.84*r)return;
      const h=y+base;
      for(let j=0;j<10;j++)if(Math.abs(h-2.94-2.81*j)<.92)levels[j]++;
    },undefined,true);
    assert.ok(levels.every(n=>n>=3),levels);
    const counts=Array.from({length:10},()=>[0,0]);
    const xs=id===2314?[5.97,9.59]:[20.05,23.72];
    wallPoints(b,rear,(u,y,v)=>{
      if(v<rearPlane+.60||v>rearPlane+1.145)return;
      const h=y+base;
      for(let j=0;j<10;j++)if(Math.abs(h-2.12-2.81*j)<.61){
        for(const k of [0,1])if(Math.abs(u-xs[k])<1.36)counts[j][k]++;
      }
    },undefined,true);
    const rearCells=paint(s,rear);
    const all=info.edges.flatMap(e=>paint(s,e.i));
    for(const [row,hits] of counts.entries()){
      const deck=rearCells.find(c=>c.row===row&&c.deck59&&(c.l+c.r)/2>xs[0]-1.5);
      assert.ok(deck);
      near((deck.l+deck.r)/2,xs[row%2],1.44);
      // The four upper rows of 1060/5 are weak. Use the same axis
      // rhythm, without promoting those obscured bays to measurements.
      if(id!==2313||row<5)assert.ok(hits[row%2]>hits[1-row%2],hits);
      assert.equal(all.filter(c=>c.row===row&&c.deck59).length,4);
    }
    assert.ok(all.filter(c=>c.cellar).every(c=>!c.balcony&&c.t<info.sill-1));
  });
}
