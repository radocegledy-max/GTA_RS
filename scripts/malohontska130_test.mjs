import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const read=p=>JSON.parse(file('data/'+p+'.json'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const mats=new Proxy({},{get:(_,name)=>({name})});
import {courtShell130,courtOpenings130} from '../src/engine/malohontska130.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import registration from '../src/data/scan-registration.json' with {type:'json'};
const ids=[2229,2230,2231,2232,2233];

function frame(b){
  const court=courtShell130(b).court130;
  const {start:[x,z],end:[a,c],L}=court;
  const dx=(a-x)/L,dz=(c-z)/L;
  return {court,at:(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d],
    uv:(X,Z)=>[(X-x)*dx+(Z-z)*dz,(Z-z)*dx-(X-x)*dz]};
}
test('Malohontská: a second set of raised entries on the parking side, leaving the lot and street unchanged',()=>{
  let total=0,decks=0;
  assert.ok(atlas.facades['2230_9']&&atlas.photoKeys.includes('2230_2'));
  for(const id of ids){
    const b=find(id),original=structuredClone(b.p);
    const {court,at,uv}=frame(b),{L,first,stop,flights}=court;
    const shell=courtShell130(b),cells=courtOpenings130(court);
    const builder=new BucketBuilder(),grid=new SpatialCollisionGrid();
    const scene=buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
    assert.deepEqual(b.p,original);
    assert.equal(courtShell130(shell),shell);
    for(let i=0;i<original.length;i++){
      if(i>first&&i<stop)assert.ok(Math.abs(uv(...shell.p[i])[1])<.001);
      else assert.deepEqual(shell.p[i],original[i]);
    }
    for(const c of cells){
      assert.ok(c.l>0&&c.r<L&&c.b>0&&c.t<b.h);
      assert.ok(cells.every(q=>q===c||q.l>=c.r||q.r<=c.l||q.t<=c.b||q.b>=c.t));
      if(c.balcony)decks++;
    }
    for(const bucket of builder.buckets.values())
      for(const field of ['pos','nrm','uv','col'])assert.ok(bucket[field].every(Number.isFinite));
    const doors=scene.children.find(o=>o.material?.name==='shopDoorArch');
    const m=doors.instanceMatrix.array;
    assert.equal(doors.count,2*flights.length);
    for(const {x,rise,toe} of flights){
      const U=dem.surfaceAt(...at(x,toe))+rise;
      assert.ok(grid.contains(...at(x,toe-.08)));
      assert.ok(!grid.contains(...at(x,toe+.16)));
      assert.ok(!grid.contains(...at(x+2.2,1.1)));
      const [X,Z]=at(x,.055);
      assert.ok(Array.from({length:doors.count},(_,i)=>i*16).some(k=>
        Math.hypot(m[k+12]-X,m[k+14]-Z,m[k+13]-U-1.18)<.001));
      for(const side of [-1,1]){
        const stack=cells.filter(c=>c.balcony&&Math.abs((c.l+c.r)/2-x-side*7.2)<.01);
        assert.equal(stack.length,6);
      }
      total++;
    }
  }
  assert.equal(total,11);
  assert.equal(decks,132);
});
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
  const entry=registration.tiles["t_"+tile+".srf.gz"];
  const cm=entry?gunzipSync(file("scan-registration/"+entry.key.slice(0,20)+".bin.gz")):null;
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k)-(cm?.readInt16LE(2*k)??0)/100,Z(k)-bz,data[rgb+k],data[rgb+k+size],data[rgb+k+2*size]);
}

test('SRF1: compare each rise in the same pass, and the two deep stacks per section',()=>{
  const walls=ids.map(id=>{
    const b=find(id),{court,uv}=frame(b);
    const flights=court.flights.map(d=>({...d,top:[],foot:[],hood:0,loggias:[Array(6).fill(0),Array(6).fill(0)]}));
    return {id,b,court,uv,flights};
  });
  const tiles=['-8_0','-8_1','-7_0','-7_1','-6_1','-6_2','-5_2'];
  for(const tile of tiles)scan(tile,(X,Y,Z,R,G,B)=>{
    for(const {uv,court:{L},flights,b} of walls){
      const [u,v]=uv(X,Z),h=Y-b.yg-.14;
      if(u<0||u>L||v< -2.7||v>3.64)continue;
      for(const f of flights){
        const delta=u-f.x;
        if(Math.abs(delta)<1.38&&h>3.5&&h<6.12){
          if(v>-.26&&v<.42)f.top.push(h);
          if(v>f.toe-.42&&v<f.toe+.29)f.foot.push(h);
        }
        if(Math.abs(delta)<2.48&&v>.68&&v<2.66&&h>7.44&&h<10&&R>G*1.14&&R>B*1.08)f.hood++;
        if(Math.abs(Math.abs(delta)-7.2)<1.18&&v< -1.32&&h>7&&h<22.5)
          f.loggias[delta<0?0:1][Math.min(5,Math.floor((h-7)/2.8))]++;
      }
    }
  });
  const median=v=>v.sort((a,b)=>a-b)[v.length>>1];
  for(const wall of walls)for(const f of wall.flights){
    const rise=median(f.top)-median(f.foot);
    const label=wall.id+' @ '+f.x.toFixed(2);
    assert.ok(f.top.length>=10&&f.foot.length>=10,label);
    assert.ok(Math.abs(rise-f.rise)<.15,label);
    assert.ok(f.hood>=25,label);
    for(const stack of f.loggias){
      assert.ok(stack.reduce((a,b)=>a+b)>=25,label);
      assert.ok(stack.filter(n=>n>=4).length>=3,label);
    }
  }
});
