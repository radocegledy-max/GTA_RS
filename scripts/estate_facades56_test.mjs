import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
import {renderEstateBay56,renderEstateDeck56} from '../src/engine/estateFacades56.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
const ids=[2201,2202,2381,2384,3333,4045,4885];
const terrain=b=>(x,z)=>dem.surfaceAt(x,z)-b.yg-.14;
function paint(b,i){
  const info=blockInfo(b),base=b.yg+.14;
  const {tx,tz,len}=info.edges[i],[x,z]=b.p[i];
  const cells=apartmentLayout(b,i,u=>terrain(b)(x+tx*u,z+tz*u)).filter(c=>c.kind!=='entrance');
  const builder={addQuad(){},addPanel(){},addTri(){}};
  const result=paintEstateFacades50(builder,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,cells,[1,1,1],null);
  for(const c of result.filter(q=>q.detail56||q.deck56)){
    assert.ok(c.l>=0&&c.r<=len&&c.t<b.h&&c.b>=.36,b.i+'_'+i);
    assert.ok(result.every(v=>v===c||v.l>=c.r||v.r<=c.l||v.b>=c.t||v.t<=c.b),b.i+'_'+i);
    const parts=[],mesh=[];
    const box=(pool,u,y,d,w,h,t)=>{
      assert.ok([u,y,d,w,h,t].every(Number.isFinite)&&w>0&&h>0&&t>0);
      parts.push({pool,u,y,d,w,h,t});
    };
    const f={addQuad(key,...p){
      for(const [a,y,z1] of p.slice(0,4)){
        assert.ok(Number.isFinite(a+y+z1));
        mesh.push(tx*(z1-z)-tz*(a-x));
      }
    }};
    const renderer=c.detail56?renderEstateBay56:renderEstateDeck56;
    assert.ok(renderer(b,i,c,f,base,box,'trim','iron','glass'));
    assert.ok(parts.some(p=>p.pool==='iron'));
    if(c.detail56){
      assert.ok(Math.max(...mesh)<.00001&&Math.min(...mesh)<-1.3);
      assert.ok(parts.every(p=>p.d+p.t/2<0));
    }else if(c.deck56==='rail'){
      assert.ok(parts.filter(p=>p.pool==='iron'&&p.w<.04&&p.h>.89).length>=19);
      assert.ok(parts.every(p=>p.d+p.t/2<.91));
    }else assert.ok(parts.some(p=>p.h>2.6&&p.t>.9));
  }
  return result;
}

test('I. Hatvaniho 1602 has six stair flights, five habitable rows and separate vents',()=>{
  const b=find(2201),info=blockInfo(b);
  assert.equal(info.floors,5);
  assert.equal(info.pitch,2.83);
  const c=paint(b,21);
  const {positions,stairs}=blockEntrance(b,null,terrain(b));
  assert.equal(positions.length,6);
  assert.equal(c.filter(q=>q.cellar).length,24);
  assert.equal(c.filter(q=>!q.cellar).length,5*30-6);
  for(const [j,{edge,x}] of positions.entries()){
    assert.equal(edge,21);
    const s=stairs[j];
    assert.ok(s&&s.count===7&&s.foot>2.5);
    const windows=c.filter(v=>v.l<x&&v.r>x);
    assert.equal(windows.length,4);
    assert.ok(windows.every(q=>q.b>s.base+2.6));
  }
  for(const i of [1,5,10,15,27]){
    const wall=paint(b,i);
    assert.equal(wall.filter(q=>q.cellar).length,7);
    assert.equal(wall.filter(q=>q.deck56==='sides').length,10);
  }
  for(const i of [20,22])assert.equal(paint(b,i).length,0);
});

test('Malohontská has 64 recesses across two blocks and Gorkého has ten above the doors',()=>{
  for(const [id,n,levels] of [[2381,32,4],[2384,32,4],[4885,10,5]]){
    const b=find(id),cells=[];
    for(const i of b.p.keys()){
      const recesses=paint(b,i).filter(q=>q.detail56);
      for(const j of new Set(recesses.map(c=>c.axis))){
        const column=recesses.filter(q=>q.axis===j);
        assert.deepEqual(column.map(c=>c.row),Array.from({length:levels},(_,k)=>k));
        assert.ok(column.every(c=>c.l===column[0].l&&c.r===column[0].r));
      }
      cells.push(...recesses);
    }
    assert.equal(cells.length,n,id);
  }
  assert.equal([0,5,9].flatMap(i=>paint(find(3333),i)).filter(c=>c.deck56==='rail').length,16);
  assert.ok([0,2].flatMap(i=>paint(find(2202),i)).filter(c=>c.deck56==='rail').length>=12);
  assert.equal(paint(find(4045),1).filter(c=>c.deck56==='sides').length,10);
});

test('Real SRF1 returns behind the street plane coincide with the recessed openings',()=>{
  const [bx,bz]=read('rs-wall-alignment').registration.bias;
  for(const [id,i,tile] of [[2381,16,'-4_1'],[2384,29,'-5_1'],[4885,9,'3_-5']]){
    const b=find(id),{tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const holes=paint(b,i).filter(c=>c.detail56);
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
    let count=0;
    for(let k=0;k<size;k++){
      const a=X(k)-bx-x,y=Y(k)-b.yg-.14,d=Z(k)-bz-z;
      const v=tx*d-tz*a;
      if(v>-1.21||v< -2.35)continue;
      const u=tx*a+tz*d;
      if(holes.some(q=>q.l<u&&u<q.r&&q.b<y&&y<q.t))count++;
    }
    assert.ok(count>=60,id+' '+count);
  }
});

test('The complete renderer retains all registered doors and finite geometry',()=>{
  const selected=ids.map(find),prev=structuredClone(selected);
  prepareEstateFacades50(selected);
  assert.deepEqual(selected,prev);
  for(const b of selected){
    const entry=blockEntrance(b,null,terrain(b));
    const group=buildLoD3Buildings([b],dem,mats,{
      addPanel(){},addTri(){},addQuad(key,...p){
        assert.ok(p.slice(0,4).flat().every(Number.isFinite));
      }
    },{addPolygon(){},addOrientedBox(){}},atlas);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    assert.equal(doors?.count,entry.positions.length,b.i);
    for(const child of group.children)if(child.instanceMatrix)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
  }
});

test('2381_16: one striped shade and one dish, distinct from the two balcony enclosures',()=>{
  const b=find(2381),{tx,tz}=blockInfo(b).edges[16],[x,z]=b.p[16],base=b.yg+.14;
  assert.ok(atlas.photoKeys.includes('2381_16')&&atlas.facades['2381_12']);
  const inside=([X,Y,Z],lo,hi,low,top)=>{
    const u=(X-x)*tx+(Z-z)*tz,d=(Z-z)*tx-(X-x)*tz;
    return u>lo&&u<hi&&Y-base>low&&Y-base<top&&d>.22&&d<.62;
  };
  let stripes=0,dish=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addQuad(k,a,c,d,e){
      if(k==='plasterClean'&&[a,c,d,e].every(p=>inside(p,7.24,10.38,6.1,6.34)))stripes++;
    },
    addTri(k,a,c,d){
      if(k==='plasterClean'&&[a,c,d].every(p=>inside(p,2.88,3.65,8.48,9.34)))dish++;
    }
  },{addPolygon(){},addOrientedBox(){}},atlas);
  assert.equal(stripes,28);
  assert.equal(dish,40);
});
