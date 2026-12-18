// Run with node scripts/sobotka_factories_test.mjs. Read actual SRF1 returns,
// independent of the audit polygon's rotated start vertex.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {sobotkaFactoryBays} from '../src/engine/sobotkaFactories.js';
import {perforatedWall} from '../src/engine/facadePlan.js';

const read=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const json=name=>JSON.parse(read('data/'+name+'.json'));
const dem=new DemField(json('rimavska-sobota-dem'));
const models=[];
addSobotka(models,json('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,json('rs-bu'),{});
const [bx,bz]=json('rs-wall-alignment').registration.bias;
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];

function section(b,tiles,offset) {
  const [x,z]=b.p[3], [u,v]=b.p[0], L=Math.hypot(u-x,v-z);
  const tx=(u-x)/L,tz=(v-z)/L;
  const points=[];
  for(const tile of tiles) {
    const data=gunzipSync(read('scan-tiles/t_-31_'+tile+'.srf.gz'));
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
    for(let i=0;i<size;i++) {
      const dx=X(i)-bx-x, h=Y(i)-b.yg-.14, dz=Z(i)-bz-z;
      const s=tx*dx+tz*dz, d=tx*dz-tz*dx;
      if(s<0 || s>L || Math.abs(d-offset)>.45) continue;
      const k=36+size*6+i;
      points.push({s,h,d,light:.23*data[k]+.65*data[k+size]+.12*data[k+2*size]});
    }
  }
  return {points,bays:sobotkaFactoryBays(b,3,L),L};
}

const silo=models.find(b=>b.i===6364), hall=models.find(b=>b.i===6375);
for(const b of [silo,hall])for(const i of [0,1,2])assert.equal(sobotkaFactoryBays(b,i,31),null);
assert.equal(sobotkaFactoryBays({i:6258},3,31),null);
const {points,bays,L}=section(silo,[-18,-17],-1.56);
assert.equal(bays.length,36);
assert.equal(silo.h,8.1);
assert.equal(hall.h,4.9);
// Verify that the facade triangulator cuts all the measured openings.
let solid=0;
const builder={addTri(key,[x,y],[u,v],[p,q]){
  solid+=Math.abs((u-x)*(q-y)-(v-y)*(p-x))/2;
}};
perforatedWall(builder,[0,0],[1,0],[0,0,1],L,0,.36,silo.h,bays);
const empty=bays.reduce((sum,q)=>sum+(q.r-q.l)*(q.t-q.b),0);
assert.ok(Math.abs(solid+empty-L*(silo.h-.36))<1e-6);
let dark=0,recessed=0;
for(const q of bays) {
  assert.ok(q.kind==='window' && q.l>.15 && q.r<L-.15 && q.b>.36 && q.t<silo.h);
  assert.ok(bays.every(a=>a===q || a.l>q.r || q.l>a.r || a.b>q.t || q.b>a.t));
  const centre=(q.l+q.r)/2;
  // The scanned street runs 1.60 m above the DEM. Omit a 10 cm
  // margin at the sill and lintel when comparing the panes to the wall.
  const strip=points.filter(p=>p.h>q.b+1.70 && p.h<q.t+1.50);
  const pane=strip.filter(p=>Math.abs(p.s-centre)<.25);
  const wall=strip.filter(p=>Math.abs(Math.abs(p.s-centre)-.88)<.14);
  assert.ok(pane.length>=3 && wall.length>=3,'missing returns around '+centre);
  if(median(pane.map(p=>p.light))+22<median(wall.map(p=>p.light)))dark++;
  if(median(pane.map(p=>p.d))+.07<median(wall.map(p=>p.d)))recessed++;
}
assert.equal(dark,36);
assert.ok(recessed>=32,'depth-confirmed openings: '+recessed);
const middle=bays.filter(q=>q.b>3 && q.t<5);
assert.equal(middle.length,12);
assert.deepEqual(middle.filter(q=>q.b<3.6),middle.slice(-2));
const gable=section(hall,[-17,-16],-1.32);
assert.deepEqual(gable.bays,[]);
const face=gable.points.filter(p=>p.h>2.6 && p.h<4.6 && p.s>1 && p.s<20);
assert.ok(face.length>1000);
for(let s=2;s<20;s++) {
  const band=face.filter(p=>Math.abs(p.s-s)<.45);
  assert.ok(band.length>25 && Math.abs(median(band.map(p=>p.d))-(-1.48+.014*s))<.1);
}
console.log({dark,recessed,solidGableReturns:face.length});
