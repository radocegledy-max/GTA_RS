import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {prepareHTowers,renderHTower} from '../src/engine/hTowers.js';
import {blockEntrance,blockInfo,apartmentLayout} from '../src/engine/blockLayout.js';
import {blindEdges} from '../src/engine/blockFootprint.js';
import {BucketBuilder} from '../src/engine/city.js';

const models=JSON.parse(readFileSync(new URL('../public/data/rs-buildings-3d.json',import.meta.url)));
const original=structuredClone(models);
prepareHTowers(models);
const towers=models.filter(b=>b.series?.hTower);

test('Only the nine surveyed Malohontská towers get the shared profile, retaining original plans',()=>{
  assert.deepEqual(towers.map(b=>b.i).sort((a,b)=>a-b),[1205,1206,2199,2200,2317,2318,2319,2320,4044]);
  for(const [j,b] of models.entries()){
    if(!b.series)assert.deepEqual(b,original[j]);
    else {
      assert.deepEqual(b.p,original[j].p);
      assert.equal(b.estimate.source,'scan');
      assert.equal(b.estimate.h,b.h);
      assert.equal(b.calibrated,false);
    }
  }
  assert.equal(new Set(towers.map(b=>JSON.stringify(b.series.hTower.accent))).size,9);
  const once=structuredClone(towers);
  prepareHTowers(towers);
  assert.deepEqual(towers,once);
});

test('All nine profiles fit thirteen levels, two recessed loggias and an opaque central shaft',()=>{
  for(const b of towers){
    const {edges,floors,pitch,sill,entrance,hTower}=b.series;
    const edge=d=>(hTower.start+d)%24;
    const info=blockInfo(b);
    assert.equal(info.pitch,pitch);
    assert.equal(info.sill,sill);
    assert.equal(blockEntrance(b,null,()=>0).edge,entrance.edge);
    for(let i=0;i<24;i++){
      const cells=apartmentLayout(b,i,()=>0);
      assert.equal(cells.length,edges[i].windows.length*floors,b.i+' / '+i);
      assert.equal(cells.filter(q=>q.balcony).length,edges[i].balconies.length*12);
    }
    assert.equal(floors,13);
    assert.ok(sill+(floors-1)*pitch+1.53<b.h-.16);
    assert.ok(entrance.confirmed && entrance.edge===edge(7) && entrance.x>1.7);
    for(const d of [6,7,8]){
      assert.ok(blindEdges(b).has(edge(d)));
      assert.equal(edges[edge(d)].windows.length,0);
    }
    for(const d of [5,9])assert.deepEqual(edges[edge(d)].balconies,[0]);
    for(const d of [2,12])assert.deepEqual(edges[edge(d)].balconies,[0,3]);
    for(let i=0;i<24;i++){
      const [x,z]=b.p[i],[u,v]=b.p[(i+1)%24],length=Math.hypot(u-x,v-z);
      const {windows,balconies}=edges[i];
      let right=0;
      for(const [j,[centre,width]] of windows.entries()){
        const half=balconies.includes(j)?Math.min((width+.68)/2,centre-.085,length-centre-.085):width/2;
        assert.ok(centre-half>right && centre+half<length);
        right=centre+half;
      }
    }
  }
});

test('Upper structures are distinct from the main roof with no off-plan overhang or paint crossing a window',()=>{
  for(const b of towers){
    const builder=new BucketBuilder();
    const base=b.yg+.14;
    renderHTower(b,builder,base);
    const top=base+b.h+b.series.hTower.rise;
    const roof=builder.buckets.get('roofFlatWhite');
    assert.ok(b.h+.42>36 && b.h+.42<38 && top-base>39 && top-base<41);
    for(const [key,bucket] of builder.buckets){
      assert.ok(['plasterClean','anthraciteMetal','roofFlatWhite'].includes(key));
      assert.ok(bucket.pos.every(Number.isFinite));
    }
    const p=b.p,inside=(x,z)=>{
      let n=0;
      for(const [i,[a,c]] of p.entries()){
        const [u,v]=p[(i+1)%p.length];
        if((c>z)!==(v>z) && x<a+(u-a)*(z-c)/(v-c))n++;
      }
      return n%2===1;
    };
    for(let i=0;i<roof.pos.length;i+=3){
      assert.ok(Math.abs(roof.pos[i+1]-top)<1e-8);
      assert.ok(inside(roof.pos[i],roof.pos[i+2]),'roof outside plan '+b.i);
    }
    const wall=builder.buckets.get('plasterClean');
    for(let j=0;j<wall.pos.length;j+=3){
      const [x,y,z]=wall.pos.slice(j,j+3);
      if(y>=base+b.h)continue;
      for(const [i,[a,c]] of p.entries()){
        const [u,v]=p[(i+1)%p.length];
        const len=Math.hypot(u-a,v-c),t=(u-a)/len,s=(v-c)/len;
        const along=(x-a)*t+(z-c)*s,across=(z-c)*t-(x-a)*s;
        if(Math.abs(across)>.04)continue;
        const {windows,balconies}=b.series.edges[i];
        for(const [k,[center,width]] of windows.entries()){
          const margin=balconies.includes(k)?.34:.06;
          assert.ok(Math.abs(center-along)>width*.5+margin,'paint over glazing '+b.i+' / '+i);
        }
      }
    }
  }
});
