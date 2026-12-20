import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareBlockRoofs,renderBlockRoof} from '../src/engine/blockRoofs.js';
import {BucketBuilder} from '../src/engine/city.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {blockInfo} from '../src/engine/blockLayout.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,new DemField(read('rimavska-sobota-dem')));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
prepareBlockRoofs(models);
const selected=models.filter(b=>b.blockRoof);

test('Only reviewed flat blocks are affected and special profiles retain priority',()=>{
  assert.deepEqual(selected.map(b=>b.i).sort((a,b)=>a-b),[
    602,850,853,854,855,856,857,927,928,929,930,931,932,933,935,936,945,1276,1277,
    2358,2361,2374,2376,2380,2794,3330,4045,
  ]);
  assert.equal(selected.reduce((n,b)=>n+b.blockRoof.rooms.length,0),102);
  const once=structuredClone(selected);
  prepareBlockRoofs(selected);
  assert.deepEqual(selected,once);
  for(const b of selected){
    assert.equal(b.estimate.source,'scan');
    assert.equal(b.estimate.h,b.h);
    assert.equal(b.blockHeight,b.h);
    assert.equal(b.calibrated,false);
    if([850,853,854,855,856,927,928,929,930,931,932,933,935,936,1276,1277].includes(b.i))
      assert.equal(blockInfo(b).floors,8);
  }
  for(const patch of [{series:{}},{surveyRidge:30},{rf:{m:'hip'}},{zbgis:true}]){
    const b={...selected[0],...patch,blockRoof:null};
    prepareBlockRoofs([b]);
    assert.equal(b.blockRoof,null);
  }
});

function inside(p,x,z){
  let n=0;
  for(const [i,[a,c]] of p.entries()){
    const [u,v]=p[(i+1)%p.length];
    if((c>z)!==(v>z)&&x<a+(u-a)*(z-c)/(v-c))n++;
  }
  return n%2===1;
}

test('Room footprints and coping are supported by the main roof at the measured level',()=>{
  for(const b of selected){
    const builder=new BucketBuilder();
    const base=b.yg+.14;
    renderBlockRoof(b,builder,base);
    const {rooms,rise}=b.blockRoof;
    if(!rooms.length){
      assert.equal(b.i,929);
      assert.equal(builder.buckets.size,0);
      continue;
    }
    const roof=builder.buckets.get('roofFlatWhite');
    assert.equal(roof.pos.length,rooms.length*18);
    for(const [mat,bucket] of builder.buckets){
      assert.ok(['plasterClean','roofFlatWhite','anthraciteMetal'].includes(mat));
      assert.ok(bucket.pos.every(Number.isFinite));
      for(let j=0;j<bucket.pos.length;j+=3){
        const [x,y,z]=bucket.pos.slice(j,j+3);
        assert.ok(inside(b.p,x,z),'unsupported room on '+b.i);
        assert.ok(y>=base+b.h+.08-1e-8);
        if(mat==='roofFlatWhite')assert.ok(Math.abs(y-(base+b.h+.42+rise))<1e-8);
      }
    }
  }
});

test('Ground corrections preserve the absolute scan and the eave editor carries the core',()=>{
  for(const original of selected.filter(b=>[1276,1277].includes(b.i))){
    const b={...original,yg:original.yg+2};
    prepareBlockRoofs([b]);
    assert.ok(Math.abs(b.h-original.h+2)<1e-8);
    const crest=()=>{
      const builder=new BucketBuilder();
      renderBlockRoof(b,builder,b.yg+.14);
      return builder.buckets.get('roofFlatWhite').pos[1];
    };
    const h=crest();
    assert.ok(Math.abs(h-(b.i===1276?26.61:26.52))<.0051);
    b.h+=1.36;
    assert.ok(Math.abs(crest()-h-1.36)<1e-8);
  }
});

test('Pitched roofs have the surveyed crest and retain the street footprint',()=>{
  for(const [id,crest,levels] of [[944,21.22,6],[2321,17.51,4]]){
    const b=models.find(m=>m.i===id);
    assert.equal(b.rf.m,'hip');
    assert.equal(b.rf.e,b.p);
    assert.equal(b.surveyRidge,crest);
    assert.equal(blockInfo(b).floors,levels);
    assert.ok(Math.abs(b.h+b.rise-crest)<1e-8);
  }
});

test('Dobšinského 40/42 retains the BU wall below a separate, inset top storey',()=>{
  const b=models.find(m=>m.i===2377),base=b.yg+.14,builder=new BucketBuilder();
  assert.equal(b.blockRoof,undefined);
  assert.equal(blockInfo(b).floors,8);
  assert.equal(blockInfo(b).sill,3.22);
  assert.equal(b.h,25.23);
  renderBlockRoof(b,builder,base);
  const {pos}=builder.buckets.get('roofFlatWhite');
  assert.ok(pos.length>=18*10);
  for(const {pos,nrm} of builder.buckets.values()){
    assert.ok(pos.every(Number.isFinite)&&nrm.every(Number.isFinite));
    for(let i=0;i<pos.length;i+=3){
      assert.ok(inside(b.p,pos[i],pos[i+2]));
      assert.ok(pos[i+1]>=base+b.h-.001&&pos[i+1]<=base+29.181);
    }
  }
  for(let i=1;i<pos.length;i+=3)assert.ok(Math.abs(pos[i]-base-29.18)<.001);
  assert.equal(builder.buckets.get('winGlassModern').pos.length,7*18);
});

test('Five Malohontská sections share six levels beneath outward burgundy flashing',()=>{
  for(const [id,crest] of [[2229,20.56],[2230,20.93],[2231,20.58],[2232,21.18],[2233,21.05]]){
    const b=models.find(m=>m.i===id);
    const builder=new BucketBuilder();
    const base=b.yg+.14;
    renderBlockRoof(b,builder,base);
    assert.equal(blockInfo(b).floors,6);
    assert.equal(b.rf.m,'flat');
    const {pos,nrm}=builder.buckets.get('burgundyRoof');
    assert.ok(pos.every(Number.isFinite)&&nrm.every(Number.isFinite));
    const heights=pos.filter((_,k)=>k%3===1);
    assert.ok(Math.abs(Math.max(...heights)-base-crest)<1e-7);
    assert.ok(Math.abs(Math.min(...heights)-base-b.h)<1e-7);
    assert.ok(pos.length>=6*18*4);
  }
});
