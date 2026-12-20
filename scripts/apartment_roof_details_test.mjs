import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {renderApartmentRoofDetails} from '../src/engine/apartmentRoofDetails.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,new DemField(read('rimavska-sobota-dem')));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));

const tops={2383:10.16,2229:22.69,2230:22.83,2231:22.72,2232:23.21,2233:23.02,
  607:20.86,2542:21.27,4605:17.45,4347:14.40,4707:12.78};
function render(b){
  const structure=new BucketBuilder(),aerial=new BucketBuilder();
  let active=structure;
  const builder={antennaPass(on){active=on?aerial:structure;},
    addTri(...args){active.addTri(...args);},addQuad(...args){active.addQuad(...args);}};
  const base=b.yg+.14;
  renderApartmentRoofDetails(b,builder,base);
  assert.equal(active,structure);
  function checkedHeight(part){
    const heights=[];
    for(const {pos,nrm,uv} of part.buckets.values()){
      assert.ok([...pos,...nrm,...uv].every(Number.isFinite));
      assert.equal(pos.length,nrm.length);
      assert.equal(uv.length*3,pos.length*2);
      for(let k=1;k<pos.length;k+=3)heights.push(pos[k]-base);
    }
    if(!heights.length)return null;
    assert.ok(Math.min(...heights)>=b.h);
    return Math.max(...heights);
  }
  return [checkedHeight(structure),checkedHeight(aerial)];
}
test('Roof details respect the measured walls, street datum and aerial distinction',()=>{
  let count=0;
  for(const b of models){
    const [cap,antenna]=render(b);
    if(!(b.i in tops)){
      assert.equal(cap,null,String(b.i));
      continue;
    }
    count++;
    assert.ok(Math.abs(cap-tops[b.i])<.001,b.i+' roof '+cap);
    if(b.i===4347)assert.ok(Math.abs(antenna-20.75)<.001);
    else if(b.i===2383)assert.ok(Math.abs(antenna-12.99)<.001);
    else assert.equal(antenna,null);
    assert.ok(Math.abs(render({...b,h:b.h+.75})[0]-cap-.75)<.001);
    assert.deepEqual(render({...b,rf:{m:'hip'}}),[null,null]);
  }
  assert.equal(count,Object.keys(tops).length);
});
