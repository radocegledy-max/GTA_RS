import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {serviceDoor63} from '../src/engine/estateFacades63.js';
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

const faces={
  918:[[4,.65,2,1],[6,1.34,1,0],[8,.66,4,2],[10,1.33,1,0],[12,.64,3,1],[14,1.35,1,0],
       [16,.75,2,1],[18,.60,2,1],[20,1.23,1,0],[22,.64,3,1],[24,1.2,1,0],[26,.58,2,1]],
  922:[[26,.71,2,1],[31,.46,4,2],[33,1.18,1,0],[35,.29,4,2],[37,.69,1,0],
       [39,0,2,1],[41,.5,4,1],[43,.88,1,1],[45,.44,3,1]]
};
test('Revisions follow the opposite side, with the original five external staircases per block',()=>{
  for(const id of [918,922]){
    const b=find(id);
    let count=0;
    for(const [i,,n,decks] of faces[id]){
      const {tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
      const cells=paint(b,i);
      assert.ok(atlas.facades[id+'_'+i]);
      const doors=cells.filter(c=>c.door63);
      assert.equal(cells.filter(c=>c.cellar).length,3*(n-doors.length));
      for(let j=0;j<b.series.floors;j++){
        const row=cells.filter(c=>c.row===j);
        assert.equal(row.length,n);
        assert.equal(row.filter(c=>c.balcony&&c.deck56==='sides').length,decks);
        for(const c of row){
          const first=cells.find(q=>q.row===0&&q.axis===c.axis);
          assert.equal(c.l,first.l);
          assert.equal(c.r,first.r);
          assert.equal(c.balcony,first.balcony);
        }
      }
      for(const door of doors){
        count++;
        const u=(door.l+door.r)/2,ground=d=>terrain(b)(x+tx*d,z+tz*d);
        assert.ok(cells.some(c=>c.row===0&&c.l<u&&c.r>u&&!c.balcony));
        const boxes=[],heights=[];
        const mesh={addQuad:(key,...points)=>points.slice(0,4).forEach(p=>heights.push(p[1]-b.yg-.14))};
        const box=(key,a,y,d,w,h,l)=>{assert.ok(w>0&&h>0&&l>0);boxes.push({key,y,h})};
        assert.ok(serviceDoor63(b,i,door,mesh,b.yg+.14,ground,box,'frame','glass','iron'));
        assert.ok(heights.every(Number.isFinite));
        assert.ok(Math.min(...heights)<=ground(u));
        assert.equal(boxes.filter(c=>c.key==='glass').length,1);
      }
    }
    assert.equal(count,id===918?5:4);
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    assert.equal(blockEntrance(b,null,terrain(b)).stairs.filter(Boolean).length,5);
    let primary=0;
    for(const obj of group.children){
      if(obj.material?.name==='shopDoorArch')primary+=obj.count;
      if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
    }
    assert.equal(primary,5);
  }
  assert.ok(paint(find(918),18).filter(c=>c.balcony).every(c=>c.r<3));
  assert.ok(paint(find(922),41).filter(c=>c.balcony).every(c=>c.r<3));
  assert.ok(paint(find(922),45).filter(c=>c.balcony).every(c=>c.r<3));
});

test('SRF1 returns at the relocated loggias and canopies on 918 and 922',()=>{
  for(const id of [918,922]){
    const b=find(id);
    const probes=[];
    for(const [i,shift] of faces[id]){
      const {tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
      const cells=paint(b,i);
      const points=cells.filter(c=>c.door63||c.row===0&&c.balcony)
        .map(c=>({u:(c.l+c.r)/2,door:!!c.door63,hits:0}));
      const falseStacks=id===918&&i===18?[4.97]:id===922&&i===41?[4.72,8.29]:id===922&&i===45?[6.21]:[];
      for(const u of falseStacks)points.push({u,skip:true,hits:0});
      probes.push({i,shift,tx,tz,x,z,points});
    }
    const tiles=id===918?['-22_-3','-22_-2','-21_-3','-21_-2']:['-22_-1'];
    for(const tile of tiles)scan(tile,(a,h,d)=>{
      const y=h-b.yg-.14;
      if(y<2.32||y>b.h-.7)return;
      for(const {shift,tx,tz,x,z,points} of probes){
        const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz+shift;
        if(v<.54||v>2.25||u<0||u>15)continue;
        for(const t of points){
          if(t.door?(y<3.51&&v>.79&&Math.abs(u-t.u)<1.42):
            (y>7&&v<1.38&&Math.abs(u-t.u)<1.45))t.hits++;
        }
      }
    });
    for(const {i,points} of probes)for(const t of points){
      if(t.skip){
        const measured=points.find(p=>!p.skip&&!p.door);
        assert.ok(t.hits*3<measured.hits,id+'_'+i);
      }else assert.ok(t.hits>(t.door?18:260),id+'_'+i);
    }
  }
});
