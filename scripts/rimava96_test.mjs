import {test} from 'node:test';
import {MeshStandardMaterial} from "three";
import {buildLoD3Buildings} from "../src/engine/buildings3d.js";
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout} from '../src/engine/blockLayout.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
import {rimavaRoof96,prepareRimava96} from "../src/engine/estateRimava96.js";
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

test('The photo at Rimava and the paired Dobšinského lights retain their service level',()=>{
  for(const [id,edge,floors,width,low] of [[2022,1,3,6,6],[2022,2,3,3,3],[2355,4,2,5,4]]){
    const b=find(id),info=blockInfo(b);
    const cells=paint(b,edge),key=id+'_'+edge;
    assert.equal(info.edges[edge].ref.surveyKey,key);
    assert.ok(atlas.facades[key]);
    assert.equal(info.floors,floors);
    assert.equal(cells.filter(c=>c.cellar).length,low);
    assert.ok(cells.every(c=>c.skol60&&!c.balcony&&c.kind==='window'));
    const axes=j=>cells.filter(c=>c.row===j).map(c=>[c.l,c.r]);
    assert.equal(axes(0).length,width);
    for(let j=1;j<floors;j++)assert.deepEqual(axes(0),axes(j));
    const series=structuredClone(b.series);
    prepareRimava96([b]);
    assert.deepEqual(b.series,series);
  }
  assert.equal(paint(find(2022),0).length,6);
  assert.equal(paint(find(2022),3).length,6);
  assert.equal(blockInfo(find(2022)).edges[3].ref.surveyKey,undefined);
});

test('The street roof breaks and the six upper lights are supported by SRF1',()=>{
  for(const [id,edge,axes,y] of [[2022,1,[5.35,9.12,12,14.86,18.75,21.64],14.34],
                                [2355,4,[7.53,14.06,15.87,17.59],11.54]]){
    const b=find(id),samples=[];
    wallPoints(b,edge,(x,h,d,r,g,blue)=>{
      if(Math.abs(d)<1&&Math.abs(h-y)<.54)samples.push({x,d,r,g,blue});
    });
    for(const x of axes){
      const on=samples.filter(p=>Math.abs(p.x-x)<(id===2022?.83:.39));
      assert.ok(on.length>9,id+' at '+x);
      const n=on.filter(p=>id===2022?p.d<.24:p.blue>85).length;
      assert.ok(n>on.length*.5,id+' '+x+': '+n+'/'+on.length);
    }
    assert.ok(samples.filter(p=>p.r>p.g*1.35&&p.blue<80).length>65);
  }
});

test('The gables enclose the rear wing and meet the street roof without gaps',()=>{
  const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{
    const [u,v]=p[(i+1)%p.length];return s+x*v-u*z;
  },0)/2);
  for(const id of [2022,2355]){
    const b=find(id),base=b.yg+.14;
    const points=[];
    let sum=0,lights=0;
    const recorder={
      addTri(k,a,c,d){
        points.push(a,c,d);
        // 2355: pale sheeting, orthophoto 2024 median rgb 194,227,236 (v54).
        if(k!=='roofBrownTile'&&k!=='roofSlate'&&k!=='rs_roofFlatWhite')return;
        const tri=area([a,c,d].map(([x,,z])=>[x,z]));
        assert.ok(tri>.1);
        sum+=tri;
      },
      addQuad(k,a,c,d,e){
        points.push(a,c,d,e);
        if(k==='winGlassModern')lights++;
      }
    };
    rimavaRoof96(b,recorder,base+b.h);
    assert.ok(Math.abs(area(b.p)-sum)<1e-4);
    assert.ok(points.every(p=>p.every(Number.isFinite)));
    assert.ok(Math.abs(Math.max(...points.map(p=>p[1]))-base-b.surveyRidge)<1e-5);
    assert.equal(lights,id===2022?13:11);
  }
});

test('The live builder retains the parcel ring and glass at attic level',()=>{
  const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
  for(const id of [2022,2355]){
    const b=find(id),rings=[],lights=[];
    const roofBase=b.yg+.14+b.h;
    let roof=0;
    buildLoD3Buildings([b],dem,mats,{
      addPanel(){},
      addQuad(k,a,c,d,e){
        if(k==='winGlassModern'&&[a,c,d,e].every(p=>p[1]>roofBase))lights.push([a,c,d,e]);
      },
      addTri(k){if(k===(id===2022?'roofSlate':'rs_roofFlatWhite'))roof++;}
    },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);
    assert.deepEqual(rings,[b.p]);
    assert.equal(roof,10);
    assert.equal(lights.length,id===2022?13:11);
  }
});
