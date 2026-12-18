import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout} from '../src/engine/blockLayout.js';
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
        if(u>=-5&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

import {mladezeWall89,mladezeRoof89,mladezeTiles89} from '../src/engine/mladeze89.js';
const b=find(2605),base=b.yg+.14;
function record(i){
  const [x,z]=b.p[i],{tx,tz}=blockInfo(b).edges[i],faces=[];
  function save(key,points,color){
    const p=points.map(([X,h,Z])=>[(X-x)*tx+(Z-z)*tz,h-base,(Z-z)*tx-(X-x)*tz]);
    assert.ok([...p.flat(),...color].every(Number.isFinite));
    const [a,c,d]=p;
    const u=c.map((v,k)=>v-a[k]),v=d.map((w,k)=>w-a[k]);
    const area=Math.hypot(...u.map((e,j)=>e*v[(j+1)%3]-v[j]*u[(j+1)%3]));
    assert.ok(area>1e-8,'degenerate '+key+' '+i);
    faces.push({key,p,color});
  }
  assert.ok(mladezeWall89(b,i,{
    addTri(key,...args){save(key,args.slice(0,3),args[7]);},
    addQuad(key,...args){save(key,args.slice(0,4),args[9]);}
  },base));
  return faces;
}
const close=(v,w,eps=1e-6)=>Math.abs(v-w)<eps;
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
test('Mládeže 918/3 SW gable has one attic light and three dishes at measured centres',()=>{
  const front=record(11),attic=front.filter(q=>q.key==='sashPane');
  assert.equal(attic.length,1);
  assert.ok(close((attic[0].p[0][0]+attic[0].p[2][0])/2,4.66));
  assert.ok(close(attic[0].p[0][1],7.69));
  const points=[];
  wallPoints(b,11,(x,h,v,r,g,blue)=>{
    if(v>.17&&v<.74)points.push([x,h,r,g,blue]);
  },6.2);
  for(const [x,h,w,l] of [[1.64,4.56,.60,.50],[3.86,6.31,.60,.65],[5.08,6.32,.55,.64]]){
    const samples=points.filter(([u,y])=>Math.abs(u-x)<w&&Math.abs(y-h)<l);
    const dish=front.filter(q=>q.p.length===3&&
      (x<2?q.color[0]>.4&&q.color[1]<.14:q.color[2]>.81)&&
      Math.abs(q.p[0][0]-x)<.55&&Math.abs(q.p[0][1]-h)<.6);
    assert.equal(dish.length,60);
    assert.ok(samples.length>=12);
    const [u,y]=dish[0].p[0];
    assert.ok(close(u,median(samples.map(a=>a[0])),.13)&&close(y,median(samples.map(a=>a[1])),.13));
    assert.ok(samples.some(([,,r,g,blue])=>x<2?r-g>52:Math.min(r,g,blue)>210));
  }
});
test('Opposite gable has a semicircular attic light and two small utility lights under the conduit',()=>{
  const panes=record(9).filter(q=>q.key==='sashPane');
  assert.equal(panes.filter(q=>q.p.length===3).length,18);
  const squares=panes.filter(q=>q.p.length===4);
  assert.equal(squares.length,2);
  const dark=[];
  wallPoints(b,9,(x,h,v,r,g,blue)=>{
    if(Math.abs(v-(.645-.0042*x))<.74&&(r+g+blue)/3<85)dark.push([x,h]);
  });
  for(const [x,h,w,l,n] of [[-.06,7.89,.74,.36,10],[-.56,5.79,.4,.4,2],[-1.51,5.79,.4,.4,2]]){
    assert.ok(dark.filter(([u,y])=>Math.abs(u-x)<w&&Math.abs(y-h)<l).length>=n);
    assert.ok(panes.some(({p})=>close((p[0][0]+p[2][0])/2,x,w)&&close((p[0][1]+p[2][1])/2,h,l)));
  }
});
test('Main ridge, two low roofs and aerial are distinct, street openings and collision unchanged',()=>{
  const before=structuredClone(b),pitch=[],iron=[];
  for(const i of [0,1,2,3,5,6,7,8])record(i);
  for(const i of [4,10])assert.equal(mladezeWall89(b,i,builder,base),false);
  assert.equal(mladezeWall89(find(2602),11,builder,base),false);
  assert.ok(mladezeRoof89(b,builder,base,(...t)=>pitch.push(t),{pushBox(...args){iron.push(args);}}));
  assert.equal(pitch.length,16);
  const heights=pitch.flat().map(p=>p[1]-base);
  assert.equal(Math.max(...heights),b.surveyRidge);
  for(const h of [6.11,6.23,7.21,10.05])assert.ok(heights.some(y=>close(y,h)));
  assert.equal(iron.length,6);
  assert.ok(close(iron[0][1]+iron[0][4]/2-base,10.954));
  assert.equal(paint(b,10).length,8);
  const polygons=[],tiles=[];
  const materials=JSON.parse(readFileSync(new URL('../src/data/roof-albedo.json',import.meta.url)));
  const rgb=[5.032,4.646,3.901];
  const tint=mladezeTiles89(b,rgb);
  assert.ok(tint.every((v,k)=>close(v*materials.roofTerra[k],rgb[k]*materials.roofBitumen[k])));
  const g=buildLoD3Buildings([b],dem,mats,{...builder,addTri(key){if(key==='roofTerra')tiles.push(key);}},{addPolygon(p){polygons.push(p);}},atlas);
  assert.equal(g.children.find(o=>o.material?.name==='shopDoorArch').count,1);
  assert.equal(tiles.length,16);
  assert.deepEqual(polygons,[before.p]);
  assert.deepEqual(b,before);
});
