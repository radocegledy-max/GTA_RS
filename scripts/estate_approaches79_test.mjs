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

import {janosikovaDeck79} from '../src/engine/estateApproaches79.js';
const b=find(2203);
const facades=[1,5,10,12,17,22,24,28,33,35,36,37,39,40,42];
const mid=c=>(c.l+c.r)/2;
test('Jánošíkova 1574: 48 triplets of service windows, five rows and four stair lights per entrance',()=>{
  for(const i of [1,10,12,17,22,36])assert.ok(atlas.photoKeys.includes('2203_'+i));
  let vents=0,repeated=0,landings=0;
  for(const i of facades){
    const cells=paint(b,i),lights=cells.filter(c=>c.cellar);
    const windows=cells.filter(c=>!c.cellar&&!c.landing79);
    const stairs=cells.filter(c=>c.landing79);
    const doors=b.series.entrances.filter(d=>d.edge===i);
    for(const c of lights){
      assert.ok(c.panes===1&&c.t===2.61&&c.b===1.55);
      assert.ok(doors.every(d=>Math.abs(mid(c)-d.x)>2.35));
    }
    assert.equal(stairs.length,doors.length*4);
    for(const {x} of doors){
      const stack=stairs.filter(c=>Math.abs(mid(c)-x)<.02);
      assert.equal(stack.length,4);
      stack.forEach((c,j)=>{
        assert.ok(c.panes===2&&Math.abs(c.t-c.b-.78)<1e-5);
        assert.ok(Math.abs(mid(c)-x)<1e-5&&Math.abs(c.b-5.61-2.83*j)<1e-5);
      });
    }
    for(let row=0;row<5;row++)
      assert.equal(windows.filter(c=>c.row===row).length,lights.length/3);
    vents+=lights.length;
    repeated+=lights.filter(c=>c.inferred).length;
    landings+=stairs.length;
  }
  assert.equal(vents,144);
  assert.equal(repeated,12);
  assert.equal(landings,24);
  for(const i of [3,7,8,14,15,19,20,26,30,31])assert.equal(paint(b,i).length,0);
});
test('SRF1 distinguishes 12 projecting stacks and four bands above the entrances on 2203_40 and _42',()=>{
  let stacks=0,supported=0;
  for(const i of facades){
    const cells=paint(b,i),lights=cells.filter(c=>c.cellar);
    const doors=b.series.entrances.filter(d=>d.edge===i);
    const data=doors.map(()=>Array(5).fill(0));
    const hits=lights.map(()=>0);
    const rails=cells.filter(c=>c.balcony&&c.row===0),decks=rails.map(()=>0);
    wallPoints(b,i,(x,h,d)=>{
      if(h>4.5&&h<18&&d<-.611&&d>-1.21)for(const[k,o]of doors.entries()){
        if(Math.abs(x-o.x)>1.12)continue;
        for(let n=0;n<5;n++)if(Math.abs(h-6.0-n*2.83)<.46)data[k][n]++;
      }
      if(h>1.45&&h<2.82&&d<-.60&&d>-1.14)lights.forEach((v,k)=>{
        if(Math.abs(x-mid(v))<.30)hits[k]++;
      });
      if(h>3.32&&h<15.26&&d>.19&&d<1.17)rails.forEach((v,k)=>{
        if(Math.abs(x-mid(v))<1.02)decks[k]++;
      });
    });
    for(const band of data){
      assert.ok(band.slice(0,4).every(n=>n>=5));
      if(i===40||i===42)assert.ok(band[4]<=1);
    }
    for(const n of decks){assert.ok(n>=150);stacks++;}
    supported+=hits.filter(n=>n>=3).length;
  }
  assert.equal(stacks,12);
  assert.ok(supported>=105);
});
test('The twelve stacks use two railing finishes, two enclosed balconies and no overlapping deck slabs',()=>{
  let count=0,white=0,closed=0;
  for(const i of facades){
    const deck=paint(b,i).filter(c=>c.balcony);
    const L=blockInfo(b).edges[i].len;
    for(const c of deck){
      assert.ok(c.deck79&&c.deck>=3.30&&mid(c)>c.deck/2&&mid(c)+c.deck/2<L);
      assert.ok(deck.every(q=>q===c||q.row!==c.row||Math.abs(mid(q)-mid(c))>(q.deck+c.deck)/2));
      let infill=0,screens=0;
      const paint={addQuad(key,p,q,r,s,uv,v,w,z,n,color){
        assert.ok([...p,...q,...r,...s,...color].every(Number.isFinite));
        if(color[0]===.842)infill++;
      }};
      assert.ok(janosikovaDeck79(b,i,c,paint,b.yg+.14,(key,...a)=>{
        assert.ok(a.every(Number.isFinite)&&a.slice(3).every(n=>n>0));
        if(key==='glass')screens++;
      },'trim','glass'));
      assert.equal(screens,c.screen79?1:0);
      if(infill)white++;
      closed+=screens;
      count++;
    }
  }
  assert.equal(count,60);
  assert.equal(white,15);
  assert.equal(closed,2);
  const mesh=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  assert.equal(mesh.children.find(c=>c.material.name==='shopDoorArch').count,6);
  assert.ok(mesh.children.every(c=>!c.instanceMatrix||c.instanceMatrix.array.every(Number.isFinite)));
});
