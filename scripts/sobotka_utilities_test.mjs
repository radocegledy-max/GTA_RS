import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder} from '../src/engine/city.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=[], survey=read('rs-bu');
addSobotka(models,read('rimavska-sobota-osm').buildings,dem);
const cases=[[6186,'service',2],[6309,'barrel',5],[6433,'tank',3],[6481,'row'],[6511,'ring']];
const original=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,survey,{});
const first=new Map(models.map(b=>[b.i,b.h]));
useMeasuredHeights(models,survey,{});
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
for (const [id,shape,measured] of cases) {
  const b=models.find(m=>m.i===id);
  assert.equal(b.sobotkaUtility,shape);
  assert.equal(b.h,first.get(id));
  assert.deepEqual(b.p,original.get(id));
  assert.ok(!['house','garage'].includes(b.c));
  assert.equal(!!b.calibrated,!!measured);
  if (!measured) assert.ok(!b.zbgis && !b.estimate);
  const builder=new BucketBuilder(),colliders=[];
  const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon:p=>colliders.push(p)});
  assert.deepEqual(colliders,[b.p]);
  assert.ok(!group.children.some(mesh=>mesh.isInstancedMesh && mesh.count),'no gates or windows on '+id);
  const top=b.yg+.14+b.h+b.rise;
  let maxY=-Infinity, area=0, caps=0, slopes=0, covered=0, awning=0;
  for (const [key,bucket] of builder.buckets) {
    assert.ok(!/gate|window|glass/i.test(key));
    assert.ok([bucket.pos,bucket.nrm,bucket.uv,bucket.col].every(arr=>arr.every(Number.isFinite)));
    const p=bucket.pos;
    for (let i=0;i<p.length;i+=9) {
      maxY=Math.max(maxY,p[i+1],p[i+4],p[i+7]);
      if(shape==='barrel' && bucket.nrm[i+1]>.5){
        const footprint=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+6]-p[i])*(p[i+5]-p[i+2]))*.5;
        if(key==='pavilionRoof')awning+=footprint;
        else if(bucket.nrm[i+1]<1){ slopes++; covered+=footprint; }
      }
      if (p[i+1]!==top || p[i+4]!==top || p[i+7]!==top) continue;
      area+=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+6]-p[i])*(p[i+5]-p[i+2]))*.5;
      caps++;
    }
  }
  assert.equal(maxY,top);
  if(measured)assert.ok(Math.abs(maxY-b.y0-.14-measured)<.01);
  if(shape==='barrel'){
    assert.equal(slopes,32);
    assert.ok(covered>298 && covered<299);
    assert.ok(awning>6.9 && awning<7.1);
    assert.equal(area,0);
  } else if(shape==='ring')assert.ok(area>10 && area<15,'thin rim, open centre');
  else if(shape==='row')assert.ok(area>23 && area<27 && caps===3*32,'three distinct tank covers');
  else assert.ok(area>19 && area<26,'rectangular cover');
  console.log(id,shape,'top area',area.toFixed(2),measured?'ZBGIS':'model');
}
