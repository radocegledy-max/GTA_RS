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


function wallPoints(b,i,inspect){
  const [x,z]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length];
  const {tx,tz,len}=blockInfo(b).edges[i];
  for(let a=Math.floor((Math.min(x,x1)-2.4)/80);a<=Math.floor((Math.max(x,x1)+2.4)/80);a++){
    for(let d=Math.floor((Math.min(z,z1)-2.4)/80);d<=Math.floor((Math.max(z,z1)+2.4)/80);d++){
      scan(a+'_'+d,(p,h,q,r,g,blue)=>{
        const u=(p-x)*tx+(q-z)*tz,v=(q-z)*tx-(p-x)*tz;
        if(u>=0&&u<=len&&v>=-2.4&&v<=2.4)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

import {renderWest64} from '../src/engine/estateFacades64.js';
import {renderEstateCanopy} from '../src/engine/estateEntrances.js';

const b=find(927),info=blockInfo(b);
const south=[45,47,49,51,53],stairs=[1,5,13,17,26,35],entrances=[1,5,11,13,17,26,35];
const north=[3,7,11,15,19,24,29,33,37,43,55];
const mid=q=>(q.l+q.r)/2;
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
test('Vansovej 1750: SRF1 distinguishes 11 loggia stacks from the other 19 south stacks',()=>{
  let total=0,stacks=0;
  for (const i of south){
    const cells=paint(b,i);
    const columns=cells.filter(c=>c.row===0).map(c=>({x:mid(c),deck:c.balcony,hits:[]}));
    wallPoints(b,i,(u,h,v)=>{
      if(h<=11.45||h>=26.2||v>.3)return;
      for(const q of columns)if(Math.abs(u-q.x)<1.17)q.hits.push(v);
    });
    for(const {x,deck,hits} of columns){
      assert.ok(hits.length>260);
      const m=median(hits);
      const deep=hits.filter(v=>v<m-.93).length;
      assert.ok(deck?deep>=30:deep<=4,'edge '+i+' at '+x);
      total++;
      if(deck)stacks++;
    }
    const under=cells.filter(c=>c.niche64);
    assert.equal(under.length,columns.filter(c=>c.deck).length);
    for(const c of cells.filter(c=>c.west64)){
      const pane=[],depth=[];
      const [x,z]=b.p[i], {tx,tz,len}=info.edges[i];
      const box=(key,u,y,d,w,h,t)=>{
        if(key==='glass')pane.push(d);
        assert.ok(u-w/2>=0&&u+w/2<=len&&w>0&&h>0&&t>0);
      };
      const mesh={addQuad:(key,...points)=>points.slice(0,4).forEach(([a,y,d])=>depth.push((d-z)*tx-(a-x)*tz))};
      assert.ok(renderWest64(b,i,c,mesh,b.yg+.14,box,'frame','glass','iron'));
      assert.ok(Math.max(...depth)<.30&&Math.min(...depth)<-1.10);
      if(c.niche64)assert.equal(pane.length,0);
      else{
        assert.equal(pane.length,1);
        assert.ok(pane[0]<-1.10);
        assert.equal(c.panel.length,3);
        assert.ok(under.some(q=>Math.abs(q.l-c.l)<.001));
        if(i===47||i===51)assert.ok(c.reach<.14&&pane[0]<-1.40);
      }
    }
  }
  assert.equal(total,30);
  assert.equal(stacks,11);
});

test('Vansovej: the lift side remains opaque beside six distinct, independently measured stair strips',()=>{
  for(const i of stairs){
    const cells=paint(b,i),x=mid(cells[0]);
    const d=[],pass=[],lift=[];
    assert.equal(cells.length,8);
    assert.ok(cells.every(c=>c.transom&&c.panes===1&&c.r-c.l<1.10));
    assert.ok(cells[0].r<info.edges[i].len-.35);
    wallPoints(b,i,(u,h,v)=>{
      if(h>9&&h<25&&v<.15)d.push(v);
      if(h<=6.1||h>=26.2)return;
      if(Math.abs(u-x)<.49)pass.push([h,v]);
      if(u>x+.96&&u<info.edges[i].len-.26)lift.push(v);
    });
    const m=median(d),recess=pass.filter(([h,v])=>v<m-.33);
    assert.ok(recess.length>=65,'stair '+i);
    const levels=new Set(recess.map(([h])=>Math.floor((h-6.1)/1.4)));
    assert.ok(levels.size>=9,'landings '+i);
    // Edge 26 is split at the end of the strip. Its adjacent lift is
    // on edge 27 and covered by the complete blind-face check below.
    if(i!==26)assert.ok(lift.length>150&&lift.filter(v=>v<m-.33).length<lift.length*.08);
  }
  for(const e of info.edges)if(e.blind){
    assert.equal(apartmentLayout(b,e.i,()=>0).length,0);
  }
});

test('Vansovej: the corrected street level, door frames and eight aligned rows use the same positions on the rendered wall',()=>{
  assert.equal(info.floors,8);
  assert.equal(info.sill,4.27);
  for(const i of [...north,...south,...stairs]){
    const cells=paint(b,i);
    for(const c of cells.filter(q=>q.cellar&&!q.niche64))assert.ok(c.r-c.l<.76&&c.t-c.b<.79);
    for(const c of cells.filter(q=>q.row>=0)){
      const first=cells.find(q=>q.axis===c.axis&&q.row===0);
      assert.equal(first.l,c.l);
      assert.equal(first.r,c.r);
      assert.ok(Math.abs((c.b-first.b)-c.row*2.8)<.001);
    }
  }
  const access=blockEntrance(b,11,terrain(b));
  assert.deepEqual(access.positions.map(d=>d.edge),entrances);
  const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  const doors=group.children.find(o=>o.material?.name==='shopDoorArch');
  assert.equal(doors.count,7);
  for(const obj of group.children)if(obj.instanceMatrix)assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
  for(const {edge:i,x:u} of access.positions){
    if([1,5,11].includes(i))assert.ok(atlas.facades['927_'+i]);
    const {tx,tz}=info.edges[i],[a,d]=b.p[i];
    if(i===11)assert.ok(atlas.photoKeys.includes('927_11'));
    else if(i===1||i===5){
      // 1 and 5 are coloured SRF sections, not separate street photos.
      // Compare the door's transverse axis with the public MV SR
      // address point and the light lower panel with the narrow band
      // above it and the adjoining lift wall.
      const [px,pz]=i===1?[-1512.915,307.799]:[-1523.479,298.035];
      assert.ok(Math.abs((px-a)*tx+(pz-d)*tz-u)<.65);
      const bottom=[],centre=[],top=[],wall=[];
      wallPoints(b,i,(x,y,v,r,g,blue)=>{
        if(v>1||v<-1.85)return;
        // Inspect the recessed door plane, excluding points in
        // front of the opening and those behind the vestibule.
        const panel=v>-.76&&v<-.10&&Math.abs(x-u)<.48;
        const l=(r+g+blue)/3;
        if(y>1.66&&y<2.25){
          if(panel)bottom.push(l);
          if(x>u+1.04)wall.push(l);
        }
        if(panel&&y>2.43&&y<2.82)centre.push(l);
        if(panel&&y>3.1&&y<3.55)top.push(l);
      });
      assert.ok(bottom.length>=4&&centre.length>=4&&wall.length>=10&&top.length>=5);
      assert.ok(median(bottom)>median(centre)+30&&median(bottom)>median(wall)+25);
      assert.ok(median(top)>median(centre)+30);
    }
    const x=a+tx*u,z=d+tz*u,t=doors.instanceMatrix.array;
    assert.ok(entrances.some((_,k)=>Math.hypot(t[16*k+12]-x+.055*tz,t[16*k+14]-z-.055*tx)<.001));
    assert.ok(paint(b,i).every(c=>c.l>u+.7||c.r<u-.7||c.b>2.66));
    if(i!==11){
      const s=access.stairs[entrances.indexOf(i)];
      assert.ok(s&&s.half>.71&&s.count===9);
      assert.ok(paint(b,i).every(c=>c.b>=s.base+2.6));
      // Check the descending lower envelope of each flight, including
      // edge 26, whose landing is split from the adjacent blind lift.
      const slices=[[],[],[]];
      wallPoints(b,i,(x,y,v)=>{
        if(Math.abs(x-u)>.65||v<=0||v>=2.4||y<=-.5||y>=3.12)return;
        slices[v<1.15?0:v<1.80?1:2].push(y);
      });
      const [upper,middle,lower]=slices.map(heights=>{
        assert.ok(heights.length>16,i);
        return heights.sort((a,b)=>a-b)[Math.floor(heights.length*.15)];
      });
      assert.ok(upper>1&&upper>middle&&middle>lower&&upper-lower>.45,i);
    }
    if(![1,5,11].includes(i))continue;
    const reaches=[];
    const roof={addQuad:(key,...points)=>points.slice(0,4).forEach(([p,y,q])=>reaches.push((q-z)*tx-(p-x)*tz))};
    assert.ok(renderEstateCanopy(b,i,u,0,roof));
    assert.ok(i===11?Math.max(...reaches)>1.30:Math.max(...reaches)<.15);
  }
});
