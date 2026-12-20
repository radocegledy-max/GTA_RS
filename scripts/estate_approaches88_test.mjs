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

import {dobsShell88,dobsEntry88} from '../src/engine/estateApproaches88.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {driveStep,vehicleHull} from '../src/engine/drivingCollision.js';
const near=(x,y,t=.001)=>assert.ok(Math.abs(x-y)<t,x+' ≈ '+y);
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
for(const id of [2376,3081]){
 const red=id===2376,b=find(id),before=structuredClone(b),s=dobsShell88(b),info=blockInfo(s);
 const {positions}=blockEntrance(s,null,terrain(s)),pts=[];
 const start=red?4:6,[x0,z0]=b.p[start];
 const front=red?[4,0]:[6,8,11,0,2];
 const rows=front.flatMap(i=>paint(s,i).map(c=>({...c,wall:i})));
 const rear=paint(s,red?2:4);
 const axis=(i,x)=>{
   const [a,t]=s.p[i],{tx,tz}=info.edges[i];
   const orig=blockInfo(b).edges[start];
   return (a+tx*x-x0)*orig.tx+(t+tz*x-z0)*orig.tz;
 };
 for(const i of front){
   const {tx,tz}=info.edges[i],[a,t]=s.p[i],orig=blockInfo(b).edges[start];
   wallPoints(s,i,(u,h,v)=>{
     const x=axis(i,u)+v*(-tz*orig.tx+tx*orig.tz);
     const dep=(t+tz*u+tx*v-z0)*orig.tx-(a+tx*u-tz*v-x0)*orig.tz;
     const d=dep+(red?.377-.0091*x:.467+.0085*x);
     pts.push({x,d,h});
   });
 }
 test('Dobšinského '+id+' keeps the editable polygon and uses the ten measured upper axes on the front plane',()=>{
   assert.ok(atlas.photoKeys.includes(red?'2376_3':'3081_2'));
   assert.equal(dobsShell88(s),s);
   assert.equal(s.p.length,b.p.length);
   assert.deepEqual(s.series.rooms,b.series.rooms);
   assert.deepEqual(s.blockRoof,b.blockRoof);
   assert.equal(rows.filter(c=>c.enclosed86).length,red?4:3);
   const services=[...rows,...rear].filter(c=>c.cellar);
   assert.equal(services.length,48);
   assert.equal(services.filter(c=>c.inferred).length,red?3:9);
   assert.ok(services.every(c=>c.panes===1&&c.r-c.l<.50));
   assert.ok(rear.every(c=>[9.55,27.56].every(x=>Math.abs((c.r+c.l)/2-x)>2.1)));
   for(let j=0;j<8;j++){
     const row=rows.filter(c=>c.row===j);
     assert.equal(row.length,10);
     for(const [n,c] of row.entries()){
       const x=axis(c.wall,(c.r+c.l)/2);
       near(x,2.61+3.6*n,.013);
       const deck=[0,4,5,9].includes(n);
       assert.equal(c.balcony,deck);
       if(deck){
         assert.equal(c.detail56,'inset');
         if(!j){
           const back=pts.filter(p=>Math.abs(p.x-x)<1.47&&p.h>3.32&&p.h<17&&Math.abs(p.d+1.38)<.21);
           assert.ok(back.length>=80);
         }
       }
       if(n%5===2){
         assert.ok(c.gateAxis88);
         const returns=pts.filter(p=>Math.abs(p.x-x)<1.02&&Math.abs(p.h-c.b-.70)<.58&&p.d>-1.42&&p.d<1.53);
         assert.ok(returns.filter(p=>p.d<-.16).length>=19);
         assert.ok(returns.filter(p=>p.d>.83).length<=1);
       }
     }
   }
   assert.deepEqual(b,before);
 });
 test('Dobšinského '+id+' protects both short porch side walls and only raises the surveyed thresholds',()=>{
   const grid=new SpatialCollisionGrid(),polys=[];
   const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){polys.push(p);grid.addPolygon(p);}},atlas);
   assert.equal(group.children.find(o=>o.material?.name==='shopDoorArch').count,2);
   assert.equal(positions.length,2);
   assert.equal(polys.length,red?3:5);
   for(const {edge:i,x,centre88:centre} of positions){
     const u=axis(i,centre);
     const trace=pts.filter(p=>Math.abs(p.x-u)<2.06);
     const grade=(a,b)=>{
       const ground=trace.filter(p=>Math.abs(p.x-u)<1.14&&p.d>a&&p.d<b&&p.h<.59);
       assert.ok(ground.length>=12);
       return median(ground.map(p=>p.h));
     };
     const rise=grade(.42,1.51)-grade(1.99,2.53);
     near(rise,red?.16:0,.022);
     for(const side of [-1,1]){
       const support=trace.filter(p=>Math.abs(p.x-u-1.76*side)<.25&&p.d>.19&&p.d<1.38&&p.h>.46&&p.h<2.31);
       assert.ok(support.length>=10);
     }
     const shade=trace.filter(p=>p.d>1.02&&p.d<1.52&&p.h>2.32&&p.h<3.13);
     assert.ok(shade.length>=12);
     const [a,t]=s.p[i],{tx,tz}=info.edges[i];
     const at=(u,d)=>({x:a+tx*u-tz*d,z:t+tz*u+tx*d});
     const level=dobsEntry88(s,i,x,builder,s.yg+.14,terrain(s),
       {addPolygon:p=>assert.ok(polys.some(q=>JSON.stringify(q)===JSON.stringify(p)))},()=>{},{},{});
     const gradeAt=red?at(centre,1.84):at(x,0);
     near(level-terrain(s)(gradeAt.x,gradeAt.z),rise,.022);
     const hull=vehicleHull({width:1.94,length:4.52});
     for(const side of [-1,1]){
       const u=centre+side*(red?.4:1.76),foot=red?1.84:1.26;
       const toe=at(u,foot);
       for(const dir of [-1,1]){
         const car={pos:at(u,foot+hull.l+1),hull,heading:Math.atan2(dir*tz,-dir*tx)};
         assert.equal(driveStep(grid,car,dir*8,0),1);
         near((car.pos.z-toe.z)*tx-(car.pos.x-toe.x)*tz,hull.l);
         assert.equal(driveStep(grid,car,-dir,0),0);
       }
     }
   }
   assert.deepEqual(b,before);
 });
}

test('Dobšinského 1096: four grooves per rear core and one asymmetric projecting unit',()=>{
  const b=find(2376),s=dobsShell88(b),base=b.yg+.14;
  const i=2,[x,z]=s.p[i],{tx,tz}=blockInfo(s).edges[i];
  const sample=[],faces=[];
  wallPoints(b,i,(u,h,v)=>sample.push([u,h,v]));
  const mesh={...builder,addQuad(key,...args){
    if(key!=='plasterClean')return;
    const points=args.slice(0,4).map(([a,y,d])=>[(a-x)*tx+(d-z)*tz,y-base,(d-z)*tx-(a-x)*tz]);
    if(Math.max(...points.map(p=>p[2]))-Math.min(...points.map(p=>p[2]))<.001)faces.push(points);
  }};
  buildLoD3Buildings([b],dem,mats,mesh,grid,atlas);
  const surface=(u,h)=>Math.max(...faces.filter(f=>f.some(p=>p[0]<u)&&f.some(p=>p[0]>u)&&
    f.some(p=>p[1]<h)&&f.some(p=>p[1]>h)).map(f=>f[0][2]));
  for(const centre of [9.56,27.56]){
    const hind=sample.filter(([a,h,d])=>Math.abs(a-centre)<.58&&h>1.62&&h<24.13&&d<-.53&&d> -1.2);
    assert.ok(hind.length>270);
    for(const h of [2.83,6.56,13.43,22.58]){
      for(const shift of [-.435,-.145,.145,.435])near(surface(centre+shift,h),-.22);
      for(const shift of [-.29,0,.29])near(surface(centre+shift,h),-.006);
    }
    near(surface(centre+.145,24.61),0);
    near(surface(centre+.145,1.42),0);
  }
  const fittings=sample.filter(([u,h,d])=>u>7.90&&u<8.98&&h>14.66&&h<15.54&&d>-.125&&d<.10);
  assert.ok(fittings.length>=15);
  near(surface(8.43,15.13),.47);
  near(surface(26.43,15.13),0);
});
