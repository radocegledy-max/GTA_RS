import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {paintEstateFacades50,prepareEstateFacades50} from '../src/engine/estateFacades50.js';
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

const surfaces={854:[1,4,8,12,14,20,27,33,39,45],856:[1,5,9,13,17,21,25,27,33,39,45,51,57,63]};
test('Novomeského 247 has 12 window axes, recessed loggias and unglazed lift cores',()=>{
  const b=find(854),front=paint(b,4),end=paint(b,12);
  assert.equal(blockInfo(b).sill,4.2);
  assert.equal(front.filter(c=>c.closed64).length,9);
  for(let row=0;row<8;row++){
    const section=front.filter(c=>c.row===row);
    assert.equal(section.length,12);
    assert.deepEqual(section.filter(c=>c.balcony).map(c=>c.axis),[1,3,7,9,10]);
    assert.ok(section[11].l>40);
    assert.equal(end.filter(c=>c.row===row&&c.balcony).length,1);
  }
  for(const [i,cells,count] of [[4,front,5],[12,end,1]]){
    const bases=cells.filter(c=>c.niche64);
    assert.equal(bases.length,count);
    for(const c of cells.filter(c=>c.west64)){
      const {tx,tz}=blockInfo(b).edges[i],[a,d]=b.p[i];
      const depths=[],paneDepths=[];
      const mesh={addQuad:(key,...points)=>points.slice(0,4).forEach(([x,y,z])=>depths.push((z-d)*tx-(x-a)*tz))};
      const box=(key,x,y,z,w,h,len)=>{
        if(key==='glass')paneDepths.push(z);
        assert.ok(w>0&&h>0&&len>0);
      };
      assert.ok(renderWest64(b,i,c,mesh,b.yg+.14,box,'frame','glass','iron'));
      assert.ok(depths.every(Number.isFinite));
      assert.ok(Math.min(...depths)<-1.22&&Math.max(...depths)<.30);
      if(c.niche64)assert.equal(paneDepths.length,0);
      else{
        assert.ok(paneDepths[0]<-1.17);
        assert.equal(paneDepths.length,c.closed64?2:1);
        assert.ok(bases.some(v=>Math.abs(v.l-c.l)<.02));
      }
    }
  }
  const access=blockEntrance(b,null,terrain(b));
  assert.deepEqual(access.positions.map(p=>p.edge),[16,22,29,35,41]);
  for(const edge of [15,16,17,18,21,28,34,40])assert.equal(apartmentLayout(b,edge,()=>0).length,0);
});

test('All 24 registered surfaces have eight identical rows and measured entrance counts',()=>{
  for(const id of [854,856]){
    const b=find(id);
    for(const i of surfaces[id]){
      assert.ok(atlas.facades[id+'_'+i]);
      const cells=paint(b,i);
      const first=cells.filter(c=>c.row===0);
      assert.ok(first.length>0,id+'_'+i);
      assert.ok(cells.filter(c=>c.cellar).every(c=>c.niche64||c.panes===3));
      for(let j=1;j<8;j++){
        const sameRow=cells.filter(c=>c.row===j);
        assert.equal(sameRow.length,first.length);
        for(const c of sameRow){
          const ref=first.find(v=>v.axis===c.axis);
          assert.equal(c.l,ref.l);
          assert.equal(c.r,ref.r);
          assert.equal(c.balcony,ref.balcony);
          assert.ok(Math.abs((c.b-ref.b)-2.8*j)<1e-5);
        }
      }
    }
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    let primary=0;
    for(const obj of group.children){
      if(obj.material?.name==='shopDoorArch')primary+=obj.count;
      if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
    }
    assert.equal(primary,id===854?5:6);
    if(id===856)assert.deepEqual(blockEntrance(b,null,terrain(b)).positions.map(d=>d.edge),[29,35,41,47,53,59]);
  }
  const projected=paint(find(856),17).filter(c=>c.balcony);
  assert.equal(projected.length,8);
  assert.ok(projected.every(c=>!c.recess&&c.reach>1.3));
});
test('SRF1 distinguishes 854 courtyard recesses from the projecting stack at 856',()=>{
  for(const [id,i,tiles,s] of [[854,4,['-19_1'],[.37,.44,.57,.66,.68]],
    [854,12,['-18_1'],[.57]],[856,17,['-18_1','-17_1'],[.74]]]){
    const b=find(id),cells=paint(b,i);
    const {tx,tz}=blockInfo(b).edges[i],[x,z]=b.p[i];
    const stacks=cells.filter(c=>c.row===0&&c.balcony).map((c,k)=>({
      u:(c.l+c.r)/2,offset:s[k],inset:0,outside:0,under:0
    }));
    assert.equal(stacks.length,s.length);
    let finalLight=0,spandrel=0;
    for(const tile of tiles)scan(tile,(a,h,d)=>{
      const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz,y=h-b.yg-.14;
      if(id===854&&i===4&&Math.abs(u-41.45)<.64&&y>4&&y<25.5&&v>-1.45&&v<-.99){
        const phase=(y-4+2.8)%2.8;
        if(phase>.35&&phase<1.46)finalLight++;
        if(phase>1.67&&phase<2.78)spandrel++;
      }
      for(const q of stacks){
        if(Math.abs(q.u-u)>1.42)continue;
        const depth=v+q.offset;
        if(depth<-.88&&depth>-1.73){
          if(y>4&&y<25.5)q.inset++;
          if(y>1.16&&y<2.99)q.under++;
        }
        if(depth>1.05&&depth<1.65&&y>6&&y<25.5)q.outside++;
      }
    });
    if(id===854&&i===4){
      assert.ok(finalLight>=54);
      assert.ok(finalLight>spandrel*8);
    }
    for(const q of stacks){
      if(id===854){
        assert.ok(q.inset>145&&q.inset>q.outside*2);
        assert.ok(q.under>=45);
      }else assert.ok(q.outside>405&&q.inset===0);
    }
  }
});

test('Novomeského return to Clementisa has two deep loggias between end windows on all eight levels',()=>{
  const b=find(854),cells=paint(b,46),{tx,tz}=blockInfo(b).edges[46],[x,z]=b.p[46];
  const local=(a,h,d)=>[(a-x)*tx+(d-z)*tz,h-b.yg-.14,(d-z)*tx-(a-x)*tz];
  const samples=[];
  scan('-19_1',(a,h,d)=>{
    const [u,y,v]=local(a,h,d);
    if(u>1&&u<14.8&&y>1&&y<26&&v>-2.25&&v<.35)samples.push({u,y,v});
  });
  assert.equal(cells.filter(c=>c.niche64).length,2);
  assert.equal(cells.filter(c=>c.step46).length,9);
  const deep=[0,0];
  for(let row=0;row<8;row++){
    const level=cells.filter(c=>c.row===row);
    assert.deepEqual(level.map(c=>c.balcony),[false,true,true,false]);
    const returns=level.map(c=>samples.filter(p=>
      Math.abs(p.u-(c.l+c.r)/2)<1.42&&p.y>4.38+2.8*row&&p.y<5.75+2.8*row));
    for(const group of returns)assert.ok(group.length>25);
    for(const axis of [1,2])deep[axis-1]+=returns[axis].filter(p=>p.v< -1).length;
    const median=points=>points.map(p=>p.v).sort((a,b)=>a-b)[points.length>>1];
    const setback=median(returns[0])-median(returns[3]);
    assert.ok(setback>1&&setback<1.46);
    if(row===3){
      assert.ok(level[2].closed64);
      assert.ok(returns[2].every(p=>p.v>-.6));
    }
  }
  assert.ok(deep.every(n=>n>170));
  const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  const mesh=group.children.find(c=>c.material?.name==='winGlassModern');
  const panes=[];
  for(let k=0;k<mesh.count;k++){
    const [u,h,v]=local(...mesh.instanceMatrix.array.slice(16*k+12,16*k+15));
    if(u>1&&u<14.5&&v>-1.65&&v<.35)panes.push({u,h,v});
  }
  // 4 x 8 apartments, two service openings and one glazed loggia front.
  assert.equal(panes.length,35);
  assert.equal(panes.filter(p=>Math.abs(p.u-13.22)<.01&&p.v< -1.29).length,9);
});

test('Novomeského inner corner has one photographed stack and two perpendicular stacks',()=>{
  const b=find(854),info=blockInfo(b);
  assert.ok(atlas.photoKeys.includes('854_1'));
  assert.equal(paint(b,0).length,0);
  for(const [i,shift,depth,count] of [[1,.88,-.56,1],[2,-.56,-.88,2]]){
    const [x,z]=b.p[i],{tx,tz}=info.edges[i],cells=paint(b,i);
    const apertures=cells.filter(c=>c.row>=0),hits=apertures.map(()=>0);
    assert.equal(apertures.length,count*8);
    assert.ok(apertures.every(c=>c.skol60&&!c.balcony&&c.panes===2));
    assert.equal(cells.filter(c=>c.cellar).length,1);
    let canopy=0;
    scan('-19_1',(a,h,d)=>{
      const u=(a-x)*tx+(d-z)*tz-shift,v=(d-z)*tx-(a-x)*tz-depth,y=h-b.yg-.14;
      if(i===2&&u>3.47&&u<6.18&&y>2.91&&y<3.27&&v>.42&&v<1.92)canopy++;
      if(v>-.118||v<-.65)return;
      for(const [j,c] of apertures.entries()){
        if(c.l<u&&u<c.r&&c.b<y&&y<c.t)hits[j]++;
      }
    });
    assert.ok(hits.every(n=>n>=4),i+' / '+hits.join(','));
    if(i===2){
      assert.ok(canopy>=25);
      assert.equal(cells.filter(c=>c.panel119).length,1);
    }
  }
});
