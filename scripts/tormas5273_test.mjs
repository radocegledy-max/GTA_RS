import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(all,raw,dem);
const models=all.filter(b=>b.i===5273);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0)/2);
const close=(actual,want)=>assert.ok(Math.abs(actual-want)<.01,actual+' vs '+want);
const b=models[0];
const builder=new BucketBuilder(),colliders=[],ceilings=[];
buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){colliders.push(p)},addCeiling(p,y){ceilings.push([p,y])},addOrientedBox(){}});
assert.equal(b.zbgis,'83746704-0C3B-4B11-9CC1-E14FF1C443E0');
assert.equal(b.estimate.source,'scan');
assert.deepEqual(raw[5273].p,b.p);
close(area(b.buFootprint),439.14);
close(area(raw[5273].buFootprint),439.14);
close(area(b.p),607.83);
close(b.surveyRidge+b.yg+.14,27.49);
assert.equal(colliders.length,2);
assert.deepEqual(colliders[0],b.p);
close(area(colliders[1]),.076);
assert.equal(ceilings.length,2);
for(const [p,y]of ceilings){
  for(const q of p)assert.ok(y-dem.heightAt(...q)>3.1);
}
const {pos,nrm}=builder.buckets.get('plasterClean');
assert.ok(pos.every(Number.isFinite));
let covered=0,annex=0,main=0;
for(let i=0;i<pos.length;i+=9){
  if(nrm[i+1]<.5)continue;
  const top=Math.max(pos[i+1],pos[i+4],pos[i+7]);
  const triangle=[i,i+3,i+6].map(k=>[pos[k],pos[k+2]]);
  if(top>=25.5){
    covered+=area(triangle);
    if(top>26)annex=Math.max(annex,top);
    else main=Math.max(main,top);
  }
}
close(covered,area(b.p));
close(main,25.51);
close(annex,27.49);
const lot=builder.buckets.get('parkingLot');
assert.ok(lot?.idx.length>60);
for(let i=0;i<lot.pos.length;i+=3){
  const [x,y,z]=lot.pos.slice(i,i+3);
  assert.ok(Math.abs(y-dem.heightAt(x,z)-.036)<.019);
}
console.log('Tormáš 3730 · both roof sections, extended outline, two open canopies and paved approaches.');
