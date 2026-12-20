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

import {estateBoards67} from '../src/engine/estateBoards67.js';
import {layoutImage,signArtwork,verifyArtwork} from '../src/engine/billboardArt.js';
import {evaluateSlotSchedule} from '../src/engine/billing.js';
import {renderBlockRoof} from '../src/engine/blockRoofs.js';
import {gables67} from '../src/engine/estateFacades67.js';

function wallPoints(b,i,inspect){
  const [x,z]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length];
  const {tx,tz,len}=blockInfo(b).edges[i];
  for(let a=Math.floor((Math.min(x,x1)-2.4)/80);a<=Math.floor((Math.max(x,x1)+2.4)/80);a++){
    for(let d=Math.floor((Math.min(z,z1)-2.4)/80);d<=Math.floor((Math.max(z,z1)+2.4)/80);d++){
      scan(a+'_'+d,(p,h,q,r,g,blue)=>{
        const u=(p-x)*tx+(q-z)*tz,v=(q-z)*tx-(p-x)*tz;
        if(u>=0&&u<=len&&v>=-2.4&&v<=2.4)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

test('Three independently editable wall panels align to the photos and leave their windows clear',async()=>{
  assert.equal(estateBoards67.length,5);
  assert.equal(new Set(estateBoards67.map(s=>s.id)).size,5);
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  for(const [id,i,count] of [[2202,1,2],[2381,22,1]]){
    assert.ok(atlas.photoKeys.includes(id+'_'+i));
    const b=find(id),{tx,tz,len}=blockInfo(b).edges[i],[a,d]=b.p[i];
    const panels=estateBoards67.filter(s=>s.id.startsWith('rs_'+id+'_'));
    assert.equal(panels.length,count);
    const rectangles=[];
    for(const slot of panels){
      assert.ok(slot.builtin&&slot.gable&&slot.enabled&&!slot.imageData&&!slot.title&&!slot.subtitle&&!slot.url);
      assert.ok(evaluateSlotSchedule(slot).visible);
      assert.ok(!evaluateSlotSchedule({...slot,enabled:false}).visible);
      const {x,z,yOff,w,h,rotY}=slot;
      assert.ok(Math.abs(rotY-Math.atan2(-tz,tx))<1e-5);
      const offset=(z-d)*tx-(x-a)*tz;
      assert.ok(offset>.158&&offset<.162);
      const u=(x-a)*tx+(z-d)*tz,y=dem.heightAt(x,z)+yOff-b.yg-.14;
      const frame={l:u-w/2-.12,r:u+w/2+.12,b:y-h/2-.12,t:y+h/2+.12};
      assert.ok(frame.l>0&&frame.r<len&&frame.b>.36&&frame.t<b.h);
      const clear=c=>c.l>frame.r||c.r<frame.l||c.b>frame.t||c.t<frame.b;
      assert.ok(rectangles.every(clear)&&paint(b,i).every(clear));
      rectangles.push(frame);
      const fit=layoutImage(w/h,1570,800,false);
      assert.ok(Math.abs(fit.w/fit.h-w/h)<.002);
      const wrong=await signArtwork(pair.privateKey,slot.id,'data:image/png;base64,ZW1wdHk=',true);
      assert.equal(await verifyArtwork(wrong),false);
    }
    const bins=rectangles.map(()=>[0,0,0,0]);
    wallPoints(b,i,(x,y,v,r,g,blue)=>{
      if(v<-.66||v>-.12)return;
      for(const [j,c] of rectangles.entries()){
        if(x<c.l+.12||x>=c.r-.12||y<c.b+.12||y>=c.t-.12)continue;
        if(blue>r+15&&blue>g+8||id===2381&&r>g+19&&r>blue+10){
          bins[j][Math.floor((x-c.l)/(c.r-c.l)*4)]++;
        }
      }
    });
    for(const strip of bins)assert.ok(Math.min(...strip)>=12,id);
  }
});
test('Dobšinského 40 and 42 keep 29 measured decks and the staggered end windows',()=>{
  const b=find(2377),info=blockInfo(b);
  assert.ok(atlas.photoKeys.includes('2377_2')&&atlas.photoKeys.includes('2377_4'));
  assert.equal(info.sill,3.22);
  assert.equal(info.pitch,2.88);
  assert.equal(paint(b,0).filter(c=>c.cellar).length,2);
  assert.equal(info.floors,8);
  const decks=b.p.flatMap((_,i)=>paint(b,i)).filter(c=>c.balcony);
  assert.equal(decks.length,29);
  assert.ok(decks.every(c=>c.skol60&&c.reach>=2&&Math.abs(c.b-(info.sill-.83+info.pitch*c.row))<.001));
  for(const i of [2,4]){
    const cells=paint(b,i);
    assert.deepEqual(cells.map(c=>c.row).sort(),i===2?[2,3,5,6]:[1,2,4,6,7]);
    const hits=cells.map(()=>0);
    wallPoints(b,i,(x,y,v)=>{
      const wall=i===2?.00691*x+.00013*y-.484:-.00752*x-.00206*y-.302;
      if(v<wall-.52||v>wall-.105)return;
      for(const [j,c] of cells.entries()){
        // Compare with the lower pass in its original vertical datum.
        const h=info.sill+.73+.70+info.pitch*c.row;
        if(x>=c.l-.10&&x<=c.r+.10&&Math.abs(y-h)<1.07)hits[j]++;
      }
    });
    for(const [j,c] of cells.entries())assert.ok(hits[j]>=(i===2&&!c.balcony?3:12),i+" / "+j+" has "+hits[j]+" hits");
  }
  const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  assert.equal(group.children.find(o=>o.material?.name==='shopDoorArch').count,2);
  for(const o of group.children)if(o.instanceMatrix)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
});
test('Dobšinského setback and lights coincide with the lower SRF1 pass',()=>{
  const b=find(2377),base=b.yg+.14,planes=[],lights=[],cellars=paint(b,0).filter(c=>c.cellar);
  const hits=[0,0],{tx,tz}=blockInfo(b).edges[0],[x,z]=b.p[0];
  renderBlockRoof(b,{addQuad(mat,A,B,C){
    if(mat!=='winGlassModern'&&C[1]-B[1]<3.94)return;
    const dx=B[0]-A[0],dz=B[2]-A[2],len=Math.hypot(dx,dz);
    const group=mat==='winGlassModern'?lights:planes,prev=group.at(-1);
    if(group===planes&&prev&&Math.abs(dx/len-prev.tx)+Math.abs(dz/len-prev.tz)<.001){
      prev.len+=len+Math.hypot(A[0]-prev.end[0],A[2]-prev.end[2]);
      prev.end=B;
      return;
    }
    group.push({x:A[0],z:A[2],tx:dx/len,tz:dz/len,len,end:B,lo:A[1]+.70,hi:C[1]+.70,hits:0,cap:0});
  }},base);
  assert.equal(planes.length,24);
  assert.equal(lights.length,7);
  const spans=[...planes,...lights];
  scan('-4_7',(X,Y,Z,r)=>{
    if(X< -300||X> -285||Z<574||Z>613)return;
    if(Y<base+3){
      const u=(X-x)*tx+(Z-z)*tz,d=(Z-z)*tx-(X-x)*tz;
      if(d<-.32&&d>-.72&&r<174)cellars.forEach((c,j)=>{
        if(u>c.l&&u<c.r&&Y>base+.70+c.b&&Y<base+.70+c.t)hits[j]++;
      });
    }
    if(Y<base+26.45||Y>base+29.92)return;
    for(const span of spans){
      const dx=X-span.x,dz=Z-span.z,u=dx*span.tx+dz*span.tz,v=dz*span.tx-dx*span.tz;
      if(Y<span.lo-.02||Y>span.hi+.04)continue;
      if(span.hi>base+29.5){
        if(u<.12||u>span.len-.12||Math.abs(v)>.15)continue;
        if(Y>span.hi-.33)span.cap++;
      }else if(u<-.06||u>span.len+.06||v<-.28||v>.06)continue;
      span.hits++;
    }
  });
  assert.ok(Math.min(...hits)>=14,hits);
  for(const [i,p] of planes.entries())assert.ok(p.hits>=12&&p.cap>0,[i,p.hits,p.cap]);
  for(const [i,p] of lights.entries())assert.ok(p.hits>=10,[i,p.hits]);
});

test('K. Mikszátha 294 gable panel fits the original light field with blue lettering',()=>{
  const slot=estateBoards67.find(s=>s.id==='rs_4605_16'),b=find(4605),[a,d]=b.p[16];
  const {tx,tz}=blockInfo(b).edges[16],{x,z,yOff,w,h,rotY}=slot;
  const u=(x-a)*tx+(z-d)*tz,y=dem.heightAt(x,z)+yOff-b.yg-.14;
  assert.ok(Math.abs(rotY-Math.atan2(-tz,tx))<1e-5);
  assert.ok(Math.abs((z-d)*tx-(x-a)*tz-.16)<1e-5);
  assert.ok(Math.abs(u-w/2-2.98)<.001&&Math.abs(u+w/2-8.37)<.001);
  assert.ok(Math.abs(y-h/2-4.4)<.001&&Math.abs(y+h/2-10.41)<.001);
  const stripes=[0,0,0,0];
  let upper=0;
  wallPoints(b,16,(a,d,v,r,g,blue)=>{
    if(Math.abs(v)>.21||Math.abs(a-u)>=w/2||Math.abs(d-y)>=h/2)return;
    if(r-blue<12)stripes[Math.floor((a-u+w/2)/w*4)]++;
    if(d>y+1.5&&blue>r+15)upper++;
  });
  assert.ok(Math.min(...stripes)>100&&upper>50,[...stripes,upper]);
});

test('K. Mikszátha gables retain blind walls and the two different central fields',()=>{
  const b=find(4605);
  assert.ok(atlas.photoKeys.includes('4605_0'));
  for(const i of [0,16]){
    const bands=[],len=blockInfo(b).edges[i].len;
    assert.equal(paint(b,i).length,0);
    const result=gables67(b,i,[],len,b.h,(...args)=>bands.push(args));
    assert.equal(result.bays.length,0);
    assert.equal(bands.length,i===0?2:3);
    const [l,r,low,top]=bands.at(-1),middle=[],sides=[];
    wallPoints(b,i,(x,y,v,red,g,blue)=>{
      if(Math.abs(v-(i===0?.23:0))>.21||y<low+.2||y>top-.2)return;
      if(x>l+.15&&x<r-.15)middle.push(red-blue);
      if(x<l-.3||x>r+.3)sides.push(red-blue);
    });
    const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
    assert.ok(middle.length>=1200&&sides.length>=900);
    assert.ok(median(sides)-median(middle)>(i===0?18:65));
  }
});
