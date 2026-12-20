import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {coverSource104,roofCovers104} from '../src/engine/sobotkaCovers104.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const expected=[6275,6277,6373,6417,6418,6430,6451];
const report=[];
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return s+(x-p[0][0])*(v-p[0][1])-(z-p[0][1])*(u-p[0][0]);
},0))*.5;
for(const b of models) {
  const site=coverSource104(b);
  assert.equal(!!site,expected.includes(b.i),b.i);
  if(!site)continue;
  assert.ok(!coverSource104({...b,p:b.p.slice().reverse()}));
  assert.ok(!coverSource104({...b,rf:{m:'hip'}}));
  const top=b.yg+.14+b.h,faces=[],rings=[];
  const regions=roofCovers104(b);
  assert.equal(regions.length,b.i===6373?3:2);
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(){},
    addTri(k,a,c,d,s,t,u,n,col){
      if(!k.toLowerCase().includes('roof'))return;
      assert.ok([a,c,d,s,t,u,col].flat().every(Number.isFinite));
      assert.ok([a,c,d].every(p=>Math.abs(p[1]-top-.08)<.001));
      const rgb=col.map(v=>Math.round(v*1000));
      faces.push([[a,c,d].map(([x,,z])=>[x,z]),rgb]);
    }
  },{addPolygon(p){rings.push(p);}});
  assert.deepEqual(rings,[b.p]);
  for(const [p,color] of regions){
    const same=faces.filter(([,rgb])=>color.every((v,k)=>v===rgb[k]));
    assert.ok(area(p)>5&&Math.abs(same.reduce((s,[q])=>s+area(q),0)-area(p))<.001);
  }
  assert.ok(Math.abs(faces.reduce((s,[q])=>s+area(q),0)-area(b.p))<.001);
  report.push({id:b.i,p:b.p,site,regions,faces});
}
assert.equal(report.length,expected.length);
console.log('Sobôtka: seven roofs, 15 zones, unchanged cap area, elevation and collision rings.');
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
