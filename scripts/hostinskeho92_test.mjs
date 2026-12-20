import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const terrain=b=>(x,z)=>dem.surfaceAt(x,z)-b.yg-.14;
const builder={addQuad(){},addPanel(){},addTri(){}};
function paint(b,i){
  const info=blockInfo(b),base=b.yg+.14;
  const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
  const cells=apartmentLayout(b,i,u=>terrain(b)(x+tx*u,z+tz*u))
    .filter(c=>c.kind!=='entrance');
  const result=paintEstateFacades50(builder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,cells,[1,1,1]);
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
        if(u>=-2&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

const b=find(2321);
const centre=c=>(c.l+c.r)/2;
test('The seven front stair axes line up with the half-landings on 2321_4',()=>{
  const rear=paint(b,4),info=blockInfo(b);
  assert.equal(info.floors,4);
  assert.equal(rear.filter(c=>c.cellar).length,8);
  assert.equal(rear.length,148);
  assert.ok(!info.edges[4].ref.surveyKey);
  const [a,z]=b.p[4],rearEdge=info.edges[4];
  const centres=blockEntrance(b,null,terrain(b)).positions.map(({edge,x})=>{
    const [p,q]=b.p[edge],{tx,tz}=info.edges[edge];
    return (p-a+x*tx)*rearEdge.tx+(q-z+x*tz)*rearEdge.tz;
  });
  assert.equal(centres.length,7);
  for(let n=0;n<4;n++){
    const row=rear.filter(c=>c.row===n);
    assert.equal(row.length,35);
    for(const c of row){
      const onLanding=c.axis%5===2;
      assert.equal(c.r-c.l<1.6,onLanding);
      assert.equal(centres.some(x=>Math.abs(x-centre(c))<.25),onLanding);
      assert.equal(c.b<row[0].b-1,onLanding);
      assert.ok(!c.balcony);
    }
  }
});

test('SRF1 shows recessed lights at both ends, including the staggered landings',()=>{
  const points=[];
  wallPoints(b,4,(x,h,d)=>{if(h>1.8&&h<14.5)points.push({x,h,d});});
  const med=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
  let checked=0;
  for(const c of paint(b,4)){
    // Use the top row only where runs 20/24 overlap in the lower rows.
    // Register the end samples locally, without asserting a common datum.
    const east=c.axis<12;
    if(east?c.row!==3:c.axis<30||c.row<0)continue;
    const x=centre(c)-(east ? .95 : .68),h=(c.b+c.t)/2-(east?0:.43);
    const near=points.filter(p=>Math.abs(h-p.h)<.52&&Math.abs(p.d+(east ? .47 : .10))<.55);
    const recess=near.filter(p=>Math.abs(x-p.x)<(c.axis%5===2 ? .62 : .81)).map(p=>p.d);
    const pier=near.filter(p=>Math.abs(Math.abs(x-p.x)-1.56)<.24).map(p=>p.d);
    assert.ok(recess.length>=6&&pier.length>=8&&med(pier)-med(recess)>.12,[c.axis,c.row]);
    checked++;
  }
  assert.equal(checked,32);
});

test('All fourteen loggia stacks face the registered atlas, with deep returns adjacent to flat windows',()=>{
  let count=0;
  for(const i of [2,6,11,16,20,24,28,33]){
    assert.ok(atlas.facades['2321_'+i]);
    const d=[];
    wallPoints(b,i,(x,h,v)=>{if(h>3.1&&h<13.9&&v< -1.5&&v> -2.6)d.push(x);});
    const cells=paint(b,i);
    for(const c of cells.filter(c=>c.row===1)){
      const returns=d.filter(x=>Math.abs(x-centre(c))<.95).length;
      assert.ok(c.balcony?returns>90:returns<30,[i,c.axis]);
      if(!c.balcony)continue;
      count++;
      const stack=cells.filter(q=>q.axis===c.axis);
      assert.equal(stack.length,4);
      for(const q of stack){
        assert.ok(q.skol60&&q.panes>=3&&Math.abs(centre(q)-centre(c))<.01);
        assert.ok(q.balcony?q.recess>1.1&&q.reach<.2:q.row===0);
      }
    }
  }
  assert.equal(count,14);
});
