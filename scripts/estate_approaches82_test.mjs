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


function wallPoints(b,i,inspect,width){
  const [x,z]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length];
  const {tx,tz,len}=blockInfo(b).edges[i];
  for(let a=Math.floor((Math.min(x,x1)-5.0)/80);a<=Math.floor((Math.max(x,x1)+5.0)/80);a++){
    for(let d=Math.floor((Math.min(z,z1)-5.0)/80);d<=Math.floor((Math.max(z,z1)+5.0)/80);d++){
      scan(a+'_'+d,(p,h,q,r,g,blue)=>{
        const u=(p-x)*tx+(q-z)*tz,v=(q-z)*tx-(p-x)*tz;
        if(u>=0&&u<=(width??len)&&v>=-5.0&&v<=5.0)inspect(u,h-b.yg-.14,v,r,g,blue);
      });
    }
  }
}

import {residentialStoreys} from '../src/engine/blockLayout.js';
import {zeleznicnaDeck82,zeleznicnaDoor82} from '../src/engine/estateApproaches82.js';

const b=find(4347),info=blockInfo(b);
const cells=b.p.map((_,i)=>paint(b,i));
const near=(x,v)=>assert.ok(Math.abs(x-v)<1e-5,x+' != '+v);
const traces=[[],[],[],[]];
for(const edge of [0,1,3]){
  // Check recesses against the measured wall, not against the map line.
  const shift=[-.25,1.27,0,-1.29][edge];
  wallPoints(b,edge,(u,h,v,r,g,blue)=>{
    if(h>0&&h<13&&Math.abs(v-shift)<1.50)
      traces[edge].push({u,h,d:v-shift,r,g,blue});
  });
}

test('Železničná 702/6 has three full rows. Four smaller lights replace the lowest pair on the gable',()=>{
  assert.equal(info.floors,3);
  assert.equal(residentialStoreys(b),3);
  assert.equal(info.edges[0].ref.surveyKey,'4347_0');
  assert.ok(atlas.facades['4347_0']);
  assert.deepEqual(cells.map(q=>q.length),[10,23,0,19]);
  assert.deepEqual(cells.map(q=>q.filter(c=>c.cellar).length),[4,5,0,4]);
  assert.equal(cells[0].filter(c=>c.grille82).length,1);
  assert.equal(cells.flat().filter(c=>c.inferred).length,1);
  for(const [i,wall] of cells.entries())for(const c of wall){
    if(c.inferred||c.landing82)continue;
    const hits=traces[i].filter(p=>p.u>c.l&&p.u<c.r&&p.d<-.06&&p.d>-.70&&p.h>=c.b&&p.h<c.t);
    assert.ok(hits.length>=(c.cellar?4:20),i+' '+c.l+' '+c.b+' n='+hits.length);
  }
  const old=read('rs-buildings-3d').find(q=>q.i===4347);
  assert.deepEqual(b.p,old.p);
  assert.deepEqual(b.yg,old.yg);
  assert.equal(b.h,12.11);
});

test('Court stair lights align half a floor below the flats. All twelve decks have projecting returns',()=>{
  const stairs=cells[3].filter(c=>c.landing82);
  assert.equal(stairs.length,3);
  for(const c of stairs){
    near(c.b,2.22+3.06*c.row);
    assert.equal(c.panes,3);
    const hits=traces[3].filter(p=>p.u>=c.l&&p.u<c.r&&p.h>c.b&&p.h<=c.t&&p.d<-.07&&p.d>-.61);
    assert.ok(hits.length>30,JSON.stringify([c.row,hits.length]));
  }
  const sides=[1,3];
  for(const i of sides){
    const decks=cells[i].filter(c=>c.deck82);
    assert.equal(decks.length,6);
    for(const c of decks){
      const x=(c.l+c.r)/2,boxes=[];
      const hits=traces[i].filter(p=>Math.abs(p.u-x)<c.deck*.5&&p.d>.53&&p.d<.78&&
        p.h>=c.b-.22&&p.h<=c.b+1.09);
      assert.ok(hits.length>=48,i+' '+x+' row '+c.row+' n='+hits.length);
      const trim={},iron={};
      assert.ok(zeleznicnaDeck82(b,i,c,builder,b.yg+.14,(...box)=>boxes.push(box),trim,iron));
      const [pool,centre,y,d,width,h,depth]=boxes[0];
      assert.equal(pool,trim);
      near(centre,x);near(width,c.deck);near(y+h/2,c.b-.04);near(depth,2*d);
      const median=hits.map(p=>p.d).sort((a,b)=>a-b)[hits.length>>1];
      assert.ok(Math.abs(depth-median)<.13);
      assert.ok(boxes.every(box=>box.slice(1).every(Number.isFinite)));
    }
  }
});

test('The doorway sits beneath the observed lintel. The scanner cannot establish the height of any step',()=>{
  const e=blockEntrance(b,null,terrain(b));
  assert.equal(e.positions.length,1);
  assert.equal(e.edge,1);near(e.x,14.31);
  assert.deepEqual(e.stairs,[undefined]);
  const hits=traces[1].filter(p=>p.u>12.85&&p.u<16.24&&p.h>2.58&&p.h<3.16&&p.d>.17);
  assert.ok(hits.length>=30);
  const canopy=[];
  assert.ok(zeleznicnaDoor82(b,1,e.x,(...a)=>canopy.push(a),{},{}));
  const [,x,h,d,width,height,depth]=canopy[0];
  assert.ok(hits.every(p=>Math.abs(p.h-h)<.12&&Math.abs(p.u-x)<width/2+.24&&p.d<depth+.14));
  near(depth,2*d);
  const polygons=[];
  const mesh=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polygons.push(p);}},atlas);
  assert.deepEqual(polygons,[b.p]);
  const doors=mesh.children.find(q=>q.material.name==='shopDoorArch');
  assert.equal(doors.count,1);
  const {tx,tz}=info.edges[1];
  const [a,c]=b.p[1],v=doors.instanceMatrix.array;
  assert.ok(Math.abs((v[12]-a)*tx+(v[14]-c)*tz-e.x)<.001);
  assert.ok(Math.abs(v[13]-b.yg-.14-1.11-terrain(b)(a+e.x*tx,c+e.x*tz))<.001);
});
