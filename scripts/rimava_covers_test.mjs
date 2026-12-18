import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder} from '../src/engine/city.js';
import {rimavaShell} from '../src/engine/rimavaAccess.js';
import {renderRimavaRoof2350} from '../src/engine/rimavaCovers.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(_,name)=>({name})});
const close=(a,b)=>Math.abs(a-b)<.001;
const b=models.find(q=>q.i===2350),shell=rimavaShell(b);

test('1065 grey hips have twelve folds and keep the existing roof survey bounds',()=>{
  const base=b.yg+.14;
  for(const delta of [0,.5]){
    const builder=new BucketBuilder();
    assert.equal(renderRimavaRoof2350({...shell,h:shell.h+delta},builder,base),true);
    const {pos,nrm,uv}=builder.buckets.get('anthraciteMetal');
    assert.ok([...pos,...nrm,...uv].every(Number.isFinite));
    const heights=pos.filter((_,k)=>k%3===1);
    assert.ok(close(Math.max(...heights),24.97+delta));
    for(const {x,z} of b.series.rooms){
      assert.ok(heights.some((y,j)=>close(y,24.97+delta)&&Math.hypot(pos[j*3]-x,pos[j*3+2]-z)<3.15));
    }
  }
  for(const id of [2309,2310])
    assert.equal(renderRimavaRoof2350(rimavaShell(models.find(q=>q.i===id)),null,null),false);
});

test('12 level and 12 sloping covers follow the approaches without extra collision polygons',()=>{
  const builder=new BucketBuilder(),obstacles=[];
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){obstacles.push(p)}},atlas);
  assert.equal(obstacles.length,25);
  for(const [j,{x,z,tx,tz,courtyard}] of shell.rimavaFlights.entries()){
    const [x0,z0]=obstacles[j+1][1];
    const foot=(x0-x)*-tz+(z0-z)*tx-.02;
    const ground=dem.surfaceAt(x-foot*tz,z+foot*tx);
    const {pos,nrm}=builder.buckets.get(courtyard?'glassCurtain':'pavilionRoof');
    let near=false,far=false;
    for(let k=0;k<pos.length;k+=3){
      const u=(pos[k]-x)*tx+(pos[k+2]-z)*tz;
      if(Math.abs(u)>1.65||nrm[k+1]<.5)continue;
      const d=(pos[k]-x)*-tz+(pos[k+2]-z)*tx;
      const h=pos[k+1]-ground;
      near ||= close(d,courtyard?1.11:.91)&&close(h,courtyard?4.4:3.43);
      far ||= close(d,courtyard?3.93:2.31)&&close(h,courtyard?2.74:3.43);
    }
    assert.ok(near&&far,'cover '+j);
  }
});
