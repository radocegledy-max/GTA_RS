import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {preparePair115} from '../src/engine/sobotkaPair115.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const result=[];
for(const [id,count] of [[6465,36],[6467,10]]){
  const b=models.find(q=>q.i===id),fit={paint:[580,786,856]};
  assert.ok(b.sobotkaPair115);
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
      if(col[0]!==.030&&col[0]!==.66)return;
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      for(const q of [c,d,e])assert.ok(Math.abs(q.reduce((sum,v,j)=>sum+n[j]*(v-a[j]),0))<1e-6);
      (col[0]===.030?panels:frames).push([a,c,d,e]);
    }
  },{addPolygon(p){rings.push(p);}});
  assert.equal(panels.length,count);
  assert.equal(frames.length,count);
  assert.deepEqual(rings,[b.p]);
  const high=Math.max(...roof.flat().map(p=>p[1]));
  assert.ok(frames.flat().every(p=>p[1]<high));
  result.push({id,top,e:b.rf.e,roof,panels,frames});
}
assert.ok(Math.abs(result[0].top-result[1].top)<1e-6);
const other=new Set(result[1].roof.flat().map(p=>p.map(x=>x.toFixed(5)).join(',')));
const common=new Set(result[0].roof.flat().map(p=>p.map(x=>x.toFixed(5)).join(',')).filter(p=>other.has(p)));
assert.equal(common.size,5);
const test=models.filter(b=>[6465,6467].includes(b.i)).map(b=>({...b,sobotkaPair115:false}));
test[0].calibrated=true;
preparePair115(test);
assert.ok(test.every(b=>!b.sobotkaPair115));
console.log('Sobôtka #6465 and #6467: 46 fields on a continuous south slope, distinct collision polygons.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));
