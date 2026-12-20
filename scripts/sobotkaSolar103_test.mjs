import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {flatDetail103} from '../src/engine/sobotkaSolar103.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const expected={6117:15,6267:22,6279:3,6313:18,6317:6,6372:4,6377:24};
const report=[];
for(const b of models) {
  const site=flatDetail103(b);
  assert.equal(!!site,!!expected[b.i],b.i);
  if(!site)continue;
  assert.ok(!flatDetail103({...b,p:b.p.map(([x,z])=>[x+12,z])}));
  assert.ok(!flatDetail103({...b,rf:{m:'hip'}}));
  const top=b.yg+.14+b.h,faces=[],rings=[],deck=[],caps=[];
  let glass=0,dividers=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addTri(k,a,c,d){
      if(k.toLowerCase().includes('roof'))deck.push(...[a,c,d].map(p=>p[1]-top));
    },
    addQuad(k,a,c,d,e,s,t,u,v,n,col){
      if(k==='trimWhite')caps.push(d[1]-top);
      if(k!=='plasterClean'||n[1]<.99||!col) return;
      const p=[a,c,d,e];
      assert.ok([...p,s,t,u,v,n,col].flat().every(Number.isFinite));
      if(col[0]===.37||col[0]===.83){
        assert.ok(p.every(q=>Math.abs(q[1]-top-.112)<.001));
        faces.push(p.map(([x,,z])=>[x,z]));
      } else if(col[0]===.024||col[0]===.06)glass++;
      else if(col[0]===.14)dividers++;
    }
  },{addPolygon(p){rings.push(p);}});
  assert.deepEqual(rings,[b.p]);
  assert.ok(deck.length&&deck.every(y=>Math.abs(y-.08)<.001));
  assert.ok(Math.abs(Math.max(...caps)-.42)<.001);
  assert.equal(faces.length,expected[b.i],b.i);
  assert.equal(glass,site.kind==='light'?0:faces.length);
  assert.equal(dividers,site.half?faces.length:0);
  report.push({id:b.i,p:b.p,site,faces});
}
assert.equal(report.length,7);
console.log('Sobôtka: seven flat roofs, 92 traced rectangles, original deck, height and collision ring preserved.');
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
