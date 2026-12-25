import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance,residentialStoreys} from '../src/engine/blockLayout.js';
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
function paint(b,i){
  const info=blockInfo(b),base=b.yg+.14;
  const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
  const opening=null;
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
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);

test('Družstevná 841 has three measured rows above a low cellar and two projecting staircases',()=>{
  const b=find(2482),info=blockInfo(b);
  assert.equal(info.floors,3);assert.equal(residentialStoreys(b),3);
  assert.deepEqual(paint(b,0),[]);
  assert.equal(paint(b,3).filter(c=>c.cellar).length,9);
  for(const [i,n,start,end] of [[3,9,1.66,37.88],[1,8,-.30,35.86]]){
    const L=info.edges[i].len;
    const windows=paint(b,i).filter(c=>!c.cellar);
    assert.equal(windows.length,n*3);
    const hits=windows.map(()=>0);
    const cores=[[],[]],plain=[[],[]];
    wallPoints(b,i,(x,y,v)=>{
      const u=(x-start)*L/(end-start);
      if(v< -1.6||v>1.5)return;
      if(i===3&&y>7.85&&y<11.2){
        for(const [j,x] of [8.61,28.87].entries()){
          if(Math.abs(x-u)<1.50)cores[j].push(v);
          if(Math.abs(x-u)>1.86&&Math.abs(x-u)<2.13)plain[j].push(v);
        }
      }
      const dz=v+(i===3?.54+.0074*u:.34+.0083*u);
      if(dz>-.17)return;
      const j=windows.findIndex(c=>Math.abs(u-(c.l+c.r)/2)<1.05&&y>c.b+.09&&y<c.t+.32);
      if(j>=0)hits[j]++;
    },39,true);
    for(const [j,c] of windows.entries()){
      near(c.b,2.68+c.row*2.92);
      assert.ok(hits[j]>=3,[i,c.row,c.axis,hits[j]]);
    }
    if(i===3)for(let j=0;j<2;j++){
      assert.ok(cores[j].length>100&&plain[j].length>12);
      near(median(cores[j])-median(plain[j]),.245,.085);
    }
  }
});

test('Družstevná 841 uses two specific street thresholds and a solid rear bay',()=>{
  const b=find(2482),before=structuredClone(b);
  const {positions:p}=blockEntrance(b,null,terrain(b));
  assert.deepEqual(p.map(d=>[d.edge,d.x]),[[3,8.61],[3,28.87]]);
  const polys=[],{tx,tz}=blockInfo(b).edges[3],[x,z]=b.p[3];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){polys.push(q);}},atlas);
  assert.equal(polys.length,4);assert.deepEqual(polys[0],b.p);
  const doors=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(doors.count,2);
  for(let j=0;j<2;j++){
    const u=p[j].x,m=doors.instanceMatrix.array.subarray(j*16);
    near((m[12]-x)*tx+(m[14]-z)*tz,u);
    near(m[13]-1.145-dem.surfaceAt(x+tx*u-tz*.83,z+tz*u+tx*.83),.16);
  }
  assert.deepEqual(b,before);
});

import {pairShell148} from '../src/engine/paired148.js';
for(const id of [4798,4799]){
  test(id+' · two measured low porches, four stacks of loggias and no door through the stair glazing',()=>{
    const b=find(id),before=structuredClone(b),s=pairShell148(b),cfg=s.pair148;
    const [x,z]=b.p[4],[X,Z]=b.p[cfg.end],L=Math.hypot(X-x,Z-z),a=(X-x)/L,c=(Z-z)/L;
    const station=j=>L/2+(j-4.5)*3.60;
    const probe={...b,p:b.p.slice()};probe.p[5]=b.p[cfg.end];
    const points=[];
    wallPoints(probe,4,(u,y,v)=>{if(v>-2&&v<4)points.push({u,y,v});},L,true);
    const doors=[2,7].map(station);
    for(const mid of doors){
      const samples=points.filter(p=>Math.abs(p.u-mid)<1.76);
      const wall=median(samples.filter(p=>p.y>5&&p.y<13&&(p.y-.45)%2.8<.38).map(p=>p.v));
      near(wall,id===4798?-.37:-.62,.08);
      const cap=samples.filter(p=>p.y>2.42&&p.y<3.41&&p.v>wall+.42&&p.v<wall+2.42)
        .map(p=>p.v-wall).sort((a,b)=>a-b);
      assert.ok(cap.length>=35);
      near(cap[Math.floor(cap.length*.95)],cfg.depth,.19);
      const ground=(d1,d2)=>median(samples.filter(p=>p.y>-.5&&p.y<.56&&p.v>wall+d1&&p.v<wall+d2).map(p=>p.y));
      near(ground(.42,.93)-ground(2.84,3.8),cfg.rise,.04);
    }
    const cells=cfg.front.flatMap(i=>paint(s,i));
    const decks=cells.filter(c=>c.pair148);
    assert.equal(decks.length,16);
    for(const j of [0,4,5,9]){
      const hollow=points.filter(p=>Math.abs(p.u-station(j))<1.32&&p.v<(id===4798?-1.12:-1.29));
      assert.ok(hollow.filter(p=>Math.abs(p.y-4.76)<.84).length>=23);
      assert.ok(hollow.filter(p=>Math.abs(p.y-7.56)<.84).length>=5);
    }
    assert.equal(cells.filter(c=>c.row===0&&c.panes===1).length,id===4798?18:6);
    const rear=paint(s,cfg.rear);
    assert.equal(rear.filter(c=>c.row===1).length,8);
    assert.equal(rear.filter(c=>c.row===0).length,id===4798?12:9);
    const {positions:p}=blockEntrance(s,null,terrain(s));
    assert.deepEqual(p.map(d=>d.edge),[cfg.front[1],cfg.front[3]]);
    const polys=[];
    const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){polys.push(q);}},atlas);
    assert.equal(polys.length,3);assert.deepEqual(polys[0],s.p);
    const mesh=geom.children.find(o=>o.material?.name==='shopDoorArch');
    assert.equal(mesh.count,2);
    for(const [j,u] of doors.entries()){
      const m=mesh.instanceMatrix.array.subarray(j*16),d=cfg.depth+.34;
      near((m[12]-x)*a+(m[14]-z)*c,u+cfg.off);
      near(m[13]-1.11-dem.surfaceAt(x+a*u-c*d,z+c*u+a*d),cfg.rise);
    }
    assert.deepEqual(b,before);
  });
}

import {kraskovaShell149} from '../src/engine/kraskova149.js';
test('Kraskova 619 · four roof planes meet above two residential rows',()=>{
  const b=find(4863),s=kraskovaShell149(b);
  assert.equal(residentialStoreys(b),2);
  assert.equal(blockInfo(s).floors,2);
  assert.equal(b.rf.m,'hip');near(b.h+b.rise,b.surveyRidge);
  const street=[1,3,5].flatMap(i=>paint(s,i));
  assert.equal(street.filter(q=>q.cellar).length,8);
  assert.equal(street.filter(q=>q.row===0).length,12);
  assert.equal(street.filter(q=>q.row===1).length,12);
  assert.equal([7,11,15].flatMap(i=>paint(s,i)).filter(q=>q.balcony).length,4);
  for(const i of [0,2,4,6,9,13])assert.deepEqual(paint(s,i),[]);
  const {tx,tz}=blockInfo(s).edges[1],probe={...s,p:s.p.slice()};
  for(const [i,[x,z]] of [[1,s.p[1]],[2,s.p[6]]])probe.p[i]=[x+tz*5.61,z-tx*5.61];
  const residuals=[[],[],[],[]];
  const local=b.rf.e.map(([x,z])=>[(x-s.p[1][0])*tx+(z-s.p[1][1])*tz,
    (z-s.p[1][1])*tx-(x-s.p[1][0])*tz]);
  const [left,front]=local[1],[right,back]=local[7],pitch=(front-back)/2;
  let n=0;
  wallPoints(probe,1,(u,h,y)=>{
    const v=y-5.61;
    // Alternate samples on the roof field. No proximity cut to the fitted planes.
    if(++n%2||h<8.88||u<1.6||u>41.8)return;
    const X=(u-1.6)*42.46/41.72,Y=(v-.27)*12.23/11.58;
    const run=[(X-left)/b.rf.hipInset,(right-X)/b.rf.hipInset,(front-Y)/pitch,(Y-back)/pitch];
    const factor=Math.min(...run);
    residuals[run.indexOf(factor)].push(Math.abs(h-b.h-factor*b.rise));
  },42.46,true);
  for(const samples of residuals){
    assert.ok(samples.length>200);assert.ok(median(samples)<.16,samples[samples.length>>1]);
  }
});

test('Kraskova 619 · four and six rises between pavement and the paired dark doors',()=>{
  const b=find(4863),before=structuredClone(b),s=kraskovaShell149(b);
  const probe={...s,p:s.p.slice()};probe.p[2]=s.p[6];
  const points=[];
  wallPoints(probe,1,(u,y,v,r,g,blue)=>points.push({u,y,v,r,g,blue}),42.46,true);
  const polys=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);}},atlas);
  assert.equal(polys.length,3);assert.deepEqual(polys[0],s.p);
  const mesh=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(mesh.count,2);
  const {tx,tz}=blockInfo(s).edges[1],[x,z]=s.p[1];
  for(const [j,mid] of [12.18,32.66].entries()){
    const stripe=points.filter(p=>Math.abs(p.u-mid)<1.02&&p.v>-.31&&p.v<.55&&
      p.y>4.3&&p.y<8.1&&p.r>1.8*p.g&&p.r>1.2*p.blue);
    assert.ok(stripe.length>150);
    const m=mesh.instanceMatrix.array.subarray(j*16);
    const u=(m[12]-x)*tx+(m[14]-z)*tz;
    near(u,(median(stripe.map(p=>p.u))-1.6)*42.46/41.72,.13);
    const heights=(d1,d2)=>points.filter(p=>Math.abs(p.u-mid)<.76&&p.v>d1&&p.v<d2&&p.y<1.035).map(p=>p.y);
    const bottom=median(heights(1.95,2.52)),top=median(heights(.28,.45));
    const steps=heights(.28,2.52);
    for(let k=0;k<=(j?6:4);k++)assert.ok(steps.some(h=>Math.abs(h-bottom-.16*k)<.04));
    near(top-bottom,j?.96:.64,.02);
    const d=(j?1.59:1.29)+.53;
    near(m[13]-1.405-dem.surfaceAt(x+u*tx-d*tz,z+u*tz+d*tx),top-bottom,.02);
  }
  assert.deepEqual(b,before);
});

import {novomeskehoShell150} from '../src/engine/novomeskeho150.js';
test('L. Novomeského 1735 · four glazed stair strips beside blind lifts, two low driveway hoods',()=>{
  const b=find(931),s=novomeskehoShell150(b);
  assert.equal(s.blockRoof.rooms.length,4);assert.equal(residentialStoreys(s),8);
  const probe={...s,p:s.p.slice()};probe.p[2]=s.p[22];
  const points=[];
  wallPoints(probe,1,(u,y,v,r,g,blue)=>{
    // The survey front runs 0.3 m behind the p[1]–p[22] line
    // at its far end. Compare in the local plaster plane.
    points.push({u,y,d:v+.05+.0048*u,r,g,blue});
  },66,true);
  for(const [j,i] of [3,7,11,19].entries()){
    assert.ok(atlas.facades['931_'+i]);
    const x=[9.1,23.5,41.5,55.9][j],stairs=paint(s,i);
    assert.equal(stairs.length,j===0||j===3?9:8);
    assert.ok(stairs.every(c=>c.r<2.0&&c.panes===1&&c.transom===true||c.row===8&&c.r<2));
    const scan=points.filter(p=>Math.abs(p.u-x)<1.9&&p.y>4&&p.y<25);
    const glazed=scan.filter(p=>p.u<x&&p.d>.8&&p.d<1.92&&p.blue-p.r>15);
    assert.ok(glazed.length>50,[i,glazed.length]);
    assert.ok(scan.filter(p=>p.u>x+.12&&p.d>.8&&p.d<1.92&&p.blue-p.r>15).length<glazed.length/5);
    near(median(glazed.map(p=>p.u)),x-2+(stairs[0].l+stairs[0].r)/2,.32);
    const solid=scan.filter(p=>p.u>x+.1&&p.r>p.blue+24);
    assert.ok(solid.length>300);
    near(median(solid.map(p=>p.d)),1.68,.22);
  }
  for(const [i,x] of [[5,16.3],[15,48.7]]){
    assert.ok(atlas.facades['931_'+i]);
    const strip=points.filter(p=>Math.abs(p.u-x)<1.72);
    assert.ok(strip.filter(p=>p.y>2.42&&p.y<2.71&&p.d>.55&&p.d<1.85).length>20);
    const above=strip.filter(p=>p.y>3&&p.y<24);
    assert.ok(above.length>500);
    near(median(above.map(p=>p.d)),0,.16);
    assert.ok(above.filter(p=>p.d>1.12&&p.d<2).length<above.length*.003);
  }
  const front=[1,5,9,13,15,17,21].flatMap(i=>paint(s,i));
  assert.equal(front.filter(c=>c.cellar).length,12);
  for(let k=0;k<8;k++)assert.equal(front.filter(c=>c.row===k).length,14);
});

test('L. Novomeského 1735 · four red portals below the projecting balconies, no interpolated door',()=>{
  const b=find(931),before=structuredClone(b),s=novomeskehoShell150(b);
  const backs=[23,24,25].flatMap(i=>paint(s,i));
  assert.equal(backs.filter(c=>c.nov150&&c.ext).length,32);
  assert.equal(backs.filter(c=>c.nov150&&!c.ext).length,32);
  assert.equal(backs.filter(c=>c.cellar).length,10);
  assert.deepEqual(blockEntrance(s,null,terrain(s)).positions.map(v=>v.edge),[5,15,23,23,23,24]);
  assert.ok(atlas.facades['931_23']&&atlas.photoKeys.includes('931_24'));
  const polys=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);}},atlas);
  assert.equal(polys.length,7);assert.deepEqual(polys[0],s.p);
  const mesh=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(mesh.count,6);
  const probe={...s,p:s.p.slice()};probe.p[24]=s.p[0];
  const points=[];
  wallPoints(probe,23,(u,y,d,r,g,blue)=>points.push({u,y,d:d+.005*u,r,g,blue}),66,true);
  const {tx,tz}=blockInfo(probe).edges[23],[x,z]=s.p[23];
  for(const [j,a] of [10.3,24.7,42.7,57.1].entries()){
    const m=mesh.instanceMatrix.array.subarray((2+j)*16);
    near((m[12]-x)*tx+(m[14]-z)*tz,a,.03);
    const front=points.filter(p=>Math.abs(p.u-a)<1.94&&p.y>3.1&&p.y<25&&p.d>.84&&p.d<2.12&&p.r>p.blue+30);
    assert.ok(front.length>500,[a,front.length]);
    // Use the flanking plaster as a reference. There is a 0.1–0.35 m
    // residual registration offset along the garden elevation.
    const flank=points.filter(p=>p.y>3&&p.y<25&&Math.abs(a-p.u)>2.35&&Math.abs(a-p.u)<3.54);
    near(median(front.map(p=>p.d))-median(flank.map(p=>p.d)),1.47,.16);
    const porch=points.filter(p=>Math.abs(p.u-a)<.68&&p.d<1.37&&p.d>.20&&p.y<2.18);
    assert.ok(porch.length>4,[a,porch.length]);
    assert.ok(porch.filter(p=>p.y>.16).length<=3);
  }
  assert.deepEqual(b,before);
});

import {sedliackaShell151} from '../src/engine/sedliacka151.js';
test('Sedliacka 123 · six measured residential rows, no full-height L extensions',()=>{
  const b=find(945),s=sedliackaShell151(b),info=blockInfo(s);
  assert.equal(s.blockRoof.rooms.length,2);
  assert.equal(info.floors,6);assert.equal(residentialStoreys(b),6);
  assert.ok(atlas.photoKeys.includes('945_6'));
  for(const i of [0,2,3,4,6,17,19,21,22,23])assert.deepEqual(paint(s,i),[]);
  assert.equal(paint(s,1).length,5);assert.equal(paint(s,20).length,4);
  const a=[18,24,5].flatMap(i=>paint(s,i)),c=[7,9,11,13,16].flatMap(i=>paint(s,i));
  assert.equal(a.filter(q=>q.cellar).length,5);assert.equal(c.filter(q=>q.cellar).length,5);
  for(let k=0;k<6;k++){
    assert.equal(a.filter(q=>q.row===k).length,8);
    assert.equal(c.filter(q=>q.row===k).length,10);
  }
  const probe={...s,p:s.p.slice()};probe.p[19]=s.p[6];
  const points=[];
  wallPoints(probe,18,(u,y,v,r,g,blue)=>points.push({u,y,v,r,g,blue}),37,true);
  for(const [j,x] of [9.75,27.75].entries()){
    const nearCore=points.filter(p=>Math.abs(p.u-x)<1.82&&p.y>8&&p.y<19);
    const plain=points.filter(p=>p.u>x+2.42&&p.u<x+4.31&&p.y>8&&p.y<19);
    const red=nearCore.filter(p=>p.r>p.blue*1.6&&p.r>p.g*1.5);
    assert.ok(red.length>350);
    const plane=median(plain.map(p=>p.v));
    near(median(red.map(p=>p.v))-plane,1.69,.21);
    near(info.edges[j?0:19].len,1.69);
    assert.ok(nearCore.filter(p=>p.v-plane>3.7).length<nearCore.length*.02);
    const lights=paint(s,j?1:20);
    for(const light of lights){
      const offset=x-1.97;
      const recessed=nearCore.filter(p=>p.u>=offset+light.l&&p.u<offset+light.r&&p.y>=light.b&&p.y<light.t&&p.v-plane<1.53);
      if(light.b>=8)assert.ok(recessed.length>3,[x,light.row,recessed.length]);
    }
  }
  for(const win of paint(s,24).filter(q=>q.axis===4&&!q.cellar)){
    const inset=points.filter(p=>p.u>11.72+win.l&&p.u<11.72+win.r&&p.y>win.b&&p.y<win.t&&p.v<-.53);
    assert.ok(inset.length>10,[win.row,inset.length]);
  }
});

test('Sedliacka 123 · two low covered entrances under the red court bands',()=>{
  const b=find(945),before=structuredClone(b),s=sedliackaShell151(b);
  assert.deepEqual(blockEntrance(b,null,terrain(b)).positions.map(q=>q.edge),[9,13]);
  const probe={...s,p:s.p.slice()};probe.p[8]=s.p[17];
  const points=[];
  wallPoints(probe,7,(u,y,v,r,g,blue)=>points.push({u,y,v,r,g,blue}),37,true);
  const polys=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);}},atlas);
  assert.equal(polys.length,3);assert.deepEqual(polys[0],s.p);
  const mesh=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(mesh.count,2);
  const {tx,tz}=blockInfo(probe).edges[7],[x,z]=s.p[7];
  for(let j=0;j<2;j++){
    const m=mesh.instanceMatrix.array.subarray(j*16);
    const a=(m[12]-x)*tx+(m[14]-z)*tz;
    near(a,j?27.11:9.11,.03);
    const vicinity=points.filter(p=>Math.abs(p.u-a)<2.06);
    const panel=vicinity.filter(p=>p.y>3&&p.y<19.1&&p.r>p.g*1.55);
    assert.ok(panel.length>450);
    const plane=median(panel.map(p=>p.v));
    const rim=vicinity.filter(p=>p.y>2.42&&p.y<2.8&&p.v-plane>1.3&&p.v-plane<1.82);
    assert.ok(rim.length>=6,[a,rim.length]);
    near(median(rim.map(p=>p.v))-plane,1.64,.18);
    assert.ok(panel.filter(p=>p.v-plane>1.3).length<panel.length*.01);
  }
  assert.deepEqual(b,before);
});

import {svoboduShell72} from '../src/engine/estateFacades72.js';
import {renderCityBlockEntries90} from '../src/engine/cityBlockEntries90.js';
test('L. Svobodu 1741 / 1751 · no supplemental staircases over cellar or landing windows',()=>{
  for(const [model,faces,old] of [
    [find(929),[25,37,45,55],[[19,1.40,1.15],[21,3.06,.95],[31,3.69,.85],[49,2.98,.55]]],
    [find(930),[6,14,22,73],[[2,5.37,.25],[10,10.37,-.35],[20,2.08,-.35],[26,1.86,.35]]]
  ]){
    // Historical positions below are on the *original* cadastral ring.
    const active=svoboduShell72(model);
    const entries=blockEntrance(active,null,terrain(active)).positions;
    assert.deepEqual(entries.map(c=>c.edge),faces);
    let quads=0;
    renderCityBlockEntries90(active,blockInfo(active),entries,{addQuad(){quads++;}},dem);
    assert.equal(quads,0);
    for(const [i,u,plane] of old){
      if(model.i===929||i<20)assert.ok(atlas.facades[model.i+'_'+i]);
      // Width of the old hard-coded canopy was 2.96 m.
      assert.ok(paint(model,i).some(c=>c.b<2.8&&c.r>u-1.48&&c.l<u+1.48));
      const L=blockInfo(model).edges[i].len;
      let wall=0,hood=0;
      wallPoints(model,i,(x,y,v)=>{
        if(x<.20||x>L-.20||Math.abs(x-u)>1.50||y<=0||y>=3.40)return;
        if(Math.abs(v-plane)<.17)wall++;
        if(Math.abs(y-2.7)<.50&&v>plane+.50&&v<plane+2.35)hood++;
      },undefined,true);
      assert.ok(wall>=25&&hood===0,[model.i,i,wall,hood]);
    }
  }
});

import {svoboduShell153} from '../src/engine/svobodu153.js';
test('L. Svobodu 1741 · seven stair/lift projections, four hoods that end above the doors',()=>{
  const b=find(929),before=structuredClone(b),s=svoboduShell153(b);
  assert.notEqual(s,b);assert.equal(svoboduShell153(s),s);
  const info=blockInfo(s),[X,Z]=s.p[13],{tx,tz}=info.edges[13];
  const u=([x,z])=>(x-X)*tx+(z-Z)*tz,d=([x,z])=>(z-Z)*tx-(x-X)*tz;
  const probe={...b,p:b.p.slice()};probe.p[14]=b.p[0];
  const q=[];
  wallPoints(probe,13,(x,y,v,r,g,blue)=>q.push({x,y,v,r,g,blue}),110,true);
  for(const [j,i] of [15,21,29,33,41,49,53].entries()){
    const a=[9.4,23.8,38.2,52.6,70.6,85,99.4][j];
    near(u(s.p[i]),a-2.1);near(d(s.p[i]),1.73);near(d(s.p[i+1]),1.73);
    const cells=paint(s,i);
    assert.equal(cells.length,i===15?7:8);
    assert.ok(cells.every(c=>c.transom&&c.r<2.10&&c.l>.77));
    const level=q.filter(t=>t.y>5&&t.y<24&&t.v>-.5&&t.v<3);
    const flank=level.filter(t=>Math.abs(t.x-a)>2.4&&Math.abs(t.x-a)<3.54);
    const front=level.filter(t=>Math.abs(t.x-a)<1.9&&t.v>1.8);
    assert.ok(front.length>480&&flank.length>240,[i,front.length,flank.length]);
    near(median(front.map(t=>t.v))-median(flank.map(t=>t.v)),1.73,.19);
    const glass=front.filter(t=>t.blue>t.r+15);
    assert.ok(glass.length>35&&glass.filter(t=>t.x>a+.40).length<glass.length*.08,[i,glass.length]);
    const xs=glass.map(t=>t.x).sort((a,b)=>a-b);
    // Sample the centre between both jambs. One vertical edge can
    // have double returns and bias the median towards that edge.
    const centre=(xs[Math.floor(xs.length*.05)]+xs[Math.floor(xs.length*.95)])/2;
    near(centre,a-2.1+(cells[0].l+cells[0].r)/2,.35);
  }
  for(const [i,a] of [[25,31],[37,59.8],[45,77.8],[55,106.6]]){
    near(d(s.p[i]),0);near(d(s.p[(i+1)%56]),0);
    const strip=q.filter(t=>Math.abs(t.x-a)<1.56&&t.v>-.5&&t.v<3);
    const above=strip.filter(t=>t.y>5&&t.y<24);
    const plane=median(above.map(t=>t.v));
    assert.ok(above.length>=350&&above.filter(t=>t.v>plane+1.20).length===0,i);
    assert.ok(strip.filter(t=>t.y>2.32&&t.y<3.12&&t.v>plane+.48&&t.v<plane+1.95).length>10,i);
  }
  assert.deepEqual(b,before);
});

test('L. Svobodu 1741 · 929_17 raised door with a low landing and descending flight',()=>{
  const b=find(929),s=svoboduShell153(b),info=blockInfo(s);
  assert.ok(atlas.photoKeys.includes('929_17')&&atlas.photoKeys.includes('929_29'));
  const p={...b,p:b.p.slice()};p.p[14]=b.p[0];
  const points=[];
  const probeEdge=info.edges[13];
  for(const i of [13,14])p.p[i]=[p.p[i][0]-2*probeEdge.tz,p.p[i][1]+2*probeEdge.tx];
  wallPoints(p,13,(x,y,depth)=>{
    const d=depth+2;
    if(x>=7.48&&x<11.15&&y>-.5&&y<24)points.push({x,y,d});
  },15,true);
  // The mapped approach is not a full-height extension.
  assert.ok(points.filter(q=>q.d>3.1&&q.y>6).length<5);
  assert.ok(points.filter(q=>q.y>4.22&&q.y<4.53&&q.d>2.75&&q.d<4.20).length>10);
  assert.ok(points.filter(q=>q.y>1.51&&q.y<1.85&&q.d>2.75&&q.d<3.93).length>12);
  for(const [v,y] of [[4.13,1.10],[4.83,.8],[5.72,.39]]){
    const support=points.filter(q=>q.x<9.43&&Math.abs(q.d-v)<.25&&Math.abs(q.y-y)<.24);
    assert.ok(support.length>=3,[v,support.length]);
  }
  assert.deepEqual(blockEntrance(s,null,terrain(s)).positions.map(t=>t.edge),[15,25,37,45,55]);
  const polygons=[];
  const geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
  assert.equal(polygons.length,3);assert.deepEqual(polygons[0],s.p);
  const {tx,tz}=info.edges[15],[x,z]=s.p[15];
  const steps=polygons[2].map(([a,b])=>(b-z)*tx-(a-x)*tz);
  near(Math.min(...steps),1.2);near(Math.max(...steps),3.84);
  const door=geom.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(door.count,5);
  const m=door.instanceMatrix.array;
  near((m[12]-x)*tx+(m[14]-z)*tz,1.42);
  near(m[13]-1.11-dem.surfaceAt(x+tx*1.11-tz*3.93,z+tz*1.11+tx*3.93),1.69);
});

test('L. Svobodu 1751 · eight measured cores and rooftop rooms, no shaft above entrance 73',()=>{
  const b=find(930),saved=structuredClone(b),s=svoboduShell72(b);
  const info=blockInfo(s),[X,Z]=s.p[67],{tx,tz}=info.edges[67];
  const u=([x,z])=>(x-X)*tx+(z-Z)*tz,d=([x,z])=>(z-Z)*tx-(x-X)*tz;
  const probe={...s,p:s.p.slice()};probe.p[68]=s.p[27];
  const points=[];
  wallPoints(probe,67,(x,y,v,r,g,blue)=>points.push({x,y,v,r,g,blue}),131,true);
  const {rooms,frame:[a,c,dx,dz]}=s.blockRoof;
  assert.equal(rooms.length,8);
  for(const [j,i] of [69,0,4,8,12,16,20,24].entries()){
    const peak=[9.52,23.89,42.01,56.39,74.62,88.97,107.19,121.53][j];
    const start=u(s.p[i]),centre=(start+u(s.p[i+1]))*.5;
    near(centre,peak,.16);near(d(s.p[i]),1.76);near(d(s.p[i+1]),1.76);
    const [x,y]=rooms[7-j],corner=[a+dx*x-dz*y,c+dz*x+dx*y];
    near(u(corner),centre);near(d(corner),1.735);
    const strip=points.filter(t=>Math.abs(t.x-peak)<2.33&&t.v>.88&&t.v<2.30);
    const room=strip.filter(t=>t.y>26.9);
    assert.ok(room.length>=130,[i,room.length]);
    near(median(room.map(t=>t.v)),d(corner),.16);
    const front=strip.filter(t=>t.y>5&&t.y<24);
    assert.ok(front.length>=1000,[i,front.length]);
    near(median(front.map(t=>t.v)),d(s.p[i]),.15);
    const cells=paint(s,i);
    assert.equal(cells.length,8);
    assert.ok(cells.every(t=>t.r<2.34&&t.transom&&t.panes===1));
    const glass=front.filter(t=>t.blue>t.r+15);
    assert.ok(glass.length>55&&glass.filter(t=>t.x>centre+.25).length<glass.length*.08);
    near(median(glass.map(t=>t.x)),start+(cells[0].l+cells[0].r)/2,.40);
    for(const k of [(i+76)%77,i+1])assert.equal(paint(s,k).length,0);
  }
  const access=blockEntrance(s,null,terrain(s)).positions;
  assert.deepEqual(access.map(t=>t.edge),[6,14,22,73]);
  for(const {edge:i,x} of access){
    const target=u(s.p[i])+x;
    near(d(s.p[i]),0);near(d(s.p[i+1]),0);
    const strip=points.filter(t=>Math.abs(t.x-target)<1.86);
    const hood=strip.filter(t=>t.y>2.20&&t.y<3.20&&t.v>.58&&t.v<1.92);
    assert.ok(hood.length>=8,[i,hood.length]);
    const high=strip.filter(t=>t.y>6&&t.y<24&&Math.abs(t.v)<2.0);
    near(median(high.map(t=>t.v)),0,.18);
    assert.ok(high.filter(t=>t.v>.65).length<high.length*.01);
  }
  assert.deepEqual(b,saved);
});

test('L. Svobodu 1751 · 8 projecting and 6 inset red stacks on the same grid as the north stairs',()=>{
  const s=svoboduShell72(find(930)),probe={...s,p:s.p.slice()};probe.p[29]=s.p[66];
  const [X,Z]=s.p[28],{tx,tz}=blockInfo(probe).edges[28];
  const u=([x,z])=>(x-X)*tx+(z-Z)*tz,d=([x,z])=>(z-Z)*tx-(x-X)*tz;
  near(d(s.p[67]),-11.57);near(d(s.p[27]),-11.57);
  const points=[];
  wallPoints(probe,28,(x,y,v,r,g,blue)=>{
    if(y>8&&y<24&&v>-2.45&&v<2.00)points.push({x,v,r,g,blue});
  },131,true);
  let columns=0,projected=0,flush=0;
  for(const i of [28,30,32,34,37,39,42,44,47,49,51,53,56,58,61,63,65]){
    const cells=paint(s,i);
    for(const c of cells.filter(t=>t.row===0)){
      const axis=u(s.p[i])+(c.l+c.r)/2,offset=d(s.p[i]);
      const group=points.filter(t=>Math.abs(t.x-axis)<1.0);
      assert.ok(group.length>440,[i,axis,group.length]);
      const red=group.filter(t=>t.r-t.g>41&&t.g-t.blue<8);
      const n=red.length/group.length;
      assert.ok(c.balcony?n>.27:n<.04,[i,n]);
      assert.equal(cells.filter(t=>Math.abs((t.l+t.r)/2-(c.l+c.r)/2)<.01&&t.row>=0).length,8);
      if(c.balcony){
        const front=red.filter(t=>t.v>1.0);
        if(offset>1){
          projected++;
          near(offset,1.42);assert.ok(front.length>145,[i,front.length]);
          near(median(front.map(t=>t.v)),offset,.30);
        }else{
          flush++;
          near(offset,0);assert.ok(front.length<red.length*.05);
        }
      }else{
        // Gold plaster is in front of the blue/grey glass. Using the
        // centre of the glazing would bias the measured facade depth.
        const plaster=group.filter(t=>t.r>t.blue+20);
        assert.ok(plaster.length>80);
        near(offset,0);near(median(plaster.map(t=>t.v)),0,.20);
      }
      columns++;
    }
  }
  assert.equal(columns,36);assert.equal(projected,8);assert.equal(flush,6);
});

test('Družstevná 840, 842, 843, 846 · 2+1 entrances per building across both wings',()=>{
  for(const [id,doors,old] of [
    [2483,[12,17,2],[[15,-.525,6.43],[5,.61,3.16,15.78]]],
    [2484,[7,12,16],[[10,-.125,6.44],[0,-.725,3.21,16.07]]],
    [2486,[2,7,17],[[5,.175,6.44],[14,-1.42,3.17,15.85]]],
    [2487,[2,19,13],[[0,-.325,6.54],[10,-1.31,3.13,15.67]]]
  ]){
    const b=find(id),actual=[];
    assert.equal(b.surveyWings.length,2);
    for(const [j,wing] of b.surveyWings.entries()){
      const primary=blockEntrance(wing,null,terrain(wing));
      const entries=primary.positions??[primary];
      actual.push(...entries.map(d=>wing.originalEdges[d.edge]));
      let quads=0;
      renderCityBlockEntries90(wing,blockInfo(wing),entries,{addQuad(){quads++;}},dem);
      assert.equal(quads,0,id+' · no extra portal or footpath');
      const [edge,plane,...centres]=old[j];
      if(!j)assert.ok(atlas.facades[id+'_'+edge]);
      const cells=paint(wing,wing.originalEdges.indexOf(edge));
      if(!j)assert.equal(cells.filter(c=>c.row===-1).length,4);
      const points=[];
      wallPoints(b,edge,(x,y,v)=>{
        if(y>1.15&&y<3.65)points.push({x,y,v});
      },undefined,true);
      // The cadastral ring is not the measured plane. The offsets on
      // 2486_14 and 2487_10 are more than a metre behind the ring.
      for(const u of centres){
        const strip=points.filter(t=>Math.abs(t.x-u)<1.50);
        const wall=strip.filter(t=>Math.abs(t.v-plane)<.26);
        assert.ok(wall.length>=70,[id,edge,u,wall.length]);
        near(median(wall.map(t=>t.v)),plane,.16);
        assert.ok(!strip.some(t=>t.y>2.20&&t.v>plane+.50&&t.v<plane+2.35));
      }
    }
    assert.deepEqual(actual,doors);
    const geom=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch')?.count,3);
  }
});

test('Tomášová 833/70 · six rear recesses line up with the red returns in all three BU parts',()=>{
  const b=find(5783),info=blockInfo(b);
  const primary=blockEntrance(b,null,terrain(b)).positions;
  assert.deepEqual(primary.map(d=>d.edge),[1,1,3,3,5,5]);
  const shapes=[],panels=[];
  renderCityBlockEntries90(b,info,primary,{addQuad(mat,a,c,d,e){
    if(Math.abs(Math.hypot(c[0]-a[0],c[2]-a[2])-1.04)<.01&&Math.abs(e[1]-a[1]-2.17)<.01)panels.push([a,c]);
  }},dem,{addPolygon(p){shapes.push(p);}});
  assert.equal(panels.length,6);assert.equal(shapes.length,12);
  for(const [i,plane] of [[7,.03],[9,.42],[11,.48]]){
    const L=info.edges[i].len,{tx,tz}=info.edges[i],[X,Z]=b.p[i];
    const u=([x,z])=>(x-X)*tx+(z-Z)*tz,d=([x,z])=>(z-Z)*tx-(x-X)*tz;
    const points=[];
    wallPoints(b,i,(x,y,v,r,g,blue)=>{
      if(y>-.5&&y<3.8&&v>-1.2&&v<3.6)points.push({x,y,v,r,g,blue});
    },undefined,true);
    const openings=paint(b,i);
    assert.equal(openings.filter(c=>c.cellar).length,8);
    for(const x of [L*.25,L*.75]){
      const [left,right]=shapes.splice(0,2);
      const posts=points.filter(t=>Math.abs(t.x-x)<2.06&&Math.abs(t.x-x)>1.47&&
        t.v>plane+.4&&t.v<plane+1.40&&t.y>1.3&&t.r>t.g+19&&t.r>t.blue+12);
      const hood=points.filter(t=>Math.abs(t.x-x)<1.50&&t.v>plane+.45&&t.v<plane+1.50&&t.y>3);
      assert.ok(posts.length>=24&&hood.length>=12,[i,x,posts.length,hood.length]);
      const centre=(median(posts.filter(t=>t.x<x).map(t=>t.x))+median(posts.filter(t=>t.x>x).map(t=>t.x)))/2;
      near(centre,(u(left[0])+u(right[3]))/2,.27);
      near(median(hood.map(t=>t.y)),3.45,.19);
      near(d(left[1]),1.23);near(d(right[2]),1.23);
      const [a,c]=panels.shift(),axis=(u([a[0],a[2]])+u([c[0],c[2]]))*.5;
      near(axis,x-.57);
      const band=(l,r)=>points.filter(t=>Math.abs(t.v-plane)<.50&&t.y>.8&&t.y<2.8&&
        t.x>x+l&&t.x<x+r).map(t=>t.r);
      const panel=band(-.99,-.14),plaster=band(.02,1.38);
      assert.ok(panel.length>=10&&plaster.length>=19);
      assert.ok(median(panel)<median(plaster)-15);
      assert.ok(openings.every(c=>c.b>=3.57||c.r<=x-1.80||c.l>=x+1.80));
    }
  }
});

test('Športová 1539 · four aligned stairs, eight residential levels and no landings on lift projections',()=>{
  const b=find(602),info=blockInfo(b),before=structuredClone(b);
  const all=blockEntrance(b,null,terrain(b)),surveyed=d=>!d.resident;
  // A resident confirmed the four park-side doors in December 2026.
  assert.deepEqual(all.positions.filter(d=>d.resident).map(d=>d.edge),[3,7,11,16]);
  const primary={positions:all.positions.filter(surveyed),stairs:all.stairs.filter((_,j)=>surveyed(all.positions[j]))};
  assert.equal(info.floors,8);near(info.pitch,2.85);
  assert.deepEqual(primary.positions.map(t=>t.edge),[20,20,21,22]);
  assert.deepEqual(primary.positions.map(t=>t.inferred),[false,true,true,true]);
  const [X,Z]=b.p[20],{tx,tz}=info.edges[20];
  const u=([x,z])=>(x-X)*tx+(z-Z)*tz;
  for(const [j,{edge,x}] of primary.positions.entries()){
    const [l,r]=[[16,17],[11,13],[7,8],[3,4]][j];
    near(u(b.p[edge])+x,(u(b.p[l])+u(b.p[r]))/2,.27);
    for(let i=l-1;i<=r;i++)assert.equal(paint(b,i).length,0);
    const flight=primary.stairs[j];
    near(flight.base-flight.ground,1.38);near(flight.foot-flight.lip,1.96);
  }
  const openings=[20,21,22,23].flatMap(i=>paint(b,i));
  assert.equal(openings.filter(c=>c.landing).length,28);
  assert.equal(openings.filter(c=>c.cellar).length,6);
  assert.equal(openings.filter(c=>c.row>=0&&!c.landing).length,120);
  renderCityBlockEntries90(b,info,primary.positions,{addQuad(){assert.fail('duplicate approach');}},dem);
  const solids=[],geom=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){solids.push(p);}},atlas);
  assert.equal(solids.length,9);
  assert.equal(geom.children.find(o=>o.material?.name==='shopDoorArch')?.count,8);
  assert.deepEqual(b,before);
});

test('Športová 1539 · registered wall recesses, both stair passes and the rooftop room',()=>{
  const b=find(602),probe={...b,p:b.p.slice()};
  // The western half of this street is outside SRF1 coverage.
  probe.p[21]=b.p[20].map((x,j)=>x+(b.p[0][j]-x)*.25);
  const points=[];
  wallPoints(probe,20,(x,y,v)=>points.push({x,y,v}),15,true);
  // Two axes cover eight storeys above six service lights. Compare
  // the depth of the reveals with the plaster between rows.
  for(const c of paint(b,20)){
    if(!c.cellar&&c.axis>2)continue;
    if(c.landing&&![1,2,5,7].includes(c.row))continue;
    const strip=points.filter(t=>t.x>c.l&&t.x<c.r&&t.v>-.80&&t.v<-.568);
    const reveal=strip.filter(t=>t.y>c.b-.16&&t.y<c.t+.16);
    assert.ok(reveal.length>=(c.cellar?6:3),[c.l,c.b,reveal.length]);
    if(!c.cellar){
      const wall=strip.filter(t=>t.y>c.t+.16&&t.y<c.b+2.85-.16);
      assert.ok(reveal.length>wall.length*2,[c.l,c.b,reveal.length,wall.length]);
    }
  }
  const band=v=>points.filter(t=>Math.abs(t.x-9.84)<1.03&&Math.abs(t.v-v)<.16&&t.y>-.97&&t.y<1.30).map(t=>t.y);
  const high=band(.82),low=band(2.82);
  assert.ok(high.length>=20&&low.length>=12);
  near(median(high.filter(h=>h<.77))-median(low.filter(h=>h<-.56)),1.38,.13);
  near(median(high.filter(h=>h>.85))-median(low.filter(h=>h>-.37)),1.38,.13);
  const rim=points.filter(t=>t.x<11&&Math.abs(t.v+.40)<.25);
  near(Math.max(...rim.map(t=>t.y)),b.h+.42,.15);
  const roof=points.filter(t=>t.x<12&&t.y>25.93);
  assert.ok(roof.length>=160);
  const {rooms,width,depth,rise}=b.blockRoof;
  assert.equal(rooms.length,1);
  const [[u,v]]=rooms;
  near(median(roof.filter(t=>t.v<-2.83).map(t=>t.x)),u-width/2,.11);
  near(median(roof.filter(t=>t.x>8.34).map(t=>t.v)),v+depth,.10);
  near(Math.max(...roof.map(t=>t.y)),b.h+.42+rise,.08);
});

import {novomeskehoShell71} from '../src/engine/estateFacades71.js';
import {measuredSvobodu154} from '../src/engine/svobodu154.js';
test('Novomeského 1752 meets Svobodu 1751 with four measured corner stacks and six real courtyard doors',()=>{
  const b=find(933),before=structuredClone(b),s=novomeskehoShell71(b),next=measuredSvobodu154(find(930));
  assert.equal(s.p.length,60);
  assert.equal(s.f[59]&1,1);
  assert.equal(s.f[57]&1,0);
  for(const [i,j] of [[0,27],[59,28]])for(const k of [0,1])near(s.p[i][k],next.p[j][k],.002);
  const info=blockInfo(s);
  for(const i of [0,1,3,56]){
    const cells=paint(s,i),stack=cells.filter(c=>!c.cellar);
    assert.equal(stack.length,8);
    assert.equal(cells.length,i===3?8:9);
    const hits=stack.map(()=>0);
    wallPoints(s,i,(u,h,v,r,g,blue)=>{
      if(v< -1.05||v>.35||blue<=r+6||blue<=g-12)return;
      for(const [j,c] of stack.entries()){
        if(Math.abs(u-(c.l+c.r)/2)<.83&&h>4+2.8*j&&h<6.45+2.8*j)hits[j]++;
      }
    },undefined,true);
    assert.ok(hits.every(n=>n>=2),i+' '+hits);
  }
  const access=blockEntrance(s,13,terrain(s)).positions;
  assert.deepEqual(access.map(q=>q.edge),[17,23,30,36,42,49,3,7,11,13,13,13]);
  const polys=[],group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){polys.push(q);}},atlas);
  assert.deepEqual(polys[0],s.p);
  const doors=group.children.find(q=>q.material?.name==='shopDoorArch');
  assert.equal(doors.count,12);
  for(const [i,{edge,x}] of access.slice(6).entries()){
    const {tx,tz}=info.edges[edge],[a,c]=s.p[edge],face=s.court158[edge];
    const q=face.doors.find(d=>Math.abs(d.x-x)<.01),m=doors.instanceMatrix.array.subarray(16*(6+i));
    const at=(u,v)=>[a+tx*u-tz*v,c+tz*u+tx*v];
    const [X,Z]=at(x,q.d+.055);
    near(m[12],X);near(m[14],Z);
    assert.ok(m[5]>1.91&&m[5]<2.07);
    near(m[13]-m[5]*.5-.05-dem.surfaceAt(...at(x,q.reach+.53)),.22);
    assert.deepEqual(polys[i+7][1],at(q.l-.11,q.reach+.28));
    assert.ok(face.plinth.every(([l,r])=>r<=q.l||l>=q.r));
    assert.ok(paint(s,edge).every(cell=>cell.r<=q.l||cell.l>=q.r||cell.b>q.t+.15));
    const returns=[],landing=[],cover=[];
    wallPoints(s,edge,(u,h,v)=>{
      if(Math.abs(u-x)>=1.02)return;
      // Use the higher pass on all six approaches. The eastern three
      // have a second matching, vertically offset pavement profile.
      if(h>1.16&&h<2.83&&Math.abs(v-q.d)<.36)returns.push(v);
      if(Math.abs(h-.92)<.085&&v>q.d-.15&&v<q.d+1.74)landing.push(v);
      if(h>3.27&&h<3.82&&v>q.d+.38&&v<q.d+1.9)cover.push(v);
    },undefined,true);
    assert.ok(returns.length>=24&&landing.length>=10&&cover.length>=20,
      edge+' '+[returns.length,landing.length,cover.length]);
    near(median(returns),q.d,.12);
  }
  assert.deepEqual(b,before);
});

test('Jánošíkova 1524 · pavement offset, five rows of six decks and three measured front covers',()=>{
  const b=find(607),info=blockInfo(b),{tx,tz}=info.edges[1];
  const cells=paint(b,1),decks=cells.filter(c=>c.balcony);
  assert.equal(info.floors,6);
  assert.equal(decks.length,30);
  assert.ok(decks.every(c=>c.row>=1&&c.row<=5&&c.deck>3.30&&c.reach>.88));
  const probe={...b,p:b.p.slice()};
  for(const i of [1,2])probe.p[i]=[b.p[i][0]-10*tz,b.p[i][1]+10*tx];
  const pavement=[];
  wallPoints(probe,1,(u,h,v)=>{
    if(v>-.5&&v<2&&u<50&&h>4.7&&h<5.2)pavement.push(h);
  },undefined,true);
  assert.ok(pavement.length>=300);
  const road=median(pavement);
  near(road,4.95,.05);
  const hits=decks.map(()=>0),hood=[[],[],[]],axis=Array(15).fill(0);
  wallPoints(b,1,(u,h,v)=>{
    const d=v-.009*u+.13;
    if(d>.56&&d<1.38){
      for(const [j,c] of decks.entries()){
        if(Math.abs(u-(c.l+c.r)/2)<1.50&&h-road>c.b-.23&&h-road<c.b+1.10)hits[j]++;
      }
      for(const [j,[x]] of b.series.edges[1].windows.entries())if(Math.abs(u-x)<1.50)axis[j]++;
    }
    if(d>.9&&d<1.4&&h>7.72&&h<8.03){
      for(const j of [0,1,2])if(Math.abs(u-8.54-18*j)<2.30)hood[j].push(u);
    }
  },undefined,true);
  assert.deepEqual(axis.map((n,j)=>n>250?j:null).filter(j=>j!=null),[0,4,5,9,10,14]);
  assert.ok(hits.every(n=>n>=6),hits);
  for(const [j,row] of hood.entries()){
    assert.ok(row.length>=3);
    near(Math.min(...row),6.37+18*j,.21);
    near(Math.max(...row),10.71+18*j,.40);
  }
});

test('Jánošíkova 1524 · only the rear approach with the registered slope gets the high flight',()=>{
  const b=find(607),before=structuredClone(b),info=blockInfo(b);
  const {positions,stairs}=blockEntrance(b,null,terrain(b));
  assert.deepEqual(positions.map(q=>q.edge),[1,1,1,3,3,3]);
  assert.deepEqual(stairs.map(Boolean),[false,false,false,true,false,false]);
  const s=stairs[3],u=positions[3].x;
  near(s.base-s.ground,1.32);near(s.foot,3.79);near(s.half,1.57);
  const landing=[],tread=[],pavement=[];
  wallPoints(b,3,(x,y,v)=>{
    if(Math.abs(x-u)>1.02)return;
    if(v>1.3&&v<1.55)landing.push(y);
    if(v>2.27&&v<2.77)tread.push(y);
    if(v>3.9&&v<4.2)pavement.push(y);
  },undefined,true);
  assert.ok(landing.length>=2&&tread.length>=2&&pavement.length>0);
  near(median(landing)-median(pavement),s.base-s.ground,.05);
  assert.ok(median(tread)<median(landing)-.3&&median(tread)>median(pavement)+.5);
  for(const {edge,x} of positions){
    const openings=paint(b,edge);
    assert.ok(openings.every(c=>c.b>2.87||c.l>x+.76||c.r<x-.76));
  }
  const polygons=[];
  const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){polygons.push(q);}},atlas);
  const doors=group.children.find(q=>q.material?.name==='shopDoorArch');
  assert.equal(doors.count,6);assert.equal(polygons.length,8);
  const {tx,tz}=info.edges[3],[a,c]=b.p[3];
  const step=Math.max(...polygons.at(-1).map(([x,z])=>(z-c)*tx-(x-a)*tz));
  near(step,s.foot+.02);
  near(doors.instanceMatrix.array[3*16+13],b.yg+.14+s.base+1.10);
  assert.deepEqual(b,before);
});
