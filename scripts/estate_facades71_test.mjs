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

import {renderWest64} from '../src/engine/estateFacades64.js';
import {novomeskehoShell71} from '../src/engine/estateFacades71.js';
import {novomeskehoMaterial71} from '../src/engine/estateFacades71.js';
import * as THREE from 'three';
const b=find(933),before=structuredClone(b.p),shell=novomeskehoShell71(b),info=blockInfo(shell);
const mid=c=>(c.l+c.r)/2;
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
test('Novomeského 1752: red balustrades in 11 registered stacks, none over the other 16 window axes',()=>{
  let all=0,stacks=0;
  for(const i of [5,7,9,11,13,14,54]){
    const cells=paint(shell,i);
    const columns=cells.filter(c=>c.row===0).map(c=>({x:mid(c),deck:c.balcony,red:0,depth:[]}));
    wallPoints(shell,i,(x,h,v,r,g,blue)=>{
      if(v< -4.7||v>.65||h<6||h>24)return;
      for(const q of columns)if(Math.abs(x-q.x)<1.17){
        q.depth.push(v);
        if(r-g>47&&g-blue<1)q.red++;
      }
    });
    for(const {x,deck,red,depth} of columns){
      assert.ok(depth.length>390);
      assert.ok(deck?red>=225&&red/depth.length>.25:red<=12&&red/depth.length<.03,i+' x '+x);
      all++;
      if(deck)stacks++;
    }
    const under=cells.filter(c=>c.niche64);
    const doors=shell.court158[i]?.doors??[];
    assert.equal(under.length+doors.length,columns.filter(c=>c.deck).length,i);
    for(const c of cells.filter(c=>c.balcony)){
      assert.ok([...under,...doors].some(q=>Math.abs(mid(q)-mid(c))<.01));
      let pane=0;
      const box=(key,u,y,d,w,h,t)=>{
        if(key==='glass')pane=d;
        assert.ok(u-w/2>=0&&u+w/2<=info.edges[i].len&&w>0&&h>0&&t>0);
      };
      assert.ok(renderWest64(shell,i,c,builder,b.yg+.14,box,'frame','glass','iron'));
      assert.ok(pane<-1.1&&c.reach<.30);
      if(i===7||i===11)assert.ok(pane<-1.4&&c.reach<.15);
    }
    if(i===54)assert.deepEqual(columns.map(q=>q.deck),[false,true,true]);
    if(i===9)assert.ok(columns.every(q=>!q.deck));
  }
  assert.equal(stacks,11);
  assert.equal(all,27);
});

test('Five rectified elevations use the same low openings, alternating widths and staggered cladding in all eight rows',()=>{
  for(const i of [15,21,28,34,54])assert.ok(atlas.photoKeys.includes('933_'+i));
  for(const i of [15,21,28,34,40,47,53,54]){
    const cells=paint(shell,i);
    const columns=cells.filter(c=>c.row===0);
    for(const c of columns){
      const stack=cells.filter(q=>Math.abs(mid(q)-mid(c))<.01);
      assert.equal(stack.length,9,i);
      for(const q of stack.filter(q=>!q.cellar)){
        assert.equal(q.l,c.l);
        assert.equal(q.r,c.r);
        assert.ok(Math.abs((q.b-c.b)-2.8*q.row)<.001);
      }
      const low=stack.find(q=>q.cellar);
      if(!c.balcony){
        assert.ok(Math.abs((low.r-low.l)-(c.r-c.l))<.05);
        assert.equal(low.t,2.05);
        assert.equal(low.b,1.14);
      }
    }
    if(i===21||i===28)assert.ok(columns[1].r-columns[1].l>2&&columns[0].r-columns[0].l<1.6);
  }
  const m=novomeskehoMaterial71(THREE,4),t=m.map;
  assert.ok(m.vertexColors&&t.generateMipmaps);
  assert.equal(t.wrapS,THREE.RepeatWrapping);
  assert.equal(t.wrapT,THREE.RepeatWrapping);
  assert.equal(t.anisotropy,4);
  const bytes=t.image.data,shades=new Set();
  for(let i=0;i<bytes.length;i+=4)shades.add(bytes[i]);
  assert.ok(shades.size>=7);
  t.dispose();m.dispose();
});

test('The six exterior flights coincide with the measured slopes and no longer reach the upper storeys',()=>{
  assert.equal(novomeskehoShell71(shell),shell);
  assert.equal(shell.rimavaFlights.length,6);
  assert.deepEqual(b.p,before);
  assert.equal(b.h,shell.h);
  assert.deepEqual(blockEntrance(b,13,terrain(b)).positions.map(q=>q.edge),[17,23,30,36,42,49]);
  for(const {left:i,right,x,z,tx,tz,span,profile71:[rise,count,lip,run]} of shell.rimavaFlights){
    const foot=lip+(count-1)*run;
    assert.ok(foot>2.45&&foot<3.2&&rise>=1.40&&rise<1.5);
    for(let k=i;k<=right;k++){
      const [a,c]=shell.p[k];
      assert.ok(Math.abs((a-x)*tz-(c-z)*tx)<.001);
      assert.ok(info.edges[k].len>.45);
      assert.equal(paint(shell,k).length,0);
    }
    const [a,d]=b.p[i];
    const axis=(x-a)*tx+(z-d)*tz;
    const floor=[],landing=[],upper=[],glass=[];
    wallPoints(b,i,(u,h,v,r,g,blue)=>{
      if(Math.abs(u-axis)>.69)return;
      if(h>=6&&h<23){
        upper.push(v);
        if(blue>r-6&&v< -1.90)glass.push(h);
      }
      // Restrict both samples to the actual stair approach. The
      // rear plane of the vestibule is 2.6 to 3.1 metres back.
      if(v< -2.35||v>.70)return;
      if(h>-.4&&h<.07)floor.push(v);
      if(h>.56&&h<1.22)landing.push(v);
    },span);
    assert.ok(upper.length>300&&median(upper)< -2.5);
    assert.ok(landing.length>=20&&floor.length>=20&&median(landing)<median(floor)-.7);
    assert.ok(glass.length>=80);
  }
});

test('The same shell, doors, collision shapes and over-door glazing reach the 3D renderer',()=>{
  const colliders=[],quad={};
  const mesh={...builder,addQuad(key,...p){
    for(const q of p.slice(0,4))assert.ok(q.every(Number.isFinite));
    (quad[key]??=[]).push(p.slice(0,4));
  }};
  const group=buildLoD3Buildings([b],dem,mats,mesh,{...grid,addPolygon:p=>colliders.push(p)},atlas);
  assert.deepEqual(colliders[0],shell.p);
  assert.equal(colliders.length,13);
  const doors=group.children.find(q=>q.material?.name==='shopDoorArch');
  assert.equal(doors.count,12);
  assert.equal(quad.burgundyRoof.length,36);
  assert.equal(quad.winGlassModern.length,42);
  assert.ok(quad.novomeskehoCladding.length>150);
  const d=doors.instanceMatrix.array;
  for(const [j,{x,z,tx,tz,profile71:[rise,n,lip,run]}] of shell.rimavaFlights.entries()){
    const foot=lip+(n-1)*run,ground=dem.surfaceAt(x-tz*foot,z+tx*foot);
    assert.ok(Math.abs(d[16*j+13]-ground-rise-1.10)<.001);
    assert.ok(Math.hypot(d[16*j+12]-x+.055*tz,d[16*j+14]-z-.055*tx)<.001);
    const pane=quad.winGlassModern[7*j];
    assert.ok(pane[0][1]>ground+rise+2.55);
    assert.ok(Math.abs((pane[0][0]+pane[1][0])*.5-x+.026*tz)<.001);
    const reach=colliders[j+1].map(([a,d])=>-(a-x)*tz+(d-z)*tx);
    assert.ok(Math.abs(Math.max(...reach)-foot-.02)<.001);
  }
  assert.deepEqual(b.p,before);
});
