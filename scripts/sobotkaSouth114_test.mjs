import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {isSouth114} from '../src/engine/sobotkaSouth114.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6226);
assert.ok(isSouth114(b));
assert.ok(!isSouth114({...b,p:b.p.slice().reverse()}));
const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],ends=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d,s,t,u,n,col){
    if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
    assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
    assert.deepEqual(col,[2.474,2.616,2.048]);
    roof.push([a,c,d]);
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if(k!=='plasterClean'||!col)return;
    const p=[a,c,d,e];
    if([.105,.71,.20,.87].includes(col[0])&&n[1]>.6){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      (col[0]===.71?ends:panels).push(p);
    }
  }
},{addPolygon(p){rings.push(p);}});
assert.equal(ends.length,14);
assert.equal(panels.length,16);
assert.equal(roof.length,38);
assert.deepEqual(rings,[b.p]);
const high=Math.max(...roof.flat().map(p=>p[1]));
assert.ok(panels.flat().every(p=>p[1]<high));
assert.ok(ends.flat().every(p=>p[1]<=high+.001));
console.log('Sobôtka #6226: south slope, stepped grid and original collision polygon.');
if(process.argv.includes('--report'))console.log(JSON.stringify({top,p:b.p,e:b.rf.e,base:b.yg+.14,roof,panels,ends}));
