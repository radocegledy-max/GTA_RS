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
function scan(tile,inspect,withColor=false){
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
  if(!withColor){
    for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz);
    return;
  }
  const registration=JSON.parse(readFileSync(new URL('../src/data/scan-registration.json',import.meta.url)));
  const entry=registration.tiles['t_'+tile+'.srf.gz'];
  const cm=entry&&gunzipSync(file('scan-registration/'+entry.key.slice(0,20)+'.bin.gz'));
  if(cm)assert.equal(cm.length,size*2);
  for(let k=0;k<size;k++){
    const offset=36+6*size+k;
    inspect(X(k)-bx,Y(k)-(cm?cm.readInt16LE(k*2)/100:0),Z(k)-bz,
      data[offset],data[offset+size],data[offset+2*size]);
  }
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

function wallSamples(b,i,tile){
  const [x,z]=b.p[i],{tx,tz,len}=blockInfo(b).edges[i],samples=[];
  scan(tile,(a,h,d,r,g,blue)=>{
    const u=(a-x)*tx+(d-z)*tz,v=(d-z)*tx-(a-x)*tz;
    if(u>=0&&u<len&&Math.abs(v)<1.5)samples.push({u,v,y:h-b.yg-.14,r,g,blue});
  },true);
  return samples;
}
test('Rybárska 1632, photo 922_48 and five registered loggia levels leave no third axis',()=>{
  const b=find(922),samples=wallSamples(b,48,'-22_-1'),cells=paint(b,48);
  assert.ok(atlas.photoKeys.includes('922_48'));
  assert.equal(cells.filter(c=>c.cellar).length,6);
  assert.equal(cells.filter(c=>c.door63).length,0);
  for(let row=0;row<5;row++){
    const level=cells.filter(c=>c.row===row);
    assert.equal(level.length,2);
    assert.ok(level[0].triple59&&level[1].balcony&&level[1].deck56==='sides');
    const hits=level.map(c=>samples.filter(({u,v,y})=>
      Math.abs(u-(c.l+c.r)/2)<1.45&&v>-.41&&v<.43&&y>2.92+2.8*row&&y<5.72+2.8*row).length);
    assert.ok(hits[1]>=42&&hits[1]>hits[0]*5);
  }
  assert.equal(apartmentLayout(b,48,()=>0).filter(c=>c.row===1).length,2);
});

function endPanels(b,i){
  const [x,z]=b.p[i],info=blockInfo(b),{tx,tz}=info.edges[i],base=b.yg+.14;
  const panels=[];
  const mesh={addQuad(key,a,c,d,e,uv1,uv2,uv3,uv4,n,color){
    const u=p=>(p[0]-x)*tx+(p[2]-z)*tz,v=p=>(p[2]-z)*tx-(p[0]-x)*tz;
    panels.push({l:u(a),r:u(c),lo:a[1]-base,hi:d[1]-base,v:v(a),color});
  }};
  const cells=paintEstateFacades50(mesh,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,[],[1,1,1]);
  assert.equal(cells.length,0);
  return panels;
}
function colorAt(panels,x,y){
  const hits=panels.filter(p=>Math.abs(p.v)<1e-4&&x>p.l&&x<p.r&&y>p.lo&&y<p.hi);
  assert.equal(hits.length,1);
  return hits[0].color;
}
test('Rybárska, blank gables keep the scanned frame, colour bands and two low covers',()=>{
  const b=find(922),panels=endPanels(b,25),samples=wallSamples(b,25,'-22_-1');
  const field=colorAt(panels,9.3,11.8),frame=colorAt(panels,5.75,11.8),stroke=colorAt(panels,5.75,10.3);
  assert.ok(frame[0]>frame[1]*1.6&&stroke[0]<frame[0]&&field[1]>frame[1]);
  for(const [x,y,tint] of [[5.75,11.8,frame],[11.1,10.3,frame],[8,13.1,frame],[8,7.5,frame],
    [6.9,10.3,stroke],[8.7,11.7,field]]){
    assert.deepEqual(colorAt(panels,x,y),tint);
    const red=samples.filter(p=>Math.abs(p.u-x)<.48&&Math.abs(p.y-y)<.42&&p.v>-.61&&p.v<.04)
      .map(p=>p.r-p.g).sort((a,b)=>a-b);
    assert.ok(red.length>=5);
    const median=red[Math.floor(red.length/2)];
    assert.ok(tint===field?median<10:tint===stroke?median>37:median>19);
  }
  for(const i of [0,2]){
    assert.ok(atlas.photoKeys.includes('920_'+i));
    const b=find(920),panels=endPanels(b,i),samples=wallSamples(b,i,'-23_-2');
    const upper=colorAt(panels,5,16),middle=colorAt(panels,5,11),lower=colorAt(panels,5,6);
    assert.deepEqual(colorAt(panels,5,2),upper);
    assert.ok(upper[1]>upper[2]&&middle[0]<lower[0]);
    const changes=[6,11,16].map(y=>{
      const g=samples.filter(p=>Math.abs(p.y-y)<.85&&p.u>1&&p.u<10&&Math.abs(p.v-(i===2?.18:-.73))<.36)
        .map(p=>p.g-p.blue).sort((a,b)=>a-b);
      assert.ok(g.length>70);
      return g[Math.floor(g.length/2)];
    });
    assert.ok(changes[0]<changes[1]&&changes[1]<0&&changes[2]>0);
  }
  for(const i of [0,5]){
    assert.ok(atlas.photoKeys.includes('916_'+i));
    const panels=endPanels(find(916),i);
    const cover=panels.find(p=>Math.abs(p.v-.48)<.001&&p.r>p.l&&p.hi>p.lo);
    assert.ok(cover&&cover.hi<2.1&&cover.r-cover.l>1.5);
    assert.equal((cover.l+cover.r)/2<4,i===5);
  }
});

test('Západ gables have eight aligned lights on three measured axes away from the lifts',()=>{
  for(const [id,i,tiles,face] of [
    [927,44,['-20_2','-20_3'],-.10],
    [927,54,['-19_3'],-.84],
    [856,26,['-17_1'],-.82]
  ]){
    const b=find(id),cells=paint(b,i),samples=tiles.flatMap(tile=>wallSamples(b,i,tile));
    assert.equal(cells.length,8);
    for(const [row,c] of cells.entries()){
      assert.ok(!c.cellar&&!c.balcony&&c.skol60&&c.row===row);
      assert.equal(c.l,cells[0].l);
      assert.ok(Math.abs((c.b-cells[0].b)-row*2.8)<1e-5);
      const x=(c.l+c.r)/2,depth=p=>p.v<face-.24&&p.v>face-.66;
      const strip=samples.filter(p=>p.y>c.b&&p.y<c.t&&depth(p));
      const behind=strip.filter(p=>Math.abs(p.u-x)<.74).length;
      const beside=strip.filter(p=>Math.abs(p.u-x-1.6)<.58).length;
      assert.ok(behind>=5&&behind>beside,id+'_'+i+' row '+row+' '+behind+'/'+beside);
    }
  }
});

test('S. Kollára 373 has seven pale paint fields without punched openings',()=>{
  const b=find(857),panels=endPanels(b,11),samples=wallSamples(b,11,'-18_1');
  assert.equal(paint(b,11).length,0);
  for(let j=0;j<7;j++){
    const y=2.22+2.8*j;
    assert.notDeepEqual(colorAt(panels,6.3,y),colorAt(panels,9,y));
    const motif=samples.filter(p=>Math.abs(p.u-6.3)<1.5&&Math.abs(p.y-y)<.52&&p.v>-.59&&p.v<0);
    assert.ok(motif.filter(p=>p.r-p.blue<21).length>14);
    assert.ok(!samples.some(p=>Math.abs(p.u-6.3)<1.1&&Math.abs(p.y-y)<.5&&p.v<-.8));
  }
});
