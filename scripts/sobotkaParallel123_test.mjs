import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {parallel123} from '../src/engine/sobotkaParallel123.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const result=[];
for(const i of [6091,6167]){
  const b=models.find(q=>q.i===i),plan=parallel123(b);
  assert.ok(plan);
  assert.ok(!parallel123({...b,p:b.p.slice().reverse()}));
  assert.ok(!parallel123({...b,west:'other'}));
  const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],caps=[],walls=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addTri(k,a,c,d,s,t,u,n,col){
      if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
      assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
      assert.deepEqual(col,plan.paint.map(x=>x/1000));
      roof.push([a,c,d]);
    },
    addQuad(k,a,c,d,e,s,t,u,v,n,col){
      const p=[a,c,d,e];
      if(!col||!p.every(q=>q[1]>=top-.00001))return;
      if(k==='anthraciteMetal')caps.push(p);
      if(k!=='plasterClean')return;
      assert.ok([a,c,d,e,s,t,u,v,n,col].flat().every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      if(n[1]>.6)panels.push(p);
      else walls.push(p);
    }
  },{addPolygon(p){rings.push(p);}});
  assert.equal(caps.length,b.p.length+2);
  assert.equal(walls.length,caps.length);
  assert.equal(panels.length,i===6091?7:11);
  assert.equal(roof.length,b.p.length);
  assert.deepEqual(rings,[b.p]);
  const edges=new Map();
  for(const tri of [...roof,...walls,...caps]){
    for(let i=0;i<tri.length;i++){
      const a=tri[i],c=tri[(i+1)%tri.length];
      if(Math.max(a[1],c[1])<=top+.00001)continue;
      const key=[a,c].map(q=>q.map(r=>r.toFixed(5)).join(',')).sort().join('/');
      edges.set(key,(edges.get(key)??0)+1);
    }
  }
  for(const [key,n] of edges)assert.equal(n,2,key);
  const high=Math.max(...roof.flat().map(p=>p[1]));
  assert.ok(Math.abs(high-top-3.2)<1e-6);
  assert.ok(panels.flat().every(p=>p[1]<high));
  result.push({i,top,p:b.p,e:b.rf.e,roof,panels,high});
}
console.log('Sobôtka #6091 and #6167: two gables, staggered strips, two distinct colours and roof fields.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
