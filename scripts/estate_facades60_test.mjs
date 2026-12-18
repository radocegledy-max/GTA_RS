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

const long=[[2597,7,-.71],[2603,0,-.22],[2616,8,-.55]];
const ids=[2597,2598,2603,2616,2629];

test('Školská keeps 36 loggias, their original ironwork and the paired basement lights',()=>{
  let lights=0;
  for(const [id,i] of long){
    const b=find(id),cells=paint(b,i);
    assert.ok(atlas.facades[id+'_'+i]);
    for(const row of [0,1,2]){
      const group=cells.filter(c=>c.row===row);
      assert.equal(group.length,10);
      assert.deepEqual(group.filter(c=>c.recess).map(c=>c.axis),[0,4,5,9]);
      assert.equal(group.filter(c=>c.axis===2||c.axis===7).every(c=>c.r-c.l<1.46),true);
      if(id===2616)assert.equal(group.filter(c=>c.panel).length,4);
      if(id===2603&&row===1)assert.equal(group.filter(c=>c.panel).length,0);
    }
    for(const c of cells){
      let paneDepth,bars=0;
      const box=(key,x,y,d,w,h,t)=>{
        assert.ok([x,y,d,w,h,t].every(Number.isFinite)&&w>0&&h>0&&t>0);
        if(key==='glass')paneDepth=d;
        if(w===.027&&t===.027)bars++;
      };
      assert.ok(schoolBay60(b,i,c,builder,b.yg+.14,box,'frame','glass','rail'));
      if(c.recess){
        assert.ok(paneDepth<-.85);
        if(!c.panel)assert.ok(bars>12);
      }else assert.ok(paneDepth>-.14);
      if(c.cellar)lights++;
    }
  }
  assert.equal(lights,45);
});

test('SRF1 shows returns inside the loggias relative to the measured facade',()=>{
  for(const [id,i,datum] of long){
    const b=find(id),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const cells=paint(b,i).filter(c=>c.row>=0),hits=[0,0];
    const tiles=id===2597?['5_6']:['4_5','4_6'];
    for(const tile of tiles)scan(tile,(a,h,d)=>{
      const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz-datum,y=h-b.yg-.14;
      if(u<0||u>36.2||v< -1.32||v>-.61)return;
      const c=cells.find(c=>u>c.l&&u<c.r&&y>c.b&&y<c.t);
      if(c)hits[c.recess?0:1]++;
    });
    assert.ok(hits[0]>75&&hits[0]>hits[1]*3,id+' '+hits);
  }
});

test('Stair landings are independent of residential rows and all ten doors remain visible',()=>{
  const models=ids.map(find),before=structuredClone(models);
  prepareEstateFacades50(models);
  assert.deepEqual(models,before);
  for(const b of models){
    const entry=blockEntrance(b,null,terrain(b));
    assert.equal(entry.positions.length,2);
    for(const {edge,x} of entry.positions){
      assert.ok(atlas.facades[b.i+'_'+edge]);
      const cells=paint(b,edge),stairs=cells.filter(c=>c.l<x&&c.r>x);
      assert.equal(stairs.length,3);
      assert.ok(stairs.every(c=>c.landing&&c.b>3.25));
      if(b.i===2598||b.i===2629){
        assert.ok(stairs.every(c=>!c.balcony));
        if(b.i===2629)assert.ok(stairs[1].t-stairs[1].b<1);
      }else{
        assert.ok(stairs[0].balcony&&stairs[1].balcony&&!stairs[2].balcony);
        assert.ok(stairs[0].b<3.6&&stairs[2].t-stairs[2].b<.9);
      }
    }
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    let doors=0;
    for(const obj of group.children){
      if(obj.material?.name==='shopDoorArch')doors+=obj.count;
      if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
    }
    assert.equal(doors,2);
  }
});

test('Školská 22/24 has no cantilevered slab across any ground floor window',()=>{
  const b=find(2598);
  for(const i of [1,5,9]){
    assert.ok(atlas.facades['2598_'+i]);
    const cells=paint(b,i);
    assert.ok(cells.filter(c=>c.row===0).every(c=>!c.balcony));
    assert.equal(cells.filter(c=>c.balcony).length,i===5?4:2);
  }
});

test('End walls use the photographed side of the solid mural',()=>{
  for(const [id,i,min,max] of [[2597,6,1.61,2.03],[2603,1,9.71,10.22],[2616,7,1.85,2.26]]){
    assert.ok(atlas.facades[id+'_'+i]);
    const cells=paint(find(id),i);
    assert.equal(cells.length,3);
    assert.ok(cells.every(c=>!c.balcony&&(c.l+c.r)/2>min&&(c.l+c.r)/2<max));
  }
});
