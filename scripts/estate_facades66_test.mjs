import {svoboduShell153} from '../src/engine/svobodu153.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {renderEstateCanopy} from '../src/engine/estateEntrances.js';
import {paintEstateFacades50} from '../src/engine/estateFacades50.js';
import {renderWest64} from '../src/engine/estateFacades64.js';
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

const model=find(929),b=svoboduShell153(model),info=blockInfo(b);
const south=[1,2,4,6,8,10,11],flights=[15,21,29,33,41,49,53],porches=[15,25,37,45,55];
const north=[13,19,23,27,31,35,37,39,43,45,47,51,55];
test('L. Svobodu 1741 has 30 axes and 11 loggia stacks over seven southern segments',()=>{
  const counts=[3,3,1,3,1,4,15],decks=[[2],[1],[0],[],[0],[1],[0,2,4,8,10,12]];
  assert.equal(info.sill,4.16);
  assert.equal(info.floors,8);
  for(const [j,i] of south.entries()){
    if(i!==4)assert.ok(atlas.facades['929_'+i]);
    const cells=paint(b,i),{tx,tz,len}=info.edges[i],[a,d]=b.p[i];
    for(let row=0;row<8;row++){
      const group=cells.filter(c=>c.row===row);
      assert.equal(group.length,counts[j]);
      assert.deepEqual(group.filter(c=>c.balcony).map(c=>c.axis),decks[j]);
      for(const c of group){
        const ref=cells.find(v=>v.row===0&&v.axis===c.axis);
        assert.equal(c.l,ref.l);
        assert.equal(c.r,ref.r);
        assert.ok(Math.abs((c.b-ref.b)-row*2.8)<1e-5);
      }
    }
    const under=cells.filter(c=>c.niche64);
    assert.equal(under.length,decks[j].length);
    for(const c of cells.filter(c=>c.west64)){
      const depth=[],pane=[];
      const mesh={addQuad:(key,...points)=>points.slice(0,4).forEach(([x,y,z])=>depth.push((z-d)*tx-(x-a)*tz))};
      const box=(key,x,y,z,w,h,thickness)=>{
        if(key==='glass')pane.push(z);
        assert.ok(w>0&&h>0&&thickness>0);
        assert.ok(x-w/2>=0&&x+w/2<=len);
      };
      assert.ok(renderWest64(b,i,c,mesh,b.yg+.14,box,'frame','glass','iron'));
      assert.ok(depth.every(Number.isFinite));
      assert.ok(Math.min(...depth)<-1.08&&Math.max(...depth)<.30);
      if(c.niche64)assert.equal(pane.length,0);
      else{
        assert.ok(under.some(v=>Math.abs(v.l-c.l)<.02));
        assert.equal(pane.length,1);
        assert.ok(pane[0]<-1);
        if(i===4||i===8)assert.ok(c.reach<.15&&pane[0]<-1.38);
      }
    }
  }
});
test('Narrow stair windows, one high entrance and four low canopies remain distinct from lift cores',()=>{
  const photos=new Set(atlas.photoKeys);
  for(const i of [...north,...flights]){
    const cells=paint(b,i);
    if(i!==19)assert.ok(photos.has(i===15?'929_17':'929_'+i));
    const start=i===15?1:0,first=cells.filter(c=>c.row===start);
    assert.ok(first.length>0);
    for(let j=start+1;j<8;j++){
      const stack=cells.filter(v=>v.row===j);
      assert.equal(stack.length,first.length);
      for(const c of stack){
        const ref=first.find(v=>v.axis===c.axis);
        assert.equal(c.l,ref.l);
        assert.equal(c.r,ref.r);
        assert.ok(!c.balcony);
        assert.ok(Math.abs(c.b-ref.b-(j-start)*2.8)<1e-5);
      }
    }
    if(flights.includes(i)){
      assert.equal(cells.length,8-start);
      assert.ok(cells.every(c=>c.transom&&c.t-c.b>2&&c.r-c.l<1.12));
      assert.ok(first[0].b-2.8*start<2&&first[0].t-2.8*start<info.sill);
    }
  }
  for(const e of info.edges)if(e.blind){
    assert.equal(apartmentLayout(b,e.i,()=>0).length,0);
  }
  const access=blockEntrance(b,11,terrain(b));
  assert.deepEqual(access.positions.map(d=>d.edge),porches);
  const group=buildLoD3Buildings([model],dem,mats,builder,grid,atlas);
  const doors=group.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(doors.count,5);
  for(const obj of group.children)if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
  for(const {edge:i,x:u} of access.positions){
    assert.ok(photos.has(i===15?'929_17':'929_'+i));
    const {tx,tz}=info.edges[i],[a,d]=b.p[i];
    const x=a+tx*u,z=d+tz*u,t=doors.instanceMatrix.array;
    assert.ok(porches.some((_,k)=>Math.hypot(t[16*k+12]-x+.055*tz,t[16*k+14]-z-.055*tx)<.001));
    assert.ok(paint(b,i).every(c=>c.l>u+.7||c.r<u-.7||c.b>2.66));
    if(i===15)continue;
    const reaches=[],levels=[];
    const roof={addQuad:(key,...points)=>points.slice(0,4).forEach(([p,y,q])=>{
      reaches.push((q-z)*tx-(p-x)*tz);
      levels.push(y);
    })};
    assert.ok(renderEstateCanopy(b,i,u,0,roof));
    assert.ok(Math.max(...reaches)>1.55&&Math.max(...reaches)<1.70);
    assert.ok(Math.max(...levels)>2.57&&Math.max(...levels)<2.78);
  }
});
test('SRF1 shows deeper returns only on the proposed recesses of the long wall',()=>{
  const walls=south.map(i=>{
    const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
    const columns=paint(b,i).filter(c=>c.row===0).map(c=>({u:(c.l+c.r)/2,deck:c.balcony,d:[]}));
    return {i,x,z,len,tx,tz,columns};
  });
  const roofs=blockEntrance(b,11,terrain(b)).positions.filter(q=>q.edge!==15).map(({edge:i,x:u})=>{
    const {tx,tz}=info.edges[i],[x,z]=b.p[i];
    return {i,x,z,tx,tz,u,near:0,under:0};
  });
  for(const tile of ['-22_2','-23_2','-23_1','-22_1'])scan(tile,(a,h,d)=>{
    const y=h-b.yg-.14;
    if(y>11.45&&y<26.2)for(const {x,z,tx,tz,len,columns} of walls){
      const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz;
      if(u<0||u>len||v< -2.4||v>.3)continue;
      for(const c of columns)if(Math.abs(u-c.u)<1.17)c.d.push(v);
    }
    if(y>.8&&y<3.6)for(const q of roofs){
      const u=(a-q.x)*q.tx+(d-q.z)*q.tz,v=(d-q.z)*q.tx-(a-q.x)*q.tz;
      // Registered canopy edge relative to the common p13→p0 line.
      const front=({25:2.41,37:2.32,45:2.31,55:2.16})[q.i];
      if(Math.abs(u-q.u)>1.46||Math.abs(v-front)>.22)continue;
      if(y>2.68&&y<3.43)q.near++;
      if(y>1.55&&y<2.30)q.under++;
    }
  });
  for(const {i,columns} of walls){
    for(const {u,d,deck} of columns){
      d.sort((a,b)=>a-b);
      const n=d.length,mid=.5*(d[(n-1)>>1]+d[n>>1]);
      const deep=d.filter(z=>z<mid-.93).length;
      assert.ok(n>440);
      if(i===4||i===8){
        // These two frame projections have a distinct local plane.
        assert.ok(deck&&mid< -1.32);
        assert.ok(d.filter(z=>z< -2).length>39);
      }else if(i===11){
        assert.ok(deck?deep>=43:deep<=15,'929_11 at '+u);
      }else assert.ok(deck?deep>=45:deep<40,'929_'+i+' at '+u);
    }
  }
  for(const q of roofs)assert.ok(q.near>=4&&q.near>2*q.under,'canopy on 929_'+q.i);
});
