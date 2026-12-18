import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {serviceDoor62} from '../src/engine/estateFacades62.js';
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

const fronts=[[916,1,14,5,3],[916,3,2,1,0],[916,4,7,2,2],[920,1,14,5,3]];
test('Rybárska 1634 and 1630 keep the raised staircases opposite the closed doors',()=>{
  let total=0;
  for(const [id,i,n,k,m] of fronts){
    const b=find(id),cells=paint(b,i),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    assert.ok(atlas.facades[id+'_'+i]);
    const doors=cells.filter(c=>c.door62);
    total+=doors.length;
    assert.equal(doors.length,m);
    for(let row=0;row<5;row++){
      const group=cells.filter(c=>c.row===row);
      assert.equal(group.length,n);
      assert.equal(group.filter(c=>c.deck56==='sides').length,k);
      for(const q of group){
        const c=cells.find(c=>c.axis===q.axis&&c.row===0);
        assert.equal(q.l,c.l);assert.equal(q.r,c.r);
        assert.equal(q.balcony,c.balcony);
      }
    }
    for(const door of doors){
      const u=(door.l+door.r)/2;
      assert.ok(cells.every(c=>!c.cellar||c.r<u-.75||c.l>u+.75));
      assert.ok(cells.some(c=>c.row===0&&c.l<u&&c.r>u&&!c.balcony));
      const boxes=[],heights=[];
      const ground=a=>terrain(b)(x+tx*a,z+tz*a);
      const collect=p=>{for(const pt of p)heights.push(pt[1]-b.yg-.14);};
      const mesh={addQuad:(key,...points)=>collect(points.slice(0,4)),
        addTri:(key,...points)=>collect(points.slice(0,3))};
      const box=(key,a,y,d,w,h,l)=>{assert.ok(w>0&&h>0&&l>0);boxes.push({key,y,h})};
      assert.ok(serviceDoor62(b,i,door,mesh,b.yg+.14,ground,box,'frame','glass','iron'));
      assert.ok(heights.every(Number.isFinite));
      assert.ok(Math.min(...heights)<=ground(u));
      assert.equal(boxes.filter(c=>c.key==='glass').length,1);
    }
  }
  assert.equal(total,8);
  const stair=paint(find(920),3);
  assert.equal(stair.filter(c=>c.cellar).length,33);
  for(const b of [find(916),find(920)]){
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    const count=b.i===916?5:3;
    assert.equal(blockEntrance(b,null,terrain(b)).stairs.filter(Boolean).length,count);
    let primary=0;
    for(const obj of group.children){
      if(obj.material?.name==='shopDoorArch')primary+=obj.count;
      if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
    }
    assert.equal(primary,count);
  }
});

test('Rybárska projections correspond to SRF1 returns at the 13 stacks and eight shelters',()=>{
  for(const [id,i,n,k,m] of fronts){
    const b=find(id),cells=paint(b,i),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const towers=cells.filter(c=>c.row===0&&c.balcony).map(c=>({u:(c.l+c.r)/2,hits:0}));
    const covers=cells.filter(c=>c.door62).map(c=>({u:(c.l+c.r)/2,hits:0}));
    const tiles=id===920?['-23_-2']:i===4?['-22_-2','-22_-1']:['-22_-2'];
    for(const tile of tiles)scan(tile,(a,h,d)=>{
      const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz+(id===920?.22:.73),y=h-b.yg-.14;
      if(v<.55||v>3.32||u<0||u>52)return;
      if(y>7&&y<17.5&&v<1.38)for(const t of towers)if(Math.abs(t.u-u)<1.50)t.hits++;
      if(y>2.16&&y<3.73&&v>(id===920?.77:1.55))
        for(const t of covers)if(Math.abs(t.u-u)<1.34)t.hits++;
    });
    assert.equal(towers.length,k);assert.equal(covers.length,m);
    for(const t of towers)assert.ok(t.hits>190);
    for(const t of covers)assert.ok(t.hits>8);
  }
});
