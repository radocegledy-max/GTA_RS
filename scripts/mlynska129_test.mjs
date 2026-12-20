import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder} from '../src/engine/city.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===3128),base=b.yg+.14,info=blockInfo(b);
const {tx,tz}=info.edges[1],[x,z]=b.p[1];
const along=(X,Z)=>(X-x)*tx+(Z-z)*tz;
const inward=(X,Z)=>(X-x)*tz-(Z-z)*tx;
const ground=u=>dem.surfaceAt(x+tx*u,z+tz*u)-base;
const entry=blockEntrance(b,null,ground);
function painted(i){
  const e=info.edges[i],start=b.p[i];
  const cells=apartmentLayout(b,i,ground).filter(c=>c.kind!=='entrance');
  const opening=i===entry.edge?entry.recess129:null;
  return paintEstateFacades50({addQuad(){},addTri(){}},b,info,i,start,[e.tx,e.tz],
    [-e.tz,0,e.tx],base,.36,cells,[1,1,1],opening);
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
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz);
}

test('Mlynská 2172: the second street and roof returns shift together',()=>{
  const front=painted(1),side=painted(2);
  assert.equal(info.floors,4);
  assert.equal(b.series.rooms.length,2);
  assert.equal(front.length,43);
  assert.equal(side.length,8);
  assert.ok([...front,...side].every(c=>c.panes===2&&c.t<b.h));
  const low=[],high=[],rim=[],rim2=[],depth=[],lintel=[];
  const e=info.edges[2],[a,c]=b.p[2],hits=side.map(()=>0);
  for(const tile of ['0_4','0_5'])scan(tile,(X,Y,Z)=>{
    const u=along(X,Z),v=inward(X,Z),h=Y-base;
    if(u>56&&u<63&&v>7&&v<15.5){
      if(h>-.5&&h<.4)low.push(Y-dem.heightAt(X,Z));
      if(h>3.9&&h<5.04)high.push(Y-dem.heightAt(X,Z));
    }
    if(u>31&&u<44&&Math.abs(v)<.6&&h>12.72&&h<13.3)rim.push(h);
    if(u>44&&u<44.85&&v>.12&&v<14.77&&h>17.26&&h<17.92)rim2.push(h);
    if(u>25.18&&u<27.37&&v>.72&&v<1.09){
      if(h>.12&&h<2.77)depth.push(v);
      if(h>3.01&&h<3.54)lintel.push(v);
    }
    if(u<43||u>45)return;
    const A=(X-a)*e.tx+(Z-c)*e.tz,d=(Z-c)*e.tx-(X-a)*e.tz;
    if(d>-.72&&d<.035)side.forEach((q,j)=>{
      if(Math.abs(A-(q.l+q.r)/2)<.91&&Math.abs(h-(q.b+q.t)/2-4.50)<.63)hits[j]++;
    });
  });
  const median=v=>v.sort((a,b)=>a-b)[v.length>>1];
  assert.ok([low,high,rim,rim2,depth].every(q=>q.length>90));
  assert.ok(Math.abs(median(low))<.5);
  assert.ok(Math.abs(median(rim)-b.h-.42)<.22);
  assert.ok(Math.abs(median(high)-median(low)-median(rim2)+median(rim))<.35);
  assert.ok(hits.every(n=>n>=7));
  assert.ok(Math.abs(median(depth)-.9)<.09&&lintel.length<5);
});

test('Mlynská 2172: recess clears the masonry and retains the car collider',()=>{
  const solids=[],plates=[],builder=new BucketBuilder();
  const grid={addPolygon(p){solids.push(p)},addOrientedBox(){}};
  const mats=new Proxy({},{get:(_,name)=>({name})});
  const quad=builder.addQuad.bind(builder);
  builder.addQuad=(key,...args)=>{
    const p=args.slice(0,4).map(([X,Y,Z])=>[along(X,Z),inward(X,Z),Y-base]);
    if(p.every(q=>Math.abs(q[1])<.01)&&p.some(q=>q[0]<entry.x)&&p.some(q=>q[0]>entry.x))
      plates.push([Math.min(...p.map(q=>q[2])),Math.max(...p.map(q=>q[2]))]);
    quad(key,...args);
  };
  const scene=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  const door=scene.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(door?.count,1);
  const m=door.instanceMatrix.array;
  assert.ok(Math.abs(along(m[12],m[14])-26.26)<.01);
  assert.ok(Math.abs(inward(m[12],m[14])-.785)<.01);
  assert.ok(plates.length>0&&plates.every(([l,h])=>h<=ground(entry.x)+.02||l>=2.94));
  assert.deepEqual(solids,[b.p]);
});
