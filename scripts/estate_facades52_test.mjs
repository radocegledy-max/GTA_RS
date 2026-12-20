import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);

function paint(b,i,inspect=false){
  const info=blockInfo(b),base=b.yg+.14;
  const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
  const cells=apartmentLayout(b,i,()=>0).filter(c=>c.kind!=='entrance');
  let area=0;
  const builder={addQuad(key,a,c,d,e){
    assert.ok([...a,...c,...d,...e].every(Number.isFinite));
    // Exclude the offset crossbars and balcony paint from wall area.
    if(Math.abs(-(a[0]-x)*tz+(a[2]-z)*tx)<.00001)
      area+=Math.hypot(c[0]-a[0],c[2]-a[2])*(d[1]-c[1]);
  },addPanel(){},addTri(){}};
  const result=paintEstateFacades50(builder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,cells,[1,1,1],null);
  if(inspect){
    for(const c of result){
      assert.ok(c.l>=0&&c.r<=len&&c.t<b.h&&c.b>=.36,b.i+'_'+i);
      assert.ok(result.every(v=>v===c||v.l>=c.r||v.r<=c.l||v.b>=c.t||v.t<=c.b),b.i+'_'+i);
    }
    const holes=result.reduce((a,c)=>a+(c.r-c.l)*(c.t-c.b),0);
    assert.ok(Math.abs(len*(b.h-.36)-holes-area)<1e-5,b.i+'_'+i);
  }
  return result;
}
import {gunzipSync} from 'node:zlib';
import {renderEstateRoofs52} from '../src/engine/estateFacades52.js';

test('Service windows, stacked ten-storey bays and the two Mlynská wings keep perforated walls',()=>{
  const selected=[2202,2796,3324,4605].map(find),before=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,before);
  for(const key of ['3324_11','3324_15'])assert.ok(atlas.facades[key],key);
  for(const key of ['3324_10','2202_2'])assert.ok(atlas.photoKeys.includes(key),key);
  assert.equal(blockInfo(find(3324)).floors,10);
  for(const edge of [11,15]){
    const cells=paint(find(3324),edge,true);
    assert.equal(cells.filter(q=>q.balcony).length,10);
    assert.equal(cells.filter(q=>q.cellar).length,4);
  }
  for(const [edge,n]of[[0,9],[2,14]]){
    const cells=paint(find(2202),edge,true);
    assert.equal(cells.filter(q=>q.cellar).length,n);
  }
  const [main,west]=find(2796).surveyWings;
  const exposed=paint(main,3,true);
  assert.equal(exposed.length,12);
  assert.equal(blockEntrance(main,3,terrain),null);
  function terrain(x,z){return dem.surfaceAt(x,z)-main.yg-.14;}
  assert.deepEqual(exposed.filter(c=>c.transom).map(c=>c.row),[0,0,0]);
  assert.ok(exposed.every(c=>c.panes===2&&Math.abs(c.r-c.l-1.51)<.01));
  const lamp=[];
  renderEstateRoofs52(main,{addQuad(k,...p){lamp.push(...p.slice(0,4));}},main.yg+.14);
  const {tx,tz}=blockInfo(main).edges[3],[x,z]=main.p[3];
  assert.ok(lamp.some(([X,Y,Z])=>Math.abs((X-x)*tx+(Z-z)*tz-10.31)<.18&&
    (Z-z)*tx-(X-x)*tz>.86&&Math.abs(Y-main.yg-.14-5.3)<.15));
  const side=paint(main,5,true);
  assert.equal(side.length,11);
  assert.deepEqual([0,1,2,3].map(row=>side.filter(c=>c.row===row).length),[0,3,4,4]);
  assert.ok(side.every(c=>c.skol60&&c.panes===2&&!c.balcony&&c.kind==='window'));
  assert.ok(!side.some(c=>c.axis===2&&c.row===1));
  const low=paint(west,2,true);
  assert.equal(low.length,8);
  assert.deepEqual(low.filter(c=>c.b>1.5).map(c=>c.axis),[5,6]);
  assert.ok(low.every(c=>c.panes===1&&c.t<west.h));
});
test('Mikszátha 51–55 has 15 axes with three pairs at intermediate levels',()=>{
  assert.ok(atlas.facades['4605_17']);
  const bays=paint(find(4605),17,true);
  for(let row=0;row<5;row++){
    const cells=bays.filter(q=>q.row===row);
    assert.equal(cells.length,18);
    const small=cells.filter(q=>q.r-q.l<.75);
    assert.equal(small.length,6);
    assert.ok(small.every(q=>q.t<cells[0].t-.9));
  }
});
test('Both rooftop aerials project onto isolated SRF1 returns, clear of the stair room',()=>{
  const b=find(4605),base=b.yg+.14;
  let active,top=0;
  const poles=[];
  renderEstateRoofs52(b,{
    antennaPass(flag){
      if(flag)active={x:[],z:[],top:0,hits:0};
      else {poles.push(active);active=null;}
    },
    addQuad(key,...points){
      for(const [x,y,z]of points.slice(0,4)){
        if(!active)top=Math.max(top,y-base);
        else{active.x.push(x);active.z.push(z);active.top=Math.max(active.top,y-base);}
      }
    }
  },base);
  assert.equal(active,null);
  assert.equal(poles.length,2);
  assert.ok(top<17.45);
  const mid=a=>(Math.min(...a)+Math.max(...a))/2;
  for(const p of poles){p.x=mid(p.x);p.z=mid(p.z);}
  const [bx,bz]=read('rs-wall-alignment').registration.bias;
  const data=gunzipSync(file('scan-tiles/t_-5_-7.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const origin=data.readFloatLE(8+j*4),f=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return i=>{
      val=(val+data.readUInt16LE(36+2*(j*size+i)))&65535;
      return origin+val*f;
    };
  });
  for(let i=0;i<size;i++){
    const x=X(i)-bx,y=Y(i)-base,z=Z(i)-bz;
    if(y<18.6)continue;
    for(const p of poles)if(Math.hypot(x-p.x,z-p.z)<1.70&&Math.abs(y-p.top)<1.58)p.hits++;
  }
  assert.ok(poles[0].hits>=24,poles[0].hits);
  assert.ok(poles[1].hits>=64,poles[1].hits);
});
