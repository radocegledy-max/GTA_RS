import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {isJoin137} from '../src/engine/sobotkaJoin137.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6444);
assert.ok(isJoin137(b));
assert.ok(!isJoin137({...b,p:b.p.slice().reverse()}));
const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],caps=[],walls=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d,s,t,u,n,col){
    if(k==='plasterClean'&&[a,c,d].every(p=>p[1]>=top))walls.push([a,c,d]);
    if(k==='roofSoffit')caps.push([a,c,d]);
    if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
    assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
    assert.deepEqual(col,k==="roofFlatWhite"?[.974,1.130,1.187]:[1.04,1.136,1.411]);
    roof.push([a,c,d]);
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if(k==="roofSoffit")caps.push([a,c,d],[a,d,e]);
    if(k!=="plasterClean"||!col)return;
    const p=[a,c,d,e];
    if([.57,.87,.18,.17].includes(col[0])&&n[1]>.6){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      panels.push(p);
    }
  }
},{addPolygon(p){rings.push(p);}});
assert.equal(caps.length,24);
assert.equal(walls.length,4);
assert.equal(panels.length,7);
assert.equal(roof.length,16);
assert.deepEqual(rings,[b.p]);
// Every edge above the eave must meet exactly two faces.
const edges=new Map();
for(const tri of [...roof,...walls]){
  for(let i=0;i<3;i++){
    const a=tri[i],c=tri[(i+1)%3];
    if(Math.max(a[1],c[1])<=top+.110001)continue;
    const key=[a,c].map(q=>q.map(r=>r.toFixed(5)).join(',')).sort().join('/');
    edges.set(key,(edges.get(key)??0)+1);
  }
}
for(const [key,n] of edges)assert.equal(n,2,key);
const high=Math.max(...roof.flat().map(p=>p[1]));
assert.ok(panels.flat().every(p=>p[1]<high+.05));
console.log('Sobôtka #6444: two covers on four gables.');
if(process.argv.includes('--report'))console.log(JSON.stringify({top,p:b.p,e:b.rf.e,base:b.yg+.14,roof,panels,caps,high}));
