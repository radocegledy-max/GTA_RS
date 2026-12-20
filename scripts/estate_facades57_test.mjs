import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {renderEstateLoggia57,renderEstateRoof57} from '../src/engine/estateFacades57.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
import {addPassage} from '../src/engine/passage.js';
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

test('Bottova 813/9 has two residential rows and intermediate stair lights',()=>{
  const b=find(2819),front=paint(b,3);
  assert.ok(atlas.photoKeys.includes('2819_3'));
  assert.equal(blockInfo(b).floors,2);
  assert.deepEqual(front.map(q=>q.b),[2.28,5.92,2.28,5.92,4.49,8.37]);
  assert.equal(paint(b,0).length,4);
  assert.equal(paint(b,2).length,2);
  assert.equal(blockEntrance(b,null,terrain(b)).edge,3);
});

test('Škultétyho has four aligned loggia rows above shops and the road passage',()=>{
  const b=find(4529),portal=addPassage(b,builder,grid);
  assert.ok(atlas.photoKeys.includes('4529_0'));
  assert.equal(blockInfo(b).floors,5);
  for(const [i,n] of [[0,3],[4,2],[22,2],[30,1],[32,1],[33,1]]){
    const bays=paint(b,i,portal),cells=bays.filter(q=>q.inset57);
    assert.equal(cells.length,n*4,i);
    if(i===32||i===33)assert.ok(bays.every(q=>q.b>portal.limits(i)[2]));
    else assert.ok(bays.some(q=>q.row===0&&q.kind==='window'&&q.t===2.96));
    for(const axis of new Set(cells.map(q=>q.axis))){
      const stack=cells.filter(q=>q.axis===axis);
      assert.deepEqual(stack.map(q=>q.row),[1,2,3,4]);
      assert.ok(stack.every(q=>q.l===stack[0].l&&q.r===stack[0].r&&!q.balcony));
    }
    for(const c of cells){
      const parts=[],depth=[];
      const box=(pool,u,y,d,w,h,t)=>{
        assert.ok([u,y,d,w,h,t].every(Number.isFinite)&&w>0&&h>0&&t>0);
        parts.push({pool,u,y,d,w,h,t});
      };
      const {tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
      const f={addQuad(key,...p){
        for(const [a,y,d] of p.slice(0,4))depth.push(tx*(d-z)-tz*(a-x));
      }};
      assert.ok(renderEstateLoggia57(b,i,c,f,b.yg+.14,box,'rim','steel','glass'));
      assert.ok(parts.some(p=>p.pool==='glass'&&p.d< -1));
      assert.ok(Math.abs(Math.min(...depth)+1.12)<1e-6&&Math.max(...depth)<1e-6);
    }
  }
  assert.equal(portal.limits(15)[2],3.24);
});

test('Kirejevská and L. Svobodu keep basement windows clear of every porch',()=>{
  for(const key of ['853_28','853_32','930_6','930_14','930_73'])assert.ok(atlas.photoKeys.includes(key),key);
  for(const [b,edges] of [[find(853),[23,28,32,3,9,15]],[find(930),[6,14,22,73]]]){
    const entry=blockEntrance(b,null,terrain(b));
    assert.deepEqual(entry.positions.map(p=>p.edge),edges);
    for(const {edge,x} of entry.positions){
      const cells=paint(b,edge);
      assert.ok(cells.every(q=>!q.cellar||q.r<x-.71||q.l>x+.71));
    }
  }
  assert.equal(paint(find(930),73).length,8);
});

test('Rybárska 1634 has 1.79 m spacing and a short three-vent bay on edge 14',()=>{
  const b=find(916);
  for(const [i,count] of [[6,4],[10,6],[14,3],[16,4],[20,6],[24,8],[28,4]]){
    const vents=paint(b,i).filter(q=>q.cellar);
    assert.equal(vents.length,count,i);
    for(const [j,q] of vents.entries()){
      assert.ok(Math.abs(q.r-q.l-.462)<1e-6);
      if(j>0)assert.ok(Math.abs(q.l-vents[j-1].l-1.79)<1e-6);
    }
  }
});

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
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz);
}

test('SRF1 points back the measured wall recess and the separate mast',()=>{
  const b=find(4529),[x,z]=b.p[0],{tx,tz}=blockInfo(b).edges[0];
  const holes=paint(b,0).filter(c=>c.inset57);
  let count=0;
  scan('-6_-3',(a,h,d)=>{
    const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz,y=h-b.yg-.14;
    if(v<-.85&&v> -1.6&&holes.some(c=>u>c.l&&u<c.r&&y>c.b&&y<c.t))count++;
  });
  assert.ok(count>=12,'recess '+count);
  const roof=find(4707),base=roof.yg+.14,top=base+roof.h;
  let aerial=false,body=-Infinity,mast=-Infinity;
  const points=[];
  renderEstateRoof57(roof,{antennaPass(v){aerial=v;},addQuad(key,...p){
    for(const [x,y,z] of p.slice(0,4)){
      if(aerial){points.push([x,z]);mast=Math.max(mast,y);}
      else body=Math.max(body,y);
    }
  }},base);
  assert.ok(!aerial&&Math.abs(body-top-1.1)<1e-6&&Math.abs(mast-top-3.14)<1e-6);
  const [cx,cz]=[0,1].map(j=>points.reduce((s,p)=>s+p[j],0)/points.length);
  let n=0;
  scan('-4_-6',(x,y,z)=>{
    if(Math.hypot(x-cx,z-cz)<.53&&y-base>=14.5&&y-base<16.2)n++;
  });
  assert.ok(n>=22,'mast '+n);
});

test('Full building renderer retains the door count, ceiling and finite geometry after repeated setup',()=>{
  const selected=[2819,4529,853,930,916,4707].map(find),before=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,before);
  for(const b of selected){
    let ceiling;
    const group=buildLoD3Buildings([b],dem,mats,{
      ...builder,addQuad(key,...p){assert.ok(p.slice(0,4).flat().every(Number.isFinite));}
    },{...grid,addCeiling(p,y){ceiling=y;}},atlas);
    if(b.i===4529)assert.ok(Math.abs(ceiling-b.yg-.14-3.24)<1e-6);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    const entry=blockEntrance(b,null,terrain(b));
    assert.equal(doors?.count,entry?.positions?.length??1,b.i);
    for(const child of group.children)if(child.instanceMatrix)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
  }
});
