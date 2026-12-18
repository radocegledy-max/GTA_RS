import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {SpatialCollisionGrid, BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const near=(x,z,label)=>assert.ok(Math.abs(x-z)<.00001,label+' '+x+' vs '+z);
import {civicEquipment56} from '../src/engine/civicEquipment56.js';

function contains([x,,z],p){
  let inside=false;
  for(let i=0;i<p.length;i++){
    const [a,c]=p[i],[d,e]=p[(i+1)%p.length];
    if((z>c)!==(z>e)&&x<a+(d-a)*(z-c)/(e-c))inside=!inside;
  }
  return inside;
}

for(const id of [2774,3668]){
  const b=models.find(q=>q.i===id),top=b.yg+.14+b.h;
  let antenna=false;
  const faces=[];
  const capture={
    antennaPass(value){antenna=value;},
    addQuad(key,a,c,d,e,t1,t2,t3,t4,n,rgb){
      const p=[a,c,d,e];
      assert.ok(p.every(q=>q.every(Number.isFinite)&&contains(q,b.p)&&q[1]>=top+.0799));
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      const v=y.sub(x).cross(z.sub(x));
      assert.ok(v.length()>.0001);
      near(Math.abs(v.normalize().dot(new THREE.Vector3(...n))),1,id);
      faces.push({key,p,rgb,antenna});
    }
  };
  civicEquipment56({...b,airborneRoof:true},capture,top);
  civicEquipment56({...b,p:b.p.slice(1)},capture,top);
  civicEquipment56({...b,rf:{m:'mansard'}},capture,top);
  assert.equal(faces.length,0);
  civicEquipment56(b,capture,top);
  assert.equal(antenna,false);
  const max=list=>Math.max(...list.flatMap(f=>f.p.map(p=>p[1]-top)));
  if(id===2774){
    assert.equal(faces.filter(q=>q.antenna).length,6);
    near(max(faces.filter(q=>!q.antenna)),2.55,id);
    near(max(faces),5.54,id);
  }else{
    const cells=faces.filter(q=>q.rgb?.[0]===.045);
    assert.deepEqual(cells.length,54);
    const runs=[];
    for(const f of cells){
      const last=runs.at(-1),v=f.p[0];
      if(!last||Math.hypot(v[0]-last.right[0],v[2]-last.right[2])>1)runs.push({n:0});
      runs.at(-1).right=f.p[1];
      runs.at(-1).n++;
    }
    assert.deepEqual(runs.map(q=>q.n),[8,18,8,12,8]);
    near(max(faces),.23+.315*1.11/1.16,id);
  }
  const bucket=new BucketBuilder();
  buildLoD3Buildings([b],dem,mats,bucket,new SpatialCollisionGrid(),survey);
  for(const {key,p} of faces){
    const pts=bucket.buckets.get(key).pos;
    for(const [x,y,z] of p){
      assert.ok(pts.some((a,i)=>i%3===0&&a===x&&pts[i+1]===y&&pts[i+2]===z));
    }
  }
}
console.log('RS_2774 roof housing and RS_3668 five panel rows present in LoD3');
