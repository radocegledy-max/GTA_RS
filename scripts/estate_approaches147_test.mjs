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
