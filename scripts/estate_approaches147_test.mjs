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
