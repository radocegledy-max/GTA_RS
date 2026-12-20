import {Group,Raycaster,Vector3} from 'three';
import {buildingQuery} from '../src/engine/buildingPicker.js';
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
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz,data[rgb+k],data[rgb+k+size],data[rgb+k+2*size],k);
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

const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const centre=c=>(c.l+c.r)/2;

test('4620: all 11 upper lights are recessed relative to both adjoining piers in the raw scan',()=>{
  const b=find(2383);
  assert.equal(blockInfo(b).floors,2);
  assert.ok(atlas.photoKeys.includes('2383_3'));
  const long=paint(b,3), upper=long.filter(c=>c.row===1), lower=long.filter(c=>c.row===0);
  assert.equal(upper.length,11);
  assert.equal(lower.length,11);
  const hits=upper.map(c=>({x:centre(c),recess:[],pier:[]}));
  wallPoints(b,3,(u,y,v)=>{
    if(y<5.47||y>7.39||v<-.19||v>1) return;
    for(const {x,recess,pier} of hits){
      const offset=Math.abs(u-x);
      if(offset<1.07)recess.push(v);
      if(offset>1.30&&offset<1.57)pier.push(v);
    }
  });
  for (const [j,{x,recess,pier}] of hits.entries()){
    assert.ok(Math.abs(x-(4.96+3*j))<.001);
    assert.ok(recess.length>=85&&pier.length>=10,'wall '+j);
    assert.ok(median(pier)-median(recess)>.15,'depth '+j);
    assert.ok(upper[j].transom&&lower[j].transom);
    assert.equal(centre(lower[j]),x);
    assert.equal(lower[j].b,j<6?.52:1.54);
  }
  assert.equal(paint(b,1).filter(c=>c.b===2.66).length,6);
  assert.equal(paint(b,5).filter(c=>c.b===1.54).length,2);
  const entry=blockEntrance(b,null,terrain(b));
  assert.equal(entry.edge,2);
  assert.equal(entry.positions.length,1);
  assert.ok(entry.confirmed);
});

test('Družstevná 839/8: the four lights beneath three-pane windows stay clear of the inferred doorway',()=>{
  const b=find(3341);
  assert.ok(atlas.photoKeys.includes('3341_0')&&atlas.photoKeys.includes('3341_3'));
  const front=paint(b,0);
  assert.equal(front.filter(c=>c.cellar).length,4);
  assert.equal(front.filter(c=>c.panes===3).length,8);
  assert.equal(paint(b,1).length,0);
  assert.equal(paint(b,3).length,0);
  const entry=blockEntrance(b,0,terrain(b));
  assert.equal(entry.edge,2);
  assert.ok(!entry.confirmed);
  assert.ok(Math.abs(entry.x-8.33)<.02);
  const centre=[],flanks=[];
  wallPoints(b,2,(u,y,v)=>{
    if(y<.45||y>6.95||Math.abs(v)>.48)return;
    if(u>6.77&&u<9.78)centre.push(v);
    else if(u>4.7&&u<6.4||u>10.23&&u<12.5)flanks.push(v);
  });
  assert.ok(centre.length>180&&flanks.length>180);
  assert.ok(median(centre)-median(flanks)>.13);
  const rear=paint(b,2),upper=rear.filter(c=>c.row===1);
  assert.equal(upper.length,5);
  const mid=rear.filter(c=>Math.abs((c.l+c.r)/2-entry.x)<1.70);
  assert.equal(mid.length,1);
  const light=mid[0],x=(light.l+light.r)/2;
  assert.ok(Math.abs(x-entry.x)<.02&&light.b>6&&light.panes===2);
  assert.ok(upper.filter(c=>c!==light).every(c=>Math.abs(light.t-c.t-.60)<.01));
  // The pane must remain visible through both the projected core and
  // backing wall. The rendering test below checks its glass transform.
  const [X,Z]=b.p[2],{tx,tz}=blockInfo(b).edges[2];
  const y0=b.yg+.14,faces=[];
  buildLoD3Buildings([b],dem,mats,{...builder,addQuad(key,...args){
    if(key!=='plasterClean')return;
    const p=args.slice(0,4).map(([a,y,z])=>[(a-X)*tx+(z-Z)*tz,y-y0,(z-Z)*tx-(a-X)*tz]);
    if(p.every(q=>q[2]>=-.01&&q[2]<.22))faces.push(p);
  }},grid,atlas);
  const blocked=(u,h)=>faces.some(p=>p.some(q=>q[0]<u)&&p.some(q=>q[0]>u)&&
    p.some(q=>q[1]<h)&&p.some(q=>q[1]>h));
  assert.equal(blocked(x+.22,(light.b+light.t)/2),false);
  assert.ok(blocked(x,light.b-.18)&&blocked(x,light.t+.18));
  assert.ok(blocked(light.l-.16,6.65)&&blocked(light.r+.16,6.65));
});

test('Dobšinského 44/46: both raised gables line up with the red vertical fields, including service lights',()=>{
  const b=find(2376);
  assert.equal(blockInfo(b).floors,8);
  assert.ok(atlas.photoKeys.includes('2376_3'));
  for(const [i,x,wall] of [[1,8.06,-.359],[3,5.32,-.572]]){
    const c=paint(b,i), red=[], glass=[];
    assert.equal(c.length,9);
    assert.equal(c.filter(q=>q.cellar).length,1);
    assert.ok(c.every(q=>Math.abs(centre(q)-x)<.001&&q.panes===2));
    wallPoints(b,i,(u,y,v,r,g,blue)=>{
      if(y>2.78&&y<b.h&&Math.abs(v-wall)<.25&&r>g+25&&r>blue+9&&blue>g+3)red.push(u);
      if(y>1.06&&y<2.38&&Math.abs(v-wall+.175)<.089&&Math.abs(u-x)<.66)glass.push(u);
    });
    assert.ok(red.length>690);
    assert.ok(Math.abs(median(red)-x)<.14);
    assert.ok(glass.length>=7);
  }
});

test('The city renderer installs every corrected pane in its own opening and preserves the entrance count',()=>{
  for(const [id,n] of [[2383,1],[3341,1],[2376,2]]){
    const b=find(id);
    const group=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    const doors=group.children.find(c=>c.material?.name==='shopDoorArch');
    assert.equal(doors.count,n);
    const glass=group.children.find(c=>c.material?.name==='winGlassModern');
    const transforms=glass.instanceMatrix.array;
    const faces=({2383:[1,2,3,4,5],3341:[0,1,2,3],2376:[1,3]})[id];
    for(const i of faces){
      const [x,z]=b.p[i], {tx,tz}=blockInfo(b).edges[i];
      for(const cell of paint(b,i)){
        const u=centre(cell),y=b.yg+.14+(cell.b+cell.t)/2;
        const gx=x+tx*u+.121*tz,gz=z+tz*u-.121*tx;
        let count=0;
        for(let k=0;k<glass.count;k++){
          const m=16*k;
          if(Math.hypot(transforms[m+12]-gx,transforms[m+13]-y,transforms[m+14]-gz)<.001)count++;
        }
        assert.equal(count,1,id+'_'+i+' '+u);
      }
    }
    for(const c of group.children)if(c.instanceMatrix)assert.ok(c.instanceMatrix.array.every(Number.isFinite));
  }
});

test('4620: the measured end moves together with its collider and editor pick, keeping side windows in place',()=>{
  const b=structuredClone(find(2383));
  assert.equal(paint(b,4).length,8);
  assert.equal(b.series.edges[4].surveyKey,undefined);
  const old=blockInfo({...b,p:b.source4620}).edges[5],now=blockInfo(b).edges[5];
  for(const [j,[x]] of b.series.edges[5].windows.entries()){
    const [a,z]=b.source4620[5], [c,d]=b.p[5], orig=10.5+3*j;
    assert.ok(Math.hypot(a+orig*old.tx-c-x*now.tx,z+orig*old.tz-d-x*now.tz)<.001);
  }
  const polygons=[];
  buildLoD3Buildings([b],dem,mats,builder,{...grid,addPolygon:p=>polygons.push(p)},atlas);
  assert.deepEqual(polygons[0],b.p);
  const pick=buildingQuery([b],new Group());
  const fromTop=u=>pick(new Raycaster(
    new Vector3(-384.1+u*.65079137-5*.7592566,b.yg+25,76.4+u*.7592566+5*.65079137),
    new Vector3(0,-1,0)));
  assert.equal(fromTop(35.85),2383);
  assert.equal(fromTop(38),null);
  const original=structuredClone([b.p,b.source4620,b.series.edges]);
  useMeasuredHeights([b],read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  assert.deepEqual([b.p,b.source4620,b.series.edges],original);
});

test('Družstevná 839/8 has two narrow stacks on the back pitch',()=>{
  const b=find(3341),base=b.yg+.14,[x,z]=b.p[0],{tx,tz}=blockInfo(b).edges[0];
  const local=(X,Z)=>[(X-x)*tx+(Z-z)*tz,(X-x)*tz-(Z-z)*tx];
  const caps=[];
  buildLoD3Buildings([b],dem,mats,{
    ...builder,
    addQuad(key,a,c,d,e,...rest){
      if(key!=='plasterClean'||rest[4][1]<.99||Math.abs(a[1]-base-12.10)>.09)return;
      caps.push([...local((a[0]+d[0])/2,(a[2]+d[2])/2),a[1]-base]);
    }
  },grid,atlas);
  assert.equal(caps.length,2);
  assert.ok(caps[1][0]-caps[0][0]>10);
  for(const [u,v,top] of caps){
    const samples=[];
    scan('6_-1',(X,y,Z)=>{
      const [a,d]=local(X,Z);
      if(Math.abs(a-u)<.4&&Math.abs(d-v)<.83&&y-base>10.2&&y-base<12.3)samples.push(y-base);
    });
    assert.ok(samples.length>=35);
    assert.ok(Math.abs(Math.max(...samples)-top)<.01&&Math.min(...samples)<10.5);
  }
});

test('Jánošíkova 1531 has three separate ridge blocks in the registered cloud',()=>{
  const b=find(2202),base=b.yg+.14,[x,z]=b.p[2],{tx,tz}=blockInfo(b).edges[2];
  const local=(X,Z)=>[(X-x)*tx+(Z-z)*tz,(X-x)*tz-(Z-z)*tx];
  const caps=[];
  buildLoD3Buildings([b],dem,mats,{
    ...builder,
    addQuad(key,a,c,d,e,...rest){
      if(key!=='plasterClean'||rest[4][1]<.99||a[1]-base<14.68)return;
      const [u,v]=local((a[0]+d[0])/2,(a[2]+d[2])/2);
      caps.push({u,v,top:a[1]-base,w:Math.hypot(a[0]-c[0],a[2]-c[2]),hits:[]});
    }
  },grid,atlas);
  assert.equal(caps.length,3);
  assert.equal(blockInfo(b).floors,3);
  const registry=JSON.parse(readFileSync(new URL('../src/data/scan-registration.json',import.meta.url)));
  const entry=registry.tiles['t_-7_-1.srf.gz'];
  const cm=gunzipSync(file('scan-registration/'+entry.key.slice(0,20)+'.bin.gz'));
  scan('-7_-1',(X,y,Z,r,g,b,k)=>{
    const h=y-base-cm.readInt16LE(k*2)/100;
    if(h<14.68||h>15.5)return;
    const [u,v]=local(X,Z);
    for(const cap of caps)
      if(Math.abs(u-cap.u)<cap.w/2+.05&&Math.abs(v-cap.v)<.45)cap.hits.push([u,h]);
  });
  for(const {u,w,hits,top} of caps){
    assert.ok(hits.length>=16);
    assert.ok(hits.some(p=>p[0]<u-w*.32)&&hits.some(p=>p[0]>u+w*.32));
    assert.ok(hits.some(p=>p[1]<14.83)&&hits.filter(p=>Math.abs(p[1]-top)<.12).length>=3);
  }
});
