import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {renderCeska58} from '../src/engine/estateFacades58.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
import {streetHouseOpenings} from '../src/engine/streetHouses.js';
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
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz);
}

test('Tržná 978/1 keeps real stair lights and three balcony tiers on the rear',()=>{
  const b=find(2623);
  const bays=i=>{
    const [x,z]=b.p[i],{len,tx,tz}=blockInfo(b).edges[i];
    return streetHouseOpenings(b,i,len,u=>terrain(b)(x+tx*u,z+tz*u));
  };
  const front=bays(4),back=bays(6);
  assert.equal(front.length,18);
  assert.equal(front.filter(c=>c.kind==='door').length,1);
  assert.deepEqual(front.filter(c=>Math.abs(c.l+c.r-18.4)<.02&&c.kind==='window').map(c=>c.b),[4.25,7.32]);
  assert.equal(back.length,15);
  for(const x of [2.36,16.18]){
    const stack=back.filter(c=>Math.abs(c.l+c.r-2*x)<.02);
    assert.ok(stack.every(c=>c.r-c.l>2.25));
    assert.deepEqual(stack.map(c=>c.b),[2.03,5.1,8.18]);
  }
});

test('Školská, Hurbanova and Bakulínyho keep the survey rows and the documented entrance positions',()=>{
  const b=find(2985),entry=blockEntrance(b,null,terrain(b));
  assert.equal(entry.edge,4);assert.equal(entry.x,8.63);assert.equal(entry.stairs[0].count,2);
  assert.equal(paint(b,0).length+paint(b,3).length,0);
  assert.deepEqual(paint(b,4).filter(c=>c.axis===2).map(c=>c.b),[4.35,7.26]);
  for(const i of [2,4])assert.equal(paint(b,i).filter(c=>c.b<1.53).length,4);
  const h=find(2522);
  assert.equal(blockEntrance(h,null,terrain(h)).edge,4);
  for(const i of [2,6]){
    assert.ok(atlas.photoKeys.includes('2522_'+i));
    const cells=paint(h,i);
    assert.equal(cells.filter(c=>c.r-c.l>2).length,4);
    assert.equal(cells.filter(c=>c.row<0).length,4);
  }
  assert.equal(paint(h,0).length,10);
  const a=find(3019),street=paint(a,7);
  for(const [row,n] of [[-1,3],[0,3],[1,4]])assert.equal(street.filter(c=>c.row===row).length,n);
  assert.ok(![5,6,7].includes(blockEntrance(a,null,terrain(a)).edge));
});

test('Česká 3457 has mirrored angular windows, true deep loggias and three portals',()=>{
  const b=find(944);
  assert.deepEqual(blockEntrance(b,null,terrain(b)).positions.map(p=>p.x),[5.68,16.04,35.63]);
  for(const i of [0,10,11]){
    const cells=paint(b,i),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    assert.equal(cells.filter(c=>c.ceska58==='oriel').length,i===11?0:5);
    assert.equal(cells.filter(c=>c.ceska58==='inset').length,i===11?30:5);
    for(const c of cells.filter(q=>q.ceska58)){
      assert.ok(!c.balcony);
      const depth=[];
      const f={...builder,addQuad(key,...p){
        for(const [a,y,d] of p.slice(0,4))depth.push(tx*(d-z)-tz*(a-x));
      }};
      const box=(pool,u,y,d,w,h,t)=>assert.ok([u,y,d,w,h,t].every(Number.isFinite)&&w>0&&h>0&&t>0);
      assert.ok(renderCeska58(b,i,c,f,b.yg+.14,box,'rim','steel','glass'));
      if(c.ceska58==='oriel')assert.ok(Math.abs(Math.max(...depth)-.72)<1e-6);
      else assert.ok(Math.abs(Math.min(...depth)+1.08)<1e-6);
    }
  }
  const [x,z]=b.p[0],{tx,tz}=blockInfo(b).edges[0];
  let out=0,inside=0;
  scan('-16_3',(a,h,d)=>{
    const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz,y=h-b.yg-.14;
    if(y<3.1||y>16)return;
    if(u>6.35&&u<7.8&&v>.6&&v<.96)out++;
    if(u>9.6&&u<11.9&&v<-.4&&v> -1.6)inside++;
  });
  assert.ok(out>=20&&inside>=20,'SRF1 '+out+' / '+inside);
});

test('Service level, entrance axes and industrial gable stay distinct',()=>{
  for(const i of [3324,3326,3330])assert.equal(blockInfo(find(i)).floors,10,i);
  for(const [id,edges] of [[855,[2,14,48,52,56,60,64,68,72]],[931,[5,15,23,23,23,24]],[936,[8,20,32,44,54,63,67,71,75,79,83]]]){
    const b=find(id);
    assert.deepEqual(blockEntrance(b,null,terrain(b)).positions.map(p=>p.edge),edges);
  }
  const b=find(2800);
  assert.equal(b.use,'industrial');
  assert.equal(b.c,'industrial');
  assert.equal(b.rf.m,'gable');
  assert.equal(b.surveyRidge,6.57);
  const quads=[],base=b.yg+.14;
  buildLoD3Buildings([b],dem,mats,{
    ...builder,addQuad(k,...p){if(k==='sashPane')quads.push(p.slice(0,4));}
  },grid,atlas);
  assert.equal(quads.length,9); // four side windows, three gable windows, door and grille
  const centres=quads.map(p=>p.reduce((sum,v)=>sum+v[1]/4,0)-base);
  for(const [h,n] of [[2.22,4],[2.61,3],[1.715,1],[2.99,1]]){
    assert.equal(centres.filter(y=>Math.abs(y-h)<.001).length,n);
  }
});

test('Full renderer preserves door counts and finite geometry after repeated setup',()=>{
  const selected=[2522,3019,2985,3330,855,931,936,944].map(find),before=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,before);
  for(const b of selected){
    let polygons=0;
    const group=buildLoD3Buildings([b],dem,mats,{
      ...builder,addQuad(key,...p){assert.ok(p.slice(0,4).flat().every(Number.isFinite));}
    },{...grid,addPolygon(){polygons++;}},atlas);
    if(b.i===2985)assert.equal(polygons,2);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    const entry=blockEntrance(b,null,terrain(b));
    assert.equal(doors?.count,entry?.positions?.length??1,b.i);
    for(const child of group.children)if(child.instanceMatrix)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
  }
});
