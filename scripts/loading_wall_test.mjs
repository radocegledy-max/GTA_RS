import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {drawLoadingWall,loadingSign} from '../src/engine/loadingWall.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),bu=read('rs-bu');
const atlas=read('rs-scan-facades');
addOutbuildings(all,raw,dem);
useMeasuredHeights(all,bu,atlas.facades,read('rs-height-estimates'));
const b=all.find(q=>q.i===4104);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const k of ['4104_3','4104_4'])assert(atlas.photoKeys.includes(k));
const sign=loadingSign(atlas);
assert.equal(sign.page,19);
assert(!loadingSign({...atlas,photoKeys:[]}));
const key='scanAtlas_19',base=b.yg+.14;
for(const i of [3,4]){
  const [x,z]=b.p[i],[u,v]=b.p[i+1],L=Math.hypot(u-x,v-z);
  const local=([a,h,c])=>[((a-x)*(u-x)+(c-z)*(v-z))/L,h-base,
    ((c-z)*(u-x)-(a-x)*(v-z))/L];
  let projected=0,signs=0,tiles=0;
  const builder={addQuad(k,A,B,C,D,uv0,uv1,uv2,uv3,n,color){
    const p=[A,B,C,D].map(local);
    assert(p.flat().every(Number.isFinite));
    const area=p.reduce((s,[x,y],j)=>{
      const [a,c]=p[(j+1)%4];return s+x*c-y*a;
    },0)/2;
    if(k===key){
      signs++;
      assert.deepEqual([uv0,uv1,uv2,uv3],[[sign.u,sign.v],[sign.r,sign.v],[sign.r,sign.t],[sign.u,sign.t]]);
      return;
    }
    projected+=area;
    if(i===4&&p[0][0]>31.85&&p[0][0]<35&&Math.abs(area-.61*.51)<.0001){
      tiles++;
      const col=Math.round((p[0][0]-31.90)/.61),row=Math.round(p[0][1]/.51);
      assert.equal(color[0]>.5,(row+col)%2===0);
    }
  }};
  assert(drawLoadingWall(b,i,builder,base,mats,atlas));
  assert.equal(tiles,i===4?30:0);
  assert.equal(signs,i===4?1:0);
  assert(Math.abs(projected-L*(b.h+2))<.001);
  console.log('4104_'+i,{tiles,signs,projected});
}
const builder=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,builder,new SpatialCollisionGrid(),atlas);
assert.equal(builder.buckets.get(key).idx.length,6);
assert.equal([...builder.buckets.keys()].filter(k=>k.startsWith('scanAtlas_')).length,1);
