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

import {approachShell73} from '../src/engine/estateApproaches73.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const cases=[[4885,[19,23,27],11],[3333,[2,7],2]];
for(const [id,front,n] of cases){
  test(id+': each measured flight has the observed number of risers and a wall behind the top step',()=>{
    const b=find(id),shell=approachShell73(b),g=id===4885;
    const {positions,stairs}=blockEntrance(shell,null,terrain(shell));
    for(const i of front){
      const j=positions.findIndex(q=>q.edge===i);
      const {x,setback73}=positions[j],flight=stairs[j];
      assert.ok(flight&&flight.count===n&&Math.abs(flight.step-.16)<.001);
      // The cadastral west wall and the Rožňavská scan differ by
      // ~0.8 m. Measure the step intervals within the same pass.
      const centre=i===2?2.61:i===7?2.71:x;
      const upper=[],wall=[],low=[],high=[],samples=[];
      wallPoints(b,i,(u,h,v)=>{
        if(Math.abs(u-centre)<.87){
          if(v<-.5&&v>-4.7&&h>5&&h<14.5)upper.push(v);
          if(v>1&&v<2.8&&h<.40)low.push(h);
          if(v>(g?-3.2:-2.0)&&v<(g?-2.8:-1.25)&&h<2)high.push(h);
          if(v>(g?-3.2:-2.0)&&v<1.6&&h<1.60)samples.push([v,h]);
        }
        if(Math.abs(u-centre)>1.3&&Math.abs(u-centre)<2.35&&v<-.5&&v>-4.7&&h>5&&h<14.5)wall.push(v);
      },8);
      assert.ok(upper.length>230&&wall.length>220&&Math.abs(median(upper)-median(wall))<.28,i);
      assert.ok(median(upper)< -setback73,i);
      assert.ok(low.length>=24&&high.length>=10,i);
      const y=median(low),rise=median(high)-y;
      assert.ok(Math.abs(rise-flight.step*n)<.005,i);
      let end=Infinity;
      for(let k=0;k<=n;k++){
        const step=samples.filter(([,h])=>Math.abs(h-y-k*flight.step)<.018).map(([v])=>v);
        assert.ok(step.length>=2,i+' level '+k);
        const mid=median(step);
        assert.ok(mid<end,i+' order '+k);
        end=mid;
      }
    }
  });
}

test('Both elevations of Gorkého 1674 have access. Six doors, 15 ochre-side recesses and 12 stair windows',()=>{
  const b=find(4885),shell=approachShell73(b);
  for(const key of [0,1,2,9,13,15,16])assert.ok(atlas.photoKeys.includes('4885_'+key));
  const {positions,stairs}=blockEntrance(shell,null,terrain(shell));
  assert.deepEqual(positions.map(c=>c.edge),[4,9,13,19,23,27]);
  for(const i of [4,9,13]){
    const cells=paint(shell,i);
    assert.ok(!stairs[positions.findIndex(c=>c.edge===i)]);
    assert.equal(cells.length,5);
    assert.deepEqual(cells.map(q=>q.row),[0,1,2,3,4]);
    assert.ok(cells.every(q=>q.detail56==='core'&&q.b>2.75));
  }
  for(const i of [19,23,27]){
    const cells=paint(shell,i);
    assert.equal(cells.length,4);
    assert.ok(cells.every(q=>q.panes===3&&q.b>=5&&!q.balcony));
  }
});

test('Five landing doors, steps, canopy clearances and collision hulls use the same rendered coordinates',()=>{
  assert.ok(atlas.photoKeys.includes('3333_0'));
  for(const [id,front,n] of cases){
    const b=find(id),before=structuredClone(b),shell=approachShell73(b);
    assert.equal(approachShell73(shell),shell);
    const info=blockInfo(shell),{positions,stairs}=blockEntrance(shell,null,terrain(shell));
    const {stairs:original}=blockEntrance(b,null,terrain(b));
    const colliders=[],base=b.yg+.14;
    const mesh={...builder,addQuad(key,...p){
      for(const q of p.slice(0,4))assert.ok(q.every(Number.isFinite));
    }};
    const group=buildLoD3Buildings([b],dem,mats,mesh,{...grid,addPolygon:p=>colliders.push(p)},atlas);
    assert.deepEqual(colliders[0],shell.p);
    assert.equal(colliders.length,front.length+1);
    const doors=group.children.find(q=>q.material?.name==='shopDoorArch');
    const t=doors.instanceMatrix.array;
    assert.equal(doors.count,positions.length);
    for(const [k,i] of front.entries()){
      const j=positions.findIndex(q=>q.edge===i);
      const {x,setback73}=positions[j],s=stairs[j];
      const [a,d]=shell.p[i],{tx,tz}=info.edges[i];
      const wx=a+x*tx,wz=d+x*tz;
      assert.ok(Math.abs(original[j].back+setback73)<.001&&s.back===0);
      assert.ok(s.count===n&&s.foot>setback73);
      assert.ok(Math.abs(s.base-s.ground-.16*n)<.0001);
      const spans=colliders[k+1].map(([p,q])=>(q-wz)*tx-(p-wx)*tz);
      assert.ok(Math.abs(Math.max(...spans)-s.foot-.02)<.0001);
      const found=Array.from({length:doors.count},(_,m)=>16*m).find(m=>
        Math.hypot(t[m+12]-wx+.055*tz,t[m+14]-wz-.055*tx)<.001);
      assert.notEqual(found,undefined);
      assert.ok(Math.abs(t[found+13]-base-s.base-.02-1.08)<.001);
      const lights=paint(shell,i);
      assert.equal(lights.length,4);
      assert.ok(lights.every(c=>Math.abs((c.l+c.r)/2-x)<.001&&c.b>s.base+2.55));
    }
    assert.deepEqual(b,before);
  }
});

import {renderEstateDeck56} from '../src/engine/estateFacades56.js';
test('Rožňavská 862: three regular sections, four balcony stacks with separately measured covers',()=>{
  const b=find(3333),shell=approachShell73(b);
  let rails=0,caps=0;
  for(const [i,n] of [[0,3],[5,6],[9,3]]){
    const bays=paint(shell,i),scan=[];
    wallPoints(b,i,(u,h,v)=>{if(v>-.30&&v<1.6)scan.push([u,h]);});
    for(let row=0;row<5;row++){
      const cells=bays.filter(c=>c.row===row);
      assert.equal(cells.length,n);
      for(let j=1;j<n;j++){
        const a=cells[j-1],z=cells[j];
        assert.ok(Math.abs((z.l+z.r-a.l-a.r)/2-3.6)<.001);
      }
      if(row===0){
        assert.ok(cells.every(c=>!c.balcony));
        assert.deepEqual(cells.map(c=>c.panes),n===3?[2,3,2]:[2,3,3,3,3,2]);
      }
    }
    for(const c of bays.filter(q=>q.balcony)){
      const centre=(c.l+c.r)/2+.80;
      const front=scan.filter(([x,h])=>Math.abs(x-centre)<1.86&&h>c.b-.21&&h<c.b+1.30).map(([x])=>x);
      assert.ok(front.length>=25&&Math.max(...front)-Math.min(...front)>3.10);
      const parts=[],box=(pool,u,y,d,w,h,t)=>parts.push({u,y,w,h,t});
      assert.ok(renderEstateDeck56(shell,i,c,builder,b.yg+.14,box,'trim','iron'));
      assert.ok(parts.some(p=>Math.abs(p.w-3.54)<.01&&p.t>.86));
      rails++;
      const top=parts.find(p=>p.y===14.07);
      assert.equal(!!top,c.row===4);
      if(top){
        const ceiling=scan.filter(([x,h])=>Math.abs(x-centre)<1.95&&Math.abs(h-top.y)<.13);
        assert.ok(ceiling.length>=14&&top.w>3.6&&top.h===.16);
        caps++;
      }
    }
  }
  assert.equal(rails,16);
  assert.equal(caps,4);
});

test('Gorkého 1674: separate paint fields, two plinth boxes and just one dish on the measured ends',()=>{
  const b=approachShell73(find(4885)),info=blockInfo(b),base=b.yg+.14;
  for(const i of [1,16]){
    const [x,z]=b.p[i],{tx,tz}=info.edges[i];
    const fields=[],points=[],dish=[],metal=[],fits=[],tris=[];
    const pos=a=>[(a[0]-x)*tx+(a[2]-z)*tz,a[1]-base,(a[2]-z)*tx-(a[0]-x)*tz];
    const mesh={...builder,addQuad(key,a,c,d,e,...rest){
      const [l,h,v]=pos(a),[r,t]=pos(d),rgb=rest[5];
      if(rgb[0]>.8&&rgb[1]<.3)fields.push({l,r,h,t});
      if(v>.25&&v<.35&&t<=1.4)fits.push({l,r,h,t});
    },addTri(key,...a){tris.push(...a.slice(0,3).map(pos));}};
    paintEstateFacades50(mesh,b,info,i,[x,z],[tx,tz],[-tz,0,tx],base,.36,[],[1,1,1],null);
    wallPoints(b,i,(u,h,v,r,g,blue)=>{
      if((i===1?v>-.5&&v<.05:v>-.96&&v<-.4)&&r>1.3*g&&r>1.3*blue&&h>.5&&h<17.3)
        points.push([u,h]);
      if(i===16&&u>10&&u<11.4&&v>-.35&&v<.35&&h>2.8&&h<5)dish.push([u,h,v]);
      if(i===16?u>6.8&&u<8&&v>-.6&&v<.35&&h>.25&&h<1.6:
        u>10&&u<11.4&&v>-.16&&v<.35&&h>.35&&h<1.6)metal.push([u,h]);
    });
    const covered=(p,rects)=>p.filter(([u,y])=>rects.some(c=>u>c.l-.10&&u<c.r+.10&&y>c.h-.10&&y<c.t+.10));
    assert.ok(points.length>650&&covered(points,fields).length>.95*points.length);
    assert.ok(metal.length>10&&covered(metal,fits).length>.81*metal.length);
    assert.equal(tris.length,i===1?0:120);
    if(i===16){
      assert.ok(dish.length>=19&&Math.abs(median(dish.map(q=>q[0]))-tris[0][0])<.1);
      assert.ok(Math.abs(median(dish.map(q=>q[1]))-tris[0][1])<.15);
      assert.ok(tris.every(([u,h,v])=>v>.4&&v<.88&&h>3.2&&h<4.3&&u>10&&u<11.4));
    }
  }
});
