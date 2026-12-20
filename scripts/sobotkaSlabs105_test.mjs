import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {slabInfo105} from '../src/engine/sobotkaSlabs105.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const report=[];
for(const b of models) {
  const site=slabInfo105(b);
  assert.equal(!!site,[6059,6232,6244,6312].includes(b.i),b.i);
  if(!site)continue;
  assert.ok(!slabInfo105({...b,p:b.p.slice().reverse()}));
  assert.ok(!slabInfo105({...b,rf:{m:'hip'}}));
  const top=b.yg+.14+b.h,centres=[],rings=[];
  let plates=0,deck=0,sides=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addTri(k,a,c,d,s,t,u,n,col){
      if(k.toLowerCase().includes('roof')){
        assert.deepEqual(col.map(v=>Math.round(v*1000)),site.paint);
        assert.ok(Math.abs(a[1]-top-.08)<.001);
        deck++;
      }
      if(k!=='plasterClean'||Math.abs(a[1]-top-.248)>.001)return;
      assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
      assert.ok(n[1]>.99);
      assert.ok(Math.abs(c[1]-top-.248)<.001&&Math.abs(d[1]-top-.248)<.001);
      centres.push([a[0],a[2]]);
    },
    addQuad(k,a,c,d,e,s,t,u,v,n,col){
      if(k!=='plasterClean')return;
      if(n[1]>.99&&Math.abs(a[1]-top-.10)<.001)plates++;
      if(Math.abs(d[1]-top-.248)<.001&&Math.abs(a[1]-top-.08)<.001)sides++;
    }
  },{addPolygon(p){rings.push(p);}});
  assert.deepEqual(rings,[b.p]);
  assert.equal(plates,b.i===6244?0:6);
  assert.equal(centres.length,72);
  assert.equal(new Set(centres.map(String)).size,6);
  assert.equal(deck,2);
  assert.equal(sides,72);
  report.push({id:b.i,p:b.p,site,centres:centres.filter((_,k)=>k%12===0)});
}
assert.equal(report.length,4);
console.log('Sobôtka 92–99: four roof finishes, 24 fittings below parapet, unchanged deck, walls and collisions.');
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
