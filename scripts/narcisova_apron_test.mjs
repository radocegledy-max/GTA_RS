import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {rebaseNarcisova} from '../src/engine/narcisovaGround.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const ids=[5260,5267,5273];
const models=read('rs-buildings-3d').filter(b=>ids.includes(b.i));
const dem=new DemField(read('rimavska-sobota-dem'));
rebaseNarcisova(models,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.equal(models.length,3);
let count=0;
for(const b of models){
  const builder=new BucketBuilder();
  buildLoD3Buildings([b],dem,{},builder,{addPolygon(){},addOrientedBox(){}});
  const lot=builder.buckets.get(b.i===5273?'parkingLot':'sidewalk');
  assert.ok(lot&&lot.idx.length>60,b.i);
  const p=lot.pos;
  for(let i=0;i<p.length;i+=9){
    for(let j=0;j<=10;j++)for(let k=0;k<=10-j;k++){
      const [x,y,z]=[0,1,2].map(n=>(p[i+n]*(10-j-k)+p[i+n+3]*j+p[i+n+6]*k)/10);
      const gap=y-dem.heightAt(x,z);
      assert.ok(gap>=.03&&gap<=.055,b.i+' pavement above terrain '+gap);
      count++;
    }
  }
}
console.log('Narcisová · '+count+' samples on three paved approaches within 30–55 mm of terrain.');
