import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {isTwin119} from '../src/engine/sobotkaTwin119.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6249);
assert.ok(isTwin119(b));
assert.ok(!isTwin119({...b,p:b.p.slice().reverse()}));
const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],frames=[],caps=[],walls=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d,s,t,u,n,col){
    if(k==='plasterClean'&&[a,c,d].every(p=>p[1]>=top))walls.push([a,c,d]);
    if(k==='plasterClean'&&Math.abs(a[1]-c[1])<.001&&[a,c,d].every(p=>p[1]>top+.25))caps.push([a,c,d]);
    if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
    assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
    assert.deepEqual(col,[.631,1.544,2.187]);
    const x=c.map((t,i)=>t-a[i]),z=d.map((t,i)=>t-a[i]);
    const cross=[x[1]*z[2]-x[2]*z[1],x[2]*z[0]-x[0]*z[2],x[0]*z[1]-x[1]*z[0]];
    assert.ok(Math.abs(cross[1])/Math.hypot(...cross)>.49);
    roof.push([a,c,d]);
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if(k!=='plasterClean'||!col)return;
    const p=[a,c,d,e];
    if([.245,.088,.43,.82].includes(col[0])&&n[1]>.6){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      ([.43,.82].includes(col[0])?frames:panels).push(p);
    }
  }
},{addPolygon(p){rings.push(p);}});
assert.equal(caps.length,1);
assert.equal(panels.length,4);
assert.equal(frames.length,3);
assert.equal(roof.length,41);
assert.deepEqual(rings,[b.p]);
// Every edge above the eave must meet exactly two faces.
const edges=new Map();
for(const tri of [...roof,...walls]){
  for(let i=0;i<3;i++){
    const a=tri[i],c=tri[(i+1)%3];
    if(Math.max(a[1],c[1])<=top+.11001)continue;
    const key=[a,c].map(q=>q.map(r=>r.toFixed(5)).join(',')).sort().join('/');
    edges.set(key,(edges.get(key)??0)+1);
  }
}
for(const [key,n] of edges)assert.equal(n,2,key);
const high=Math.max(...roof.flat().map(p=>p[1]));
assert.ok(panels.flat().every(p=>p[1]<high));
console.log('Sobôtka #6249: transverse ridge, dormer and four fields.');
if(process.argv.includes('--report'))console.log(JSON.stringify({top,p:b.p,e:b.rf.e,base:b.yg+.14,roof,panels,frames,caps,high}));
