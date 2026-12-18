import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {schoolBay60} from '../src/engine/estateFacades60.js';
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
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz);
}

const sections=[
  // ID, original edge, count of axes, rail count per row,
  // registered offset to main plaster in m, survey tiles.
  [2481,12,4,[0,0,1],-.52,['3_3']],
  [2481,16,4,[0,0,1],-.21,['4_2','4_3']],
  [2488,11,4,[0,0,1],-.76,['4_2']],
  [2488,15,4,[0,0,1],-.84,['4_2']],
  [2483,8,8,[0,0,4],-.20,['5_1']],
  [2483,6,4,[0,0,2,2],-.10,['5_1']],
  [2484,3,8,[0,0,4],-.75,['3_3']],
  [2484,1,4,[0,0,2,2],-.89,['3_3']],
  [2486,11,8,[0,0,4],-.88,['4_2']],
  [2486,13,4,[0,0,2,2],-1,['4_1','4_2']],
  [2487,7,8,[0,0,4],-.95,['5_0','6_0']],
  [2487,9,4,[0,2,2],-.99,['6_0']]
];
function wall(id,edge){
  const block=find(id),b=block.surveyWings?.find(v=>v.originalEdges.includes(edge))??block;
  const i=b.originalEdges?.indexOf(edge)??edge;
  return {b,i,cells:paint(b,i)};
}

test('Družstevná keeps wide lower windows and the upper decks on the same axis',()=>{
  let count=0;
  for(const [id,e,cols,decks] of sections){
    const {b,i,cells}=wall(id,e);
    for(const [row,n] of decks.entries()){
      const line=cells.filter(c=>c.row===row);
      assert.equal(line.length,cols,id+'_'+e);
      assert.equal(line.filter(c=>c.balcony).length,n);
      assert.ok(line.every(c=>c.t>c.b&&c.t-c.b<2.87));
      for(const q of line){
        const bottom=cells.find(c=>c.axis===q.axis&&c.row===0);
        assert.equal(q.l,bottom.l);assert.equal(q.r,bottom.r);
        if(!q.balcony)continue;
        count++;
        const x=(q.l+q.r)/2,L=blockInfo(b).edges[i].len;
        assert.ok(q.deck>=2.7&&x-q.deck/2>0&&x+q.deck/2<L);
        let glass=0;
        const box=(key,u,y,d,w,h,l)=>{
          if(key==='glass')glass++;
          assert.ok([u,y,d,w,h,l].every(Number.isFinite)&&w>0&&h>0&&l>0);
        };
        assert.ok(schoolBay60(b,i,q,builder,b.yg+.14,box,'trim','glass','iron'));
        assert.equal(glass,1);
        assert.equal(q.hood,row===decks.length-1);
      }
    }
  }
  assert.equal(count,36);
  for(const key of ['2481_12','2481_16','2483_6','2483_8','2488_11'])assert.ok(atlas.facades[key]);
});

test('SRF1 returns at the rail level support each of the 36 projected balconies',()=>{
  const byTile=new Map(),samples=[];
  for(const [id,e,cols,decks,offset,tiles] of sections){
    const {b,i,cells}=wall(id,e),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const bays=cells.filter(c=>c.balcony).map(c=>({id,e,row:c.row,x:(c.l+c.r)/2,y:c.b,hits:0,below:0}));
    samples.push(...bays);
    const inspect=(a,h,d)=>{
      const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz-offset,y=h-b.yg-.14;
      if(u<0||u>32.3||v<.43||v>1.19)return;
      for(const q of bays)if(Math.abs(q.x-u)<1.36){
        if(y>q.y-.2&&y<q.y+1.19)q.hits++;
        if(y>q.y-3.14&&y<q.y-1.75)q.below++;
      }
    };
    for(const tile of tiles){
      if(!byTile.has(tile))byTile.set(tile,[]);
      byTile.get(tile).push(inspect);
    }
  }
  for(const [tile,callbacks] of byTile)scan(tile,(...p)=>{for(const cb of callbacks)cb(...p);});
  assert.equal(samples.length,36);
  for(const q of samples){
    assert.ok(q.hits>=20,JSON.stringify(q));
    const previous=samples.find(p=>p.id===q.id&&p.e===q.e&&p.x===q.x&&p.row===q.row-1);
    if(previous)assert.equal(q.below,previous.hits);
    else assert.ok(q.below<10&&q.hits>3*q.below,JSON.stringify(q));
  }
});

test('All 16 existing entrances and the measured wing footprints remain stable',()=>{
  const buildings=Array.from(new Set(sections.map(s=>s[0])),find);
  const before=structuredClone(buildings);
  prepareEstateFacades50(buildings);
  assert.deepEqual(buildings,before);
  let doors=0;
  for(const b of buildings){
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    for(const obj of group.children){
      if(obj.material?.name==='shopDoorArch')doors+=obj.count;
      if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
    }
  }
  assert.equal(doors,16);
});
