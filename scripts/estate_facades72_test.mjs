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

import {svoboduShell72,svoboduAtlas72} from '../src/engine/estateFacades72.js';
import {schoolBay60} from '../src/engine/estateFacades60.js';
import {renderWest64} from '../src/engine/estateFacades64.js';
const b=find(930),before=structuredClone(b.p),shell=svoboduShell72(b),info=blockInfo(shell);
const mid=c=>(c.l+c.r)/2;
const landings=[0,4,8,12,16,20,24,69];
const south=[28,30,32,34,37,39,42,44,47,49,51,53,56,58,61,63,65];
test('L. Svobodu 1751: 14 stacks of red balustrades in 36 south axes in the original SRF1 returns',()=>{
  // Original survey rectangles use the cadastral ring. The adjusted
  // room and facade positions are independently checked in the game frame.
  const shell=svoboduAtlas72(b),info=blockInfo(shell);
  let total=0,decks=0;
  for(const i of south){
    const cells=paint(shell,i);
    const columns=cells.filter(c=>c.row===0).map(c=>({x:mid(c),deck:c.balcony,red:0,count:0}));
    wallPoints(shell,i,(x,h,v,r,g,blue)=>{
      if(v< -4.7||v>1.3||h<8||h>24.5)return;
      for(const q of columns)if(Math.abs(x-q.x)<1.17){
        q.count++;
        if(r-g>41&&g-blue<8)q.red++;
      }
    });
    for(const {x,deck,red,count} of columns){
      assert.ok(count>=650);
      assert.ok(deck?red>330&&red/count>.35:red<35&&red/count<.04,i+' x '+x);
      total++;
      if(deck)decks++;
    }
    const under=cells.filter(c=>c.niche64);
    assert.equal(under.length,columns.filter(c=>c.deck).length,i);
    for(const c of cells.filter(c=>c.balcony)){
      assert.ok(under.some(q=>Math.abs(mid(q)-mid(c))<.01));
      let pane=0;
      const box=(key,u,y,d,w,h,t)=>{
        if(key==='glass')pane=d;
        assert.ok(u-w/2>=0&&u+w/2<=info.edges[i].len&&w>0&&h>0&&t>0,i+' '+u);
      };
      assert.ok(renderWest64(shell,i,c,builder,b.yg+.14,box,'frame','glass','iron'));
      assert.ok(pane<-1.1&&c.reach<.30);
      if([30,34,39,44,49,53,58,63].includes(i))assert.ok(pane<-1.4&&c.reach<.15);
    }
  }
  assert.equal(total,36);
  assert.equal(decks,14);
});

test('Eight three-light stair strips are individually supported by the scan. Adjacent walls stay opaque',()=>{
  const shell=svoboduAtlas72(b);
  for(const i of landings){
    const cells=paint(shell,i);
    assert.equal(cells.length,8,i);
    const axis=mid(cells[0]);
    let centre=0,sides=0;
    wallPoints(shell,i,(x,h,v,r,g,blue)=>{
      if(v< -1.35||v>1.3||h<8||h>24.5||blue<=r-6)return;
      if(Math.abs(x-axis)<.65)centre++;
      else if(Math.abs(x-axis)<1.55&&Math.abs(x-axis)>.85)sides++;
    });
    assert.ok(centre>=200&&sides<=15,i);
    for(const c of cells){
      assert.ok(mid(c)===axis&&c.r-c.l<1.32&&!c.balcony&&!c.cellar);
      const bars=[];
      const box=(key,u,y,d,w,h,t)=>{if(key==='frame'&&h===.05)bars.push(y-c.b);};
      assert.ok(schoolBay60(shell,i,c,builder,b.yg+.14,box,'frame','glass','iron'));
      bars.sort((a,b)=>a-b);
      assert.ok(bars.length===2&&Math.abs(bars[0]-.70)<.001&&Math.abs(bars[1]-1.4)<.001);
    }
    for(const j of [(i+76)%77,i+1])assert.equal(paint(shell,j).length,0,j);
  }
});

test('Five rectified elevations: four canopies with clear entrances, wide axes and a lowered service band',()=>{
  for(const i of [6,14,18,73,75])assert.ok(atlas.photoKeys.includes('930_'+i));
  const {positions}=blockEntrance(shell,6,terrain(shell));
  assert.deepEqual(positions.map(q=>[q.edge,+q.x.toFixed(3)]),[[6,4.882],[14,4.882],[22,4.882],[73,1.82]]);
  for(const i of [2,6,10,14,18,22,26,67,71,73,75]){
    const cells=paint(shell,i);
    const door=positions.find(q=>q.edge===i);
    for(const c of cells.filter(c=>c.row===0)){
      const stack=cells.filter(q=>Math.abs(mid(q)-mid(c))<.01);
      const porch=door&&Math.abs(door.x-mid(c))<.3;
      assert.equal(stack.length,porch?8:9,i);
      if(porch)assert.ok(c.r-c.l>=1.97);
      for(const q of stack.filter(q=>!q.cellar)){
        assert.equal(q.l,c.l);
        assert.equal(q.r,c.r);
        assert.ok(Math.abs((q.b-c.b)-2.8*q.row)<.001);
      }
      if(!porch){
        const low=stack.find(q=>q.cellar);
        assert.ok(Math.abs((low.r-low.l)-(c.r-c.l))<.05);
        assert.equal(low.t,2.15);
        assert.equal(low.b,1.24);
      }
    }
  }
});

test('The geometry and collision perimeter both keep all corners. Five split faces get a continuous opening',()=>{
  assert.equal(svoboduShell72(shell),shell);
  assert.deepEqual(b.p,before);
  assert.equal(shell.p.length,b.p.length);assert.equal(shell.svobodu154,true);
  assert.ok(shell.p.every(([x,z])=>Number.isFinite(x+z)));
  assert.equal(info.edges.length,77);
  for(const i of [34,39,44,53,58]){
    assert.equal(paint(shell,i).filter(c=>c.balcony).length,8);
    assert.ok(info.edges[i+1].len>.08);
  }
  const colliders=[],quad={};
  const mesh={...builder,addQuad(key,...p){
    for(const q of p.slice(0,4))assert.ok(q.every(Number.isFinite));
    quad[key]=(quad[key]??0)+1;
  }};
  const group=buildLoD3Buildings([b],dem,mats,mesh,{...grid,addPolygon:p=>colliders.push(p)},atlas);
  assert.deepEqual(colliders[0],shell.p);
  assert.equal(group.children.find(q=>q.material?.name==='shopDoorArch').count,4);
  const glazing=(36+28)*9-14-4+8*8;
  assert.equal(group.children.find(q=>q.material?.name==='winGlassModern').count,glazing);
  assert.ok(quad.novomeskehoCladding>1200);
  assert.deepEqual(b.p,before);
});
