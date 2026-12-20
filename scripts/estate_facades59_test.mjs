import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {lowWing59,mladezeRoof59,schoolBay59,renderEstateDeck59} from '../src/engine/estateFacades59.js';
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

test('Rožňavská retains every opening axis and switches decks on the right pair only',()=>{
  let total=0;
  for(const [id,left,right,rear] of [[3324,11,15,5],[3326,1,5,12],[3330,3,7,13]]){
    const b=find(id);
    for(const i of [left,right,rear]){
      const cells=paint(b,i),stacks=new Map();
      for(let j=0;j<10;j++){
        const row=cells.filter(c=>c.row===j);
        assert.equal(row.length,i===left?2:i===right?3:6);
        for(const c of row){
          const x=(c.l+c.r)/2;
          if(stacks.has(c.axis))assert.ok(Math.abs(stacks.get(c.axis)-x)<.001);
          stacks.set(c.axis,x);
          if(c.deck59){
            total++;
            assert.ok(x-c.deck/2>0&&x+c.deck/2<blockInfo(b).edges[i].len);
            let count=0;
            const box=(pool,...v)=>{count++;assert.ok(v.every(Number.isFinite)&&v.slice(3).every(n=>n>0));};
            assert.ok(renderEstateDeck59(b,c,box,{}));
            assert.ok(count>=12);
          }
        }
        assert.deepEqual(row.filter(c=>c.balcony).map(c=>c.axis),
          i===left?[0]:i===right?[1+j%2]:[0,4+j%2]);
        if(i===rear){
          const landing=row.find(c=>c.axis===2),neighbour=row.find(c=>c.axis===1);
          assert.ok(Math.abs(neighbour.b-landing.b-1.23)<.001);
        }
      }
    }
  }
  assert.equal(total,120);
});

test('SRF1 returns at both elevations of 848/3 support all twenty alternating balcony positions',()=>{
  const b=find(3326),info=blockInfo(b);
  for(const [i,d0,start] of [[5,-1.09,1],[12,.17,4]]){
    const {tx,tz}=info.edges[i],[x,z]=b.p[i];
    const xs=paint(b,i).filter(c=>c.row===0&&c.axis>=start).map(c=>(c.l+c.r)/2);
    const hits=Array.from({length:10},()=>[0,0]);
    scan('7_4',(a,h,d)=>{
      const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz-d0,y=h-b.yg-.14;
      if(v<=.53||v>=1.4)return;
      const row=Math.floor((y-info.sill+1.13)/info.pitch);
      if(row<0||row>=10||y>info.sill+info.pitch*row+.41)return;
      xs.forEach((value,k)=>{if(Math.abs(u-value)<1.50)hits[row][k]++;});
    });
    for(const [j,row] of hits.entries()){
      assert.ok(row[j%2]>=20&&row[1-j%2]<=3,i+' row '+j+': '+row);
    }
  }
});

test('Školská 30/32 has 12 recessed bays with one glazed first-floor loggia',()=>{
  const b=find(2613),cells=paint(b,11),logs=cells.filter(q=>q.loggia59);
  assert.equal(logs.length,12);
  assert.equal(cells.filter(q=>q.triple59).length,12);
  assert.deepEqual(logs.filter(c=>c.glazed).map(c=>[c.axis,c.row]),[[5,0]]);
  for(const c of logs){
    const glass=[],box=(key,x,y,d,w,h,t)=>{
      if(key==='glass')glass.push(d);
      assert.ok([x,y,d,w,h,t].every(Number.isFinite)&&w>0&&h>0&&t>0);
    };
    assert.ok(schoolBay59(b,11,c,builder,b.yg+.14,box,'frame','glass'));
    assert.equal(glass.length,1);
    assert.ok(c.glazed?glass[0]>-.05:glass[0]<-.95);
  }
  const {tx,tz}=blockInfo(b).edges[11],[x,z]=b.p[11];
  let deep=0;
  for(const tile of ['5_6','5_7'])scan(tile,(a,h,d)=>{
    const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz,y=h-b.yg-.14;
    if(v<-.72&&v> -1.6&&logs.some(c=>u>c.l&&u<c.r&&y>c.b&&y<c.t))deep++;
  });
  assert.ok(deep>70,deep);
});

test('Mládeže 1 has a measured side door and two lower gabled extensions',()=>{
  const b=find(2602),base=b.yg+.14,entry=blockEntrance(b,null,terrain(b));
  assert.equal(entry.edge,8);assert.equal(entry.x,6.4);assert.ok(entry.confirmed);
  let lights=0,doors=0;
  const f={...builder,addQuad(k,...p){if(k==='sashPane')lights++;}};
  assert.ok(lowWing59(b,8,f,base,dem,()=>doors++));
  assert.equal(lights,3);assert.equal(doors,1);
  const pts=[];
  let roofArea=0;
  assert.ok(mladezeRoof59(b,builder,base,(a,b,c)=>{
    assert.ok([a,b,c].flat().every(Number.isFinite));
    assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);
    roofArea+=((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]))*.5;
    pts.push(a,b,c);
  }));
  const planArea=b.p.reduce((s,[x,z],i)=>{
    const [a,c]=b.p[(i+1)%b.p.length];
    return s+(z*a-c*x)/2;
  },0);
  assert.ok(Math.abs(roofArea-planArea)<1e-5,roofArea+' versus '+planArea);
  const heights=new Set(pts.map(p=>Number((p[1]-base).toFixed(2))));
  for(const level of [3.42,3.61,5.47,5.98,6.76,10.27])assert.ok(heights.has(level),level);
  assert.equal(Math.max(...heights),10.27);
});

test('All five buildings retain existing doors and stable, finite geometry',()=>{
  const selected=[3324,3326,3330,2613,2602].map(find),before=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,before);
  for(const b of selected){
    const group=buildLoD3Buildings([b],dem,mats,{
      ...builder,addQuad(key,...p){assert.ok(p.slice(0,4).flat().every(Number.isFinite));},
      addTri(key,...p){assert.ok(p.slice(0,3).flat().every(Number.isFinite));}
    },grid,atlas);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    assert.equal(doors?.count,b.i===2613?2:1,b.i);
    for(const child of group.children)if(child.instanceMatrix)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
  }
});

test('Mládeže 917/1 has separate annex windows and a pair of small lights on the high gable',()=>{
  const b=find(2602),base=b.yg+.14;
  for(const [i,expected] of [[1,[[1.88,2.03]]],[9,[[.97,2.395]]],[10,[[-1.79,5.76],[-.96,5.76],[-.16,7.99]]]]){
    const {tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const local=([a,h,d])=>[(a-x)*tx+(d-z)*tz,h-base,(d-z)*tx-(a-x)*tz];
    const panes=[],arch=[];
    const sink={...builder,
      addQuad(k,a,c,d){if(k==='sashPane')panes.push(local(a.map((v,j)=>(v+d[j])/2)));},
      addTri(k,a,c,d){if(k==='anthraciteMetal')arch.push(...[a,c,d].map(local));}
    };
    if(i===10){
      assert.ok(mladezeRoof59(b,sink,base,()=>{}));
      assert.equal(arch.length,48);
      assert.ok(Math.abs(arch[0][0]+.16)<.01&&Math.abs(arch[0][1]-7.76)<.01);
      assert.ok(Math.max(...arch.map(p=>p[1]))>8.22);
      panes.push([arch[0][0],arch[0][1]+.23,arch[0][2]]);
    }else assert.ok(lowWing59(b,i,sink,base,dem,()=>assert.fail('side door')));
    assert.equal(panes.length,expected.length);
    const hits=expected.map(()=>0);
    scan('4_6',(a,h,d)=>{
      const [u,y,v]=local([a,h,d]);
      if(v<-.63||v>-.095)return;
      expected.forEach(([x,t],k)=>{
        if(Math.abs(x-u)<(i===10?.32:.51)&&Math.abs(t-y)<(i===10?.34:.53))hits[k]++;
      });
    });
    for(const [j,[u,h]] of expected.entries()){
      assert.ok(Math.abs(panes[j][0]-u)<.02&&Math.abs(panes[j][1]-h)<.02);
      assert.ok(hits[j]>=3,i+' '+hits);
    }
  }
});
