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

import {courtyardShell74,cukrovarskaDeck74} from '../src/engine/estateApproaches74.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const b=find(4045),shell=courtyardShell74(b),info=blockInfo(b);
const front=[3,15,20,24,30,34,38];
test('Cukrovarská 1604: 35 window clusters above the seven green courtyard doors in the SRF1 returns',()=>{
  const {positions,stairs}=blockEntrance(shell,null,terrain(shell));
  assert.deepEqual(positions.slice(7).map(d=>d.edge),front);
  for(const [k,i] of front.entries()){
    const x=positions[k+7].x,flight=stairs[k+7];
    const upper=[],side=[],step=[],base=[],canopy=[],green=[],rows=Array(5).fill(0);
    wallPoints(b,i,(u,h,v,r,g,blue)=>{
      if(Math.abs(x-u)<.93){
        if(h>=4&&h<17.3&&v<-.3&&v> -2.0)upper.push(v);
        if(v>1.3&&v<2.4&&h<1.6)base.push(h);
        if(v>-.91&&v<-.18&&h<1.32)step.push(h);
        if(v>-.53&&v<1.24&&h>1.17&&h<3.66)canopy.push(h);
        if(h>=4&&h<17.3&&v<-.3&&v> -2.0&&blue>r+7){
          const j=Math.round((h-5.06)/2.85);
          if(Math.abs(h-5.06-j*2.85)<.81)rows[j]++;
        }
      }
      if(Math.abs(x-u)>1.24&&Math.abs(x-u)<2.36&&h>=4&&h<17.3&&v<-.3&&v> -2.0)side.push(v);
      if(h>1.21&&h<3.2&&v> -1.87&&v<.05&&g>r+16&&g>blue+8)green.push(u);
    },i===15?3.86:undefined);
    assert.ok(upper.length>=320&&side.length>=220&&Math.abs(median(upper)-median(side))<.22,i);
    assert.ok(median(upper)< -1.1&&median(side)< -1.05,i);
    assert.ok(green.length>=65&&canopy.length>=8&&median(canopy)>3.01&&median(canopy)<3.47,i);
    assert.ok(step.length>=6&&base.length>=15&&Math.abs(median(step)-median(base)-flight.count*flight.step)<.11,i);
    const cells=paint(shell,i);
    assert.equal(cells.length,5);
    assert.ok(rows.every(n=>n>=10),i);
    for(const c of cells){
      assert.ok(Math.abs((c.l+c.r)/2-x)<.001&&!c.balcony&&c.panes===3);
      assert.ok(c.b>flight.base+2.55&&Math.abs(c.b-4.08-c.row*2.85)<.001);
    }
  }
});

test('Two enclosed balconies on 4045_32 return glass at the railing plane instead of the recessed back wall',()=>{
  assert.ok(atlas.photoKeys.includes('4045_5'));
  assert.ok(atlas.facades['4045_32']);
  const bays=paint(shell,32).filter(c=>c.balcony);
  assert.equal(bays.length,10);
  const screens=[],points=[];
  wallPoints(b,32,(u,h,v)=>points.push([u,h,v]));
  for(const c of bays){
    const x=(c.l+c.r)/2,y=3.54+2.84*c.row;
    const lower=[],upper=[];
    points.forEach(([u,h,v])=>{
      if(Math.abs(x-u)>1.36||v< -1.6||v>.85)return;
      if(h>y+1.23&&h<y+2.49)upper.push(v);
      if(h>y+.10&&h<y+.88)lower.push(v);
    });
    let count=0;
    const mesh={...builder,addQuad(key,...p){
      if(key==='winGlassModern')count++;
      for(const q of p.slice(0,4))assert.ok(q.every(Number.isFinite));
    }};
    assert.ok(cukrovarskaDeck74(shell,32,c,mesh,b.yg+.14,()=>{},'trimWhite'));
    assert.ok(upper.length>30&&lower.length>20);
    const delta=median(lower)-median(upper);
    if(count){
      assert.equal(count,1);
      assert.ok(Math.abs(delta)<.11);
      screens.push([c.axis,c.row]);
    }else if(c.row<4)assert.ok(delta>.53,c.axis+' '+c.row);
  }
  assert.deepEqual(screens,[[1,1],[1,2]]);
});

test('All fourteen doors and both glazed balconies reach the renderer while the source footprint stays editable',()=>{
  const before=structuredClone(b),colliders=[],panes=[];
  assert.equal(courtyardShell74(shell),shell);
  const mesh={...builder,addQuad(key,...p){
    if(key==='winGlassModern')panes.push(p.slice(0,4));
    for(const q of p.slice(0,4))assert.ok(q.every(Number.isFinite));
  }};
  const group=buildLoD3Buildings([b],dem,mats,mesh,{...grid,addPolygon:p=>colliders.push(p)},atlas);
  assert.equal(group.children.find(q=>q.material?.name==='shopDoorArch').count,14);
  assert.equal(panes.length,2);
  assert.equal(colliders.length,15);
  assert.deepEqual(colliders[0],shell.p);
  assert.deepEqual(b,before);
  assert.equal(b.p.length,shell.p.length);
  for(const i of [1,5,7,9,11,13,18,22,26,28,32,36])assert.deepEqual(paint(shell,i),paint(b,i));
});

test('Cukrovarská 1604: short cellar lights, green back walls and pale outer rails',()=>{
  let lights=0,decks=0;
  for(const i of [1,5,13,18,22,26,32,36]){
    const bays=paint(shell,i),low=bays.filter(c=>c.cellar);
    const rear=[],rail=[],recess=[];
    wallPoints(b,i,(u,h,v,r,g,blue)=>{
      if(h>2.16&&h<3.04&&v<-.52&&v> -1)recess.push(u);
      if(h<3.4||h>17.5||!bays.some(c=>c.row===1&&c.balcony&&Math.abs(u-(c.l+c.r)/2)<1.17))return;
      if(g>r+16&&g>blue+8&&v<-.3&&v> -1.3)rear.push(v);
      if(v>.12&&v<.56&&Math.abs(g-r)<16&&Math.abs(blue-r)<22&&r>124)rail.push(v);
    });
    assert.ok(rear.length>=16&&rail.length>20&&median(rail)-median(rear)>.63,i);
    assert.equal(low.length,i===26?2:i===5||i===13?4:8);
    for(const c of low){
      assert.ok(c.b>=2.18&&c.t<3&&c.panes===1);
      assert.ok(Math.abs((c.r-c.l)-(c.t-c.b))<.04);
      lights++;
    }
    if(i===5)for(const c of low)assert.ok(recess.filter(u=>u>=c.l-.10&&u<=c.r+.10).length>=2);
    for(const c of bays.filter(c=>c.balcony)){
      const colors=[];
      const mesh={...builder,addQuad(key,...args){colors.push(args[9]);}};
      assert.ok(cukrovarskaDeck74(shell,i,c,mesh,b.yg+.14,()=>{},'trimWhite'));
      assert.ok(colors.some(c=>c?.[0]>.8&&c[1]>.8&&c[2]>.77));
      assert.ok(!colors.some(c=>c?.[1]>c[0]+.15));
      decks++;
    }
  }
  assert.equal(lights,50);
  assert.equal(decks,65);
});
