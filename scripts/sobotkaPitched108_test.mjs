import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {pitchedInfo108} from '../src/engine/sobotkaPitched108.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const result=[];
for(const [id,count] of [[6198,60],[6176,2]]){
  const b=models.find(q=>q.i===id),fit=pitchedInfo108(b);
  assert.ok(fit);
  assert.ok(!pitchedInfo108({...b,rf:{...b.rf,e:b.rf.e.slice().reverse()}}));
  const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],frames=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addTri(k,a,c,d,s,t,u,n,col){
      if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
      assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
      assert.deepEqual(col,fit.paint.map(c=>c/1000));
      roof.push([a,c,d]);
    },
    addQuad(k,a,c,d,e,s,t,u,v,n,col){
      if(k!=='plasterClean'||!col||n[1]<.8)return;
      if(col[0]!==.024&&col[0]!==.36)return;
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      for(const q of [c,d,e])assert.ok(Math.abs(q.reduce((sum,v,j)=>sum+n[j]*(v-a[j]),0))<1e-6);
      (col[0]===.024?panels:frames).push([a,c,d,e]);
    }
  },{addPolygon(p){rings.push(p);}});
  assert.equal(panels.length,count);
  assert.equal(frames.length,count);
  assert.deepEqual(rings,[b.p]);
  const high=Math.max(...roof.flat().map(p=>p[1]));
  assert.ok(frames.flat().every(p=>p[1]<high));
  result.push({id,top,e:b.rf.e,roof,panels,frames});
}
console.log('Sobôtka #6198 and #6176: 62 dark fields on three slopes, both roof colours and unchanged collisions.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
