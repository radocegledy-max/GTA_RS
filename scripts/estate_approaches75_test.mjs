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

import {westShell75} from '../src/engine/estateApproaches75.js';
import {prepareEstateSurvey48} from '../src/engine/estateSurvey48.js';
const b=find(854),shell=westShell75(b),info=blockInfo(b);
const ids=[16,22,29,35,41];
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
test('Five stair strips in SRF1 have distinct glazed and masonry bands and a raised entry',()=>{
  const {positions,stairs}=blockEntrance(b,null,terrain(b));
  assert.deepEqual(positions.map(d=>d.edge),ids);
  for(const [j,{edge:i,x,setback75:back}] of positions.entries()){
    const s=stairs[j],pavement=[],landing=[],facade=[],flight=[];
    const near=Array(7).fill(0),glazing=Array(7).fill(0),plain=[];
    wallPoints(b,i,(u,h,v,r,g,blue)=>{
      const z=v+back;
      if(Math.abs(x-u)<.69&&h>0&&h<1.90){
        if(z>4.06&&z<4.88)pavement.push(h);
        if(z>.75&&z<1.59)landing.push(h);
        if(z>2.65&&z<3.12)flight.push(h);
      }
      const row=Math.round((h-5.97)/2.8);
      if(row<0||row>=7||Math.abs(h-5.97-2.8*row)>.66||Math.abs(z)>.46)return;
      if(Math.abs(x-u)<.72){
        near[row]++;
        if(blue>r+9)glazing[row]++;
        facade.push(-v);
      }
      if(u>x+1.02&&u<x+2.10)plain.push(blue-r);
    },4.51);
    assert.ok(near.every(n=>n>=14),i);
    // Foliage hides the first light on 41. Do not count it as a
    // direct observation. Its dimensions repeat the other six levels.
    assert.equal(glazing.filter(n=>n>=6).length,i===41?6:7);
    assert.ok(plain.length>100&&median(plain)<-9);
    assert.ok(facade.length>140&&Math.abs(median(facade)-back)<.04);
    assert.ok(pavement.length>=10&&Math.abs(median(pavement)-.19)<.03);
    assert.ok(flight.length>=10&&median(flight)>.60&&median(flight)<.93);
    assert.ok(landing.length>=17&&median(landing)>1.24);
    const top=landing.filter(h=>h>1.69);
    assert.ok(top.length>=2&&Math.abs(median(top)-median(pavement)-s.count*s.step)<.03);
    assert.ok(s&&s.count===9);
  }
});
test('The five 854 approaches line up with the wall, their landing lights and the preserved lift strips',()=>{
  assert.equal(shell.westStairs75,true);
  assert.equal(westShell75(shell),shell);
  const original=structuredClone(b);
  prepareEstateSurvey48([b]);
  assert.deepEqual(b,original);
  assert.equal(shell.p.length,b.p.length);
  assert.deepEqual(shell.blockRoof,b.blockRoof);
  for(const key of ['854_13','854_15','854_18','854_27','854_45']){
    assert.ok(atlas.photoKeys.includes(key)&&atlas.facades[key]);
  }
  const access=blockEntrance(shell,null,terrain(shell)),source=blockEntrance(b,null,terrain(b));
  assert.deepEqual(access.positions.map(d=>d.edge),ids);
  let count=0;
  for(const [j,{edge:i,x}] of access.positions.entries()){
    const s=access.stairs[j],d=source.positions[j],raw=source.stairs[j];
    const {tx,tz}=info.edges[i],[a,t]=b.p[i];
    const [p,q]=shell.p[i],dir=blockInfo(shell).edges[i];
    assert.ok(Math.hypot(p+dir.tx*x-a-tx*d.x-tz*d.setback75,q+dir.tz*x-t-tz*d.x+tx*d.setback75)<.00001);
    assert.ok(s&&s.count===9&&s.half>1.13&&Math.abs(s.foot-3.74)<.0001);
    assert.ok(Math.abs(raw.foot+d.setback75-s.foot)<.00001);
    assert.ok(Math.abs(s.base-raw.base)<.00001);
    const landing=paint(shell,i);
    assert.equal(landing.length,7);
    for(const [r,c] of landing.entries()){
      assert.equal(c.panes,2);
      assert.ok(c.transom&&!c.balcony&&c.b>s.base+2.64);
      assert.ok(Math.abs((c.l+c.r)/2-x)<.00001&&c.l>.64&&c.r<dir.len-.47);
      assert.ok(Math.abs(c.b-5.32-2.8*r)<.00001);
      count++;
    }
    const last=i===22?i+4:i+3;
    assert.equal(paint(shell,i-1).length,0);
    for(let k=i+1;k<=last;k++)assert.equal(paint(shell,k).length,0);
  }
  assert.equal(count,35);
  for(const i of [4,8,12,14,20,27,33,39,45]){
    assert.deepEqual(b.p[i],shell.p[i]);
    assert.deepEqual(paint(shell,i),paint(b,i));
  }
  const solids=[];
  const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){solids.push(p);}},atlas);
  assert.equal(solids.length,6);
  assert.ok(solids.some(p=>p.length===47&&p.every(([x,z],i)=>x===shell.p[i][0]&&z===shell.p[i][1])));
  assert.equal(group.children.find(o=>o.material?.name==='shopDoorArch').count,5);
  for(const obj of group.children)if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
  assert.deepEqual(b,original);
});
