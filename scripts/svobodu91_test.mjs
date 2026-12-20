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
        if(u>=-2&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

import {prepareSvobodu91,svobodu91} from '../src/engine/svobodu91.js';
const close=(v,w,tol=1e-5)=>Math.abs(v-w)<tol;
const quantile=(values,t)=>values.sort((a,b)=>a-b)[Math.floor(values.length*t)];
function finish(b,i){
  const cells=paint(b,i),zones=[];
  svobodu91(b,i,cells,blockInfo(b).edges[i].len,b.h,(...p)=>zones.push(p));
  return zones;
}
const matches=([x,h],[l,r,low,top],eps=.18)=>x>l-eps&&x<r+eps&&h>low-eps&&h<top+eps;
test('The two stepped lime motifs at 1680 have the same ordering, no mirrored or glazed end',()=>{
  const b=find(5724);
  for(const i of [1,3]){
    const points=[];
    wallPoints(b,i,(x,h,v,r,g,blue)=>{
      if(Math.abs(v-(i===3?.48:-.23))<.47&&x>.95&&x<10.5&&h>2.8&&h<27&&g-blue>28&&g-r>3)points.push([x,h]);
    });
    const patches=finish(b,i).filter(q=>q[4][1]-q[4][2]>.5);
    assert.equal(patches.length,2);
    assert.equal(paint(b,i).length,0);
    assert.ok(points.length>=(i===3?490:590));
    assert.ok(points.filter(p=>patches.some(q=>matches(p,q))).length>points.length*.93);
    for(const [low,high,k] of [[4.7,10.8,1],[19.8,25.6,0]]){
      const samples=points.filter(p=>p[1]>=low&&p[1]<=high).map(p=>p[0]);
      const [l,r]=patches[k];
      assert.ok(samples.length>80);
      assert.ok(close(l,quantile(samples,.01),.31));
      assert.ok(close(r,quantile(samples,.99),.31));
    }
  }
});
test('Both tricolour ends of the three-section block have a blue overlap supported by SRF1',()=>{
  const b=find(5783);
  for(const i of [0,6]){
    const points=[];
    wallPoints(b,i,(x,h,v,r,g,blue)=>{
      if(Math.abs(v-(i===0?.38:.87))<.47&&x>1&&x<10.5&&h>6&&h<21&&blue-r>18&&blue-g>8)points.push([x,h]);
    });
    const zones=finish(b,i),[blue]=zones.filter(q=>q[4][2]-q[4][0]>.2);
    const [red]=zones.filter(q=>q[2]>4&&q[2]<8&&q[4][0]-q[4][1]>.40);
    const [green]=zones.filter(q=>q[4][1]-q[4][0]>.28);
    assert.equal(paint(b,i).length,0);
    assert.ok(points.length>=(i===0?78:172));
    assert.ok(points.filter(p=>matches(p,blue)).length>=points.length*.85);
    assert.ok(close(blue[0],Math.max(red[0],green[0])));
    assert.ok(close(blue[1],Math.min(red[1],green[1])));
    assert.equal(red[0]<green[0],i===0);
  }
});
test('First three inhabited rows align with recesses, measured deck depth and service course',()=>{
  for(const [id,i,side,n] of [[5724,2,0,18],[5783,1,7,10]]){
    const b=find(id),info=blockInfo(b),L=info.edges[i].len;
    const front=paint(b,i),rear=paint(b,side);
    const samples=[];
    wallPoints(b,i,(x,h,v)=>{
      const offset=id===5724?-.328+.00488*x:.593+.00196*x;
      if(Math.abs(v-offset)<.52)samples.push([x,h,v-offset]);
    });
    for(let k=0;k<3;k++){
      const row=front.filter(c=>c.row===k),y=row[0].b;
      const axis=samples.filter(([x])=>row.some(c=>x>c.l+.40&&x<c.r-.40));
      const median=(lo,hi)=>quantile(axis.filter(([,h])=>h>lo&&h<hi).map(p=>p[2]),.5);
      assert.ok(median(y+.30,y+1.01)<median(y+1.68,y+2.25)-.12);
    }
    const planes=[],decks=[];
    wallPoints(b,side,(x,h,d)=>{
      const axis=Math.floor(x*n/info.edges[side].len);
      if(axis<0||h<5||h>23||Math.abs(d)>2)return;
      const isDeck=rear.some(c=>c.row===0&&c.balcony&&c.axis===axis);
      (isDeck?decks:planes).push(d);
    });
    const offset=quantile(decks,.86)-quantile(planes,.51);
    assert.ok(close(offset,rear.find(c=>c.balcony).reach,.19));
    assert.equal(front.filter(c=>c.cellar).length,id===5724?14:8);
    assert.equal(rear.filter(c=>c.cellar).length,id===5783?n-2:n);
  }
});
test('Ten solid shaft axes, 144 projecting decks, ten original landings. Measured cap and aerials retained',()=>{
  let total=0;
  for(const id of [5724,5783]){
    const b=find(id),info=blockInfo(b);
    const sta=blockEntrance(b,null,terrain(b));
    const num=id===5724?4:6;
    assert.equal(sta.positions.length,num);
    for(const {edge,x} of sta.positions)
      assert.ok(paint(b,edge).every(c=>x<=c.l-1.6||x>=c.r+1.6));
    for(let i=0;i<b.p.length;i++){
      const {tx,tz,len:L}=info.edges[i],[x,z]=b.p[i];
      const cells=apartmentLayout(b,i,u=>terrain(b)(x+tx*u,z+tz*u));
      let area=0;
      const recorder={addQuad(key,a,c,d,e){
        const w=Math.hypot(c[0]-a[0],c[2]-a[2]),h=e[1]-a[1];
        assert.ok(w>0&&h>0);
        assert.ok([a,c,d,e].every(p=>close((p[2]-z)*tx-(p[0]-x)*tz,0)));
        area+=w*h;
      }};
      const panes=paintEstateFacades50(recorder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],b.yg+.14,.36,cells,[1,1,1]);
      const holes=panes.reduce((sum,c)=>sum+(c.t-c.b)*(c.r-c.l),0);
      assert.ok(close(area+holes,L*(b.h-.36)));
      const decks=panes.filter(c=>c.balcony);
      if(!decks.length)continue;
      for(let row=0;row<8;row++){
        const d=decks.filter(c=>c.row===row);
        assert.equal(d.length,id===5724?6:4);
        assert.ok(d.every(c=>c.skol60&&c.hood===(row===7)&&c.deck>3.44));
        if(id===5783)assert.notDeepEqual(d[1].panel,d[2].panel);
      }
      total+=decks.length;
    }
    const before=structuredClone(b),polygons=[];
    prepareSvobodu91(b);
    const g=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
    assert.equal(polygons.length,1+num+(id===5783?12:0));
    assert.equal(g.children.find(o=>o.material?.name==='shopDoorArch').count,num);
    assert.deepEqual(b,before);
  }
  assert.equal(total,144);
  const old=structuredClone(find(5872));
  prepareSvobodu91(find(5872));
  assert.deepEqual(find(5872),old);
});
test('Four outlined fields and staggered front accents align with repeated lime returns',()=>{
  const b=find(5724);
  for(const i of [0,2]){
    const L=blockInfo(b).edges[i].len;
    const points=[];
    const patches=finish(b,i).filter(q=>q[4][1]-q[4][2]>.5);
    wallPoints(b,i,(x,h,d,r,g,blue)=>{
      const plane=i===2?-.328+.00488*x:-.5+.007*x;
      if(Math.abs(d-plane)<.4&&x>2&&x<L-2&&h>4&&h<25.5&&g-blue>(i===2?9:26)&&g-r>3)points.push([x,h]);
    });
    const covered=points.filter(p=>patches.some(q=>matches(p,q,.38)));
    assert.ok(covered.length>points.length*.85);
    if(i===2){
      for(let n=0;n<8;n++){
        const cells=patches.filter(q=>close(q[2],3.89+n*2.8));
        assert.equal(cells.length,n%2?5:4);
        assert.ok(cells.every(q=>points.some(p=>matches(p,q))));
      }
    }else{
      const strips=patches.filter(q=>q[1]-q[0]>4);
      assert.equal(strips.length,12);
      for(const q of strips)assert.ok(points.some(p=>matches(p,q)));
    }
  }
});
