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

import {walkup76} from '../src/engine/estateApproaches76.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,armLength} from '../src/engine/drivingCollision.js';
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
const sections=[
  [2381,[1,3,7,12,16,21,23,25,27,29,30,32],64,5],
  [2384,[1,3,5,7,9,11,16,20,24,29,31,33,35],63,2]
];
test('All twenty-five elevations on Malohontská 1545/1546 retain the measured loggias above the service lights',()=>{
  for(const key of ['2381_16','2381_22','2384_1','2384_10','2384_30','2384_33']){
    assert.ok(atlas.photoKeys.includes(key)&&atlas.facades[key]);
  }
  for(const [id,faces,n,hidden] of sections){
    const b=find(id),cells=[];
    for(const i of faces){
      assert.ok(atlas.facades[id+'_'+i]);
      const wall=paint(b,i);
      cells.push(...wall);
      for(const q of wall.filter(c=>c.cellar)){
        assert.ok(!q.balcony&&q.row===-1&&q.b>.36&&q.t<.85&&q.panes===1);
        assert.ok(q.r-q.l>.39&&q.r-q.l<.57);
      }
    }
    const vents=cells.filter(q=>q.cellar);
    assert.equal(vents.length,n);
    assert.equal(vents.filter(c=>c.inferred).length,hidden);
    assert.equal(cells.filter(c=>c.detail56).length,32);
    assert.equal(cells.filter(c=>c.landing76).length,12);
    for(const i of id===2381?[2,22]:[10,30])assert.ok(paint(b,i).every(c=>!c.cellar));
  }
});
test('Eight local elevations in SRF1 constrain the entrances separately from their narrow upper windows',()=>{
  for(const [id] of sections){
    const b=find(id);
    for(const {edge:i,x} of b.series.entrances){
      const high=[],low=[],sash=[],plaster=[];
      wallPoints(b,i,(u,h,v)=>{
        if(Math.abs(x-u)<.86&&h>-.25&&h<1){
          if(v>-.46&&v<-.08)high.push(h);
          if(v>1.16&&v<1.62)low.push(h);
        }
        const offset=Math.abs(x-u);
        if(h>4&&h<11.0&&v>-1.2&&v<.05&&(h-4)%2.8<1.35){
          if(offset<.42)sash.push(v);
          if(offset>1&&offset<1.47)plaster.push(v);
        }
      });
      const base=walkup76(b,i,x,()=>0,()=>{},'trim','frame',grid);
      assert.ok(high.length>=5&&low.length>=6);
      assert.ok(Math.abs(median(high)-median(low)-base)<.01,id+'_'+i);
      assert.ok(sash.length>=35&&plaster.length>=50);
      assert.ok(median(plaster)-median(sash)>.19,id+'_'+i);
      const lights=paint(b,i).filter(c=>c.landing76);
      assert.equal(lights.length,3);
      for(const [k,q] of lights.entries()){
        assert.ok(Math.abs((q.l+q.r)/2-x)<.002&&Math.abs(q.b-3.97-2.8*k)<.002);
      }
    }
  }
});
test('The eight raised thresholds meet the top treads and both ends of a car stop outside the lower step',()=>{
  const hull=vehicleHull({width:1.94,length:4.52});
  const close=(a,b)=>Math.abs(a-b)<.0003;
  for(const [id] of sections){
    const b=find(id),obstacles=new SpatialCollisionGrid(),solids=[];
    const mesh=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){solids.push(p);obstacles.addPolygon(p);}},atlas);
    assert.equal(solids.length,5);
    const doors=mesh.children.find(q=>q.material.name==='shopDoorArch');
    assert.equal(doors.count,4);
    const transforms=doors.instanceMatrix.array;
    for(const {edge:i,x:u} of b.series.entrances){
      const parts=[],poly=[];
      const base=walkup76(b,i,u,terrain(b),(key,...args)=>{
        if(key==='concrete'&&args[3]>2)parts.push(args);
        assert.ok(args.every(Number.isFinite)&&args.slice(3).every(x=>x>0));
      },'concrete','edgeTrim',{addPolygon(p){poly.push(p);}});
      assert.equal(parts.length,id===2384&&(i===1||i===33)?3:2);
      assert.ok(close(parts[0][1]+parts[0][4]/2,base));
      assert.ok(solids.some(p=>p.length===4&&p.every(([x,z],k)=>close(x,poly[0][k][0])&&close(z,poly[0][k][1]))));
      const {tx,tz}=blockInfo(b).edges[i],[a,t]=b.p[i];
      const at=v=>({x:a+tx*u-tz*v,z:t+tz*u+tx*v});
      const {x,z}=at(.055);
      assert.ok([0,16,32,48].some(k=>close(transforms[k+12],x)&&close(transforms[k+14],z)&&
        close(transforms[k+13],base+b.yg+.14+1.10)));
      const last=parts.at(-1),end=last[2]+last[5]/2+.012;
      const foot=at(end);
      assert.ok(close(armLength(obstacles,at(end+3),at(end-1),.2),2.8));
      for(const dir of [-1,1]){
        const car={pos:at(end+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
        assert.equal(driveStep(obstacles,car,dir*8,0),1);
        assert.ok(close((car.pos.z-foot.z)*tx-(car.pos.x-foot.x)*tz,hull.l));
        assert.equal(driveStep(obstacles,car,-dir,0),0);
      }
    }
  }
});
