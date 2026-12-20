import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
import {malohontska65} from "../src/engine/estateFacades65.js";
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

const fronts={
  2229:[10,12,14,16,18],2230:[2],2231:[13,15,17,19,21],
  2232:[3,5,7,9,11,13,15],2233:[15,19,23]
};
test('Malohontská 1532: six rows, lower stair glazing and triplets of cellar lights',()=>{
  for(const key of ['2230_2','2232_7','2230_3'])assert.ok(atlas.photoKeys.includes(key));
  let dwellings=0,landings=0,vents=0;
  for(const [id,faces] of Object.entries(fronts)){
    const b=find(+id),doors=blockEntrance(b,null,terrain(b)).positions;
    assert.equal(doors.length,b.i===2232?3:2);
    for(const i of faces){
      const cells=paint(b,i);
      const {tx,tz}=blockInfo(b).edges[i],[a,d]=b.p[i];
      assert.ok(cells.length>0&&cells.every(c=>c.skol60&&!c.balcony&&c.kind==='window'));
      for(const [x] of b.series.edges[i].windows){
        const door=doors.some(p=>p.edge===i&&Math.abs(p.x-x)<.01);
        const stack=cells.filter(c=>c.l<x&&c.r>x&&!c.cellar);
        const base=cells.filter(c=>c.cellar&&Math.abs((c.l+c.r)/2-x)<1.36);
        assert.equal(stack.length,door?5:6);
        assert.equal(base.length,door?0:3);
        if(door){
          landings+=stack.length;
          assert.ok(stack[0].b>terrain(b)(a+tx*x,d+tz*x)+3.17);
        }else dwellings+=stack.length;
        vents+=base.length;
        for(const c of base)assert.ok(c.panes===1&&c.t<1&&c.t-c.b>.39);
        for(const c of stack){
          assert.equal(c.panes,door?2:3);
          assert.equal(c.l,stack[0].l);
          assert.equal(c.r,stack[0].r);
          assert.ok(Math.abs((c.b+c.t)*.5-(2.775+2.8*c.row-(door?1.4:0)))<.001);
        }
      }
    }
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    let allDoors=0;
    for(const obj of group.children){
      if(obj.material?.name==='shopDoorArch')allDoors+=obj.count;
      if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
    }
    assert.equal(allDoors,2*doors.length); // street and court
  }
  assert.deepEqual([dwellings,landings,vents],[264,45,132]);
  for(const i of [17,21])assert.equal(paint(find(2233),i).length,0);
});

function markings(b,i){
  const stripes=[],{len}=blockInfo(b).edges[i];
  const cells=apartmentLayout(b,i,()=>0).filter(c=>c.kind!=='entrance');
  const result=malohontska65(b,i,cells,len,b.h,(l,r,y,h,[R,G])=>{
    if(R>G+.3)stripes.push({x:(l+r)*.5,y:(y+h)*.5,hits:0,adjacent:0});
  });
  return result&&stripes;
}
test('Both blind end walls retain distinct markings and rear faces retain their own grids',()=>{
  for(const [id,i,count] of [[2229,9,2],[2230,3,1]]){
    const b=find(id);
    assert.deepEqual(paint(b,i),[]);
    assert.equal(markings(b,i).length,count);
  }
  for(const [id,i] of [[2230,9],[2231,5],[2233,6]])assert.equal(markings(find(id),i),undefined);
});

test('SRF1: lateral placement of the paired markers on all five sections',()=>{
  const walls=[
    [2229,10,['-5_2','-6_2']],[2229,14,['-6_2','-6_1']],[2229,18,['-6_1']],
    [2230,2,['-7_0']],[2231,13,['-6_1']],[2231,17,['-6_1']],[2231,21,['-6_1']],
    [2232,3,['-7_1']],[2232,7,['-7_1']],[2232,11,['-7_1']],[2232,15,['-7_0']],
    [2233,15,['-6_1']],[2233,23,['-7_1']]
  ].map(([id,i,tiles])=>{
    const b=find(id),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const panels=markings(b,i);
    assert.equal(panels.length,id===2230?6:2);
    return {tx,tz,x,z,tiles,panels,base:b.yg+.14,key:id+'_'+i};
  });
  for(const tile of new Set(walls.flatMap(w=>w.tiles))){
    const local=walls.filter(w=>w.tiles.includes(tile));
    scan(tile,(a,h,d,r,g,b)=>{
      if(r<=g+26||r<=b-4)return;
      for(const {tx,tz,x,z,panels,base} of local){
        const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz;
        if(v<=-1.55||v>=.05)continue;
        for(const p of panels){
          if(Math.abs(u-p.x)>.8)continue;
          // Only test horizontal registration here. The first coloured
          // pass is 1–1.7 m too high. The duplicate at y=15–16 m is
          // excluded. Photo proportions establish the actual storey.
          const dy=Math.abs(h-base-11.09);
          if(dy<.86)p.hits++;
          if(dy>=.86&&dy<1.72)p.adjacent++;
        }
      }
    });
  }
  let hits=0,adjacent=0;
  for(const w of walls)for(const p of w.panels){
    assert.ok(Math.abs(p.y-9.775)<.01);
    assert.ok(p.hits>=3,w.key+' '+JSON.stringify(p));
    hits+=p.hits;
    adjacent+=p.adjacent;
  }
  console.log({hits,adjacent});
  assert.ok(hits>400&&hits>10*adjacent);
});
