import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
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

import {prepareServiceWing81,renderServiceWing81} from '../src/engine/serviceWing81.js';

const b=find(2015),neighbour=find(2087),base=b.yg+.14;
const near=(x,v)=>assert.ok(Math.abs(x-v)<1e-6,x+' != '+v);
const frame=(i,[a,y,c])=>{
  const [x,z]=b.p[i],[p,q]=b.p[i+1],len=Math.hypot(p-x,q-z);
  const dx=(p-x)/len,dz=(q-z)/len;
  return {u:(a-x)*dx+(c-z)*dz,v:(c-z)*dx-(a-x)*dz,h:y-base};
};
const samples=[[],[],[]];
scan('-1_3',(x,y,z,r,g,blue)=>{
  if(x < -46||x > -26||z<278||z>293)return;
  for(const i of [1,2]){
    const p=frame(i,[x,y,z]);
    if(p.u>0&&p.u<(i===1?12.46:8.94)&&Math.abs(p.v)<.59)
      samples[i].push({...p,r,g,blue});
  }
});

test('2015 and 2087 keep their identities but now share the roof line',()=>{
  const original=read('rs-buildings-3d').find(q=>q.i===2015);
  assert.deepEqual(b.p,original.p);
  assert.equal(b.yg,original.yg);
  assert.equal(b.referenceHeight,original.h);
  assert.deepEqual([b.p[0],b.p[3]],[neighbour.p[6],neighbour.p[7]]);
  assert.equal(b.c,'modern_office');
  near(b.h+b.yg,neighbour.h+neighbour.yg);
  assert.equal(b.estimate.h,b.h);
  assert.ok(!b.series);
  assert.ok(atlas.photoKeys.includes(b.serviceWing81.street));
  assert.ok(atlas.facades[b.serviceWing81.end]);
  assert.deepEqual(b.serviceWing81.inferred,[0]);
  const copy=structuredClone([b,neighbour]);
  prepareServiceWing81(copy);
  assert.deepEqual(copy,[b,neighbour]);
  useMeasuredHeights(copy,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  assert.deepEqual(copy[0],b);
});

const holes=[[],[],[]],expected=new Set();
for(const i of [0,1,2]){
  const builder={addQuad(){},addPanel(k,p){
    expected.add(JSON.stringify(p));
    for(let n=4;n<p.length;n+=4){
      const a=frame(i,p[n]),q=frame(i,p[n+2]);
      assert.ok(a.h>0&&q.h<b.h&&q.u>a.u&&a.h<q.h);
      holes[i].push({x:(a.u+q.u)/2,w:q.u-a.u,s:a.h,t:q.h});
    }
  }};
  assert.ok(renderServiceWing81(b,i,builder,base,dem));
}
test('Street photo and deep returns locate the basement and the fourth band above the frame',()=>{
  assert.equal(holes[2].length,22);
  assert.equal(holes[2].filter(q=>q.t<2).length,6);
  assert.equal(holes[2].filter(q=>q.t>14).length,4);
  for(const {x,w,s,t} of holes[2]){
    const n=samples[2].filter(p=>Math.abs(p.u-x)<w*.46&&p.h>=s&&p.h<t&&p.v<-.05).length;
    assert.ok(n>=(t<2?13:46),x+' at '+s+' has '+n+' inset returns');
  }
  for(const x of [1.34,3.49,5.63,7.69]){
    const face=samples[2].filter(p=>Math.abs(p.u-x)<.86&&p.v>0&&p.v<.29&&p.h>15&&p.h<17.5);
    assert.ok(face.length>35);
    const top=Math.max(...face.map(p=>p.h));
    assert.ok(Math.abs(top-b.h-.42)<.21,'top '+top);
  }
});

test('Pair of stair lights at each of the four bright panels. Reject the second, shifted green strip',()=>{
  assert.equal(holes[1].length,8);
  for(const {x,w,s,t} of holes[1]){
    assert.ok(Math.abs(x-5.65)>1.65);
    const side=samples[1].filter(p=>Math.abs(p.u-x)<w*.5&&p.h>=s&&p.h<t&&p.v<.07);
    assert.ok(side.filter(p=>p.r<132).length>15,JSON.stringify([x,s,side.length]));
    const middle=samples[1].filter(p=>p.u>=4.5&&p.u<6.7&&p.h>=s+.88&&p.h<t+.18&&p.v<.21);
    assert.ok(middle.filter(p=>p.r>150).length>=19);
  }
  const green=samples[1].filter(p=>p.g-p.r>36);
  assert.ok(green.filter(p=>p.h>11.2&&p.h<12.5&&p.v<.21).length>105);
  assert.ok(green.filter(p=>p.h>16.2&&p.h<17.5&&p.v>.27).length>90);
  assert.ok(b.h+.42<16.2);
});

test('Whole building renders the three perforated walls, no unconfirmed entrance, one unchanged collision polygon',()=>{
  const polygons=[];
  let glass=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){expected.delete(JSON.stringify(p));},
    addQuad(k,...p){
      assert.ok(p.slice(0,4).flat().every(Number.isFinite));
      if(k==='winGlassModern')glass++;
      assert.ok(k!=='shopGlass');
    },addTri(){},
  },{addPolygon(p){polygons.push(p);}},atlas);
  assert.equal(expected.size,0);
  assert.equal(glass,46);
  assert.deepEqual(polygons,[b.p]);
  assert.equal(renderServiceWing81(b,3),false);
  assert.equal(renderServiceWing81(neighbour,7),false);
});
