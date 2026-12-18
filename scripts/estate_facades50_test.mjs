import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const ids=[2202,2377,2380,2381,2383,3333,3341,4045,4347,4885];
const mats=new Proxy({},{get:(_,name)=>({name})});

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

test('Housing profiles retain collateral geometry, doors, storey counts and uniform opening grids',()=>{
  const selected=ids.map(find),prev=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,prev);
  for(const [id,n] of [[3341,2],[4045,5],[4885,5],[4347,3],[2202,3],[2383,2]]){
    const b=find(id);
    assert.equal(blockInfo(b).floors,n);
    if([4045,4885].includes(id)){
      const bays=b.p.flatMap((_,i)=>apartmentLayout(b,i,()=>0));
      assert.ok(bays.some(c=>c.cellar));
    }
  }
  assert.equal(paint(find(2202),4,true).length,3);
  assert.equal(paint(find(4347),1).filter(c=>c.balcony).length,6);
  assert.equal(paint(find(4347),3).filter(c=>c.balcony).length,6);
  for(const b of selected){
    const terrain=(x,z)=>dem.surfaceAt(x,z)-b.yg-.14;
    const entry=blockEntrance(b,null,terrain);
    const group=buildLoD3Buildings([b],dem,mats,{
      addPanel(){},addTri(){},addQuad(){}
    },{addPolygon(){},addOrientedBox(){}},atlas);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    assert.equal(doors?.count,entry.positions?.length??1,b.i);
  }
});

test('Plaster remains continuous around service lights, the public entrance and green landings',()=>{
  for(const [id,edges] of [[2202,[0,4]],[2380,[1]],[2381,[2,22,25]],[2383,[1,2,3,5]],
    [3333,[10]],[4347,[0,1,3]],[4045,[1,6,7,9,11,13,22,36]],[4885,[1,7,9,13,16,21,25]]])
    for(const j of edges)paint(find(id),j,true);
  assert.ok(atlas.photoKeys.includes('2383_3'));
  const long=paint(find(2383),3);
  assert.equal(long.filter(q=>q.b===.52&&q.t===3.72&&q.kind!=='shop').length,6);
  // Photo 2383_3 and SRF1 agree on eleven openings at 3 m intervals.
  const upper=long.filter(q=>q.row===1);
  assert.equal(upper.length,11);
  upper.forEach((q,index)=>assert.ok(Math.abs((q.l+q.r)/2-4.96-index*3)<.001));
});

test('Dobšinského: each mounted deck coincides with a distinct projected SRF1 cluster',()=>{
  const b=find(2377),info=blockInfo(b),decks=[];
  for(const e of info.edges){
    const [x,z]=b.p[e.i];
    for(const c of paint(b,e.i)){
      if(!c.balcony)continue;
      decks.push({...c,x,z,e,h:2.8*c.row+3.68,hits:0});
    }
  }
  assert.equal(decks.length,29);
  assert.ok(atlas.photoKeys.includes('2377_0')&&atlas.photoKeys.includes('2377_2'));
  const [bx,bz]=read('rs-wall-alignment').registration.bias;
  const data=gunzipSync(file('scan-tiles/t_-4_7.srf.gz'));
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
    const x=X(i)-bx,y=Y(i)-b.yg-.14,z=Z(i)-bz;
    if(x<-303||x>-282||z<570||z>617||y<5||y>25)continue;
    for(const d of decks){
      const {tx,tz}=d.e,u=tx*(x-d.x)+tz*(z-d.z),v=tx*(z-d.z)-tz*(x-d.x);
      if(v>1.3&&v<2.1&&Math.abs(u-(d.l+d.r)*.5)<1.50&&Math.abs(y-d.h)<1.19)d.hits++;
    }
  }
  for(const d of decks)assert.ok(d.hits>=20,[d.e.i,d.row,d.axis,d.hits]);
});
