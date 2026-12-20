import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addNarcisovaSolar,solarAnnexId} from '../src/engine/narcisovaSolar.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem'));
addOutbuildings(all,raw,dem);
const models=all.filter(b=>[5267,solarAnnexId].includes(b.i));
assert.equal(models.length,2);
addNarcisovaSolar(models,raw,dem);
assert.equal(models.length,2);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const east=models.find(b=>b.i===solarAnnexId),west=models.find(b=>b.i===5267);
assert.equal(east.zbgis,'9F843D73-8E14-4DEA-A5F9-3EE79B1D2651');
assert.deepEqual(east.p.slice(0,2),west.p.slice(-2).reverse());
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0)/2);
const close=(actual,want)=>assert.ok(Math.abs(actual-want)<.01,actual+' vs '+want);
for(const [b,y,n] of [[west,28.37,59],[east,23.97,173]]){
  assert.equal(b.estimate.source,'scan');
  close(b.yg+.14+b.surveyRidge,y);
  const builder=new BucketBuilder(),colliders=[];
  buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){colliders.push(p)},addOrientedBox(){}});
  assert.deepEqual(colliders,[b.p]);
  const bucket=builder.buckets.get('plasterClean'),p=bucket.pos;
  assert.ok(p.every(Number.isFinite));
  let cover=0;
  // Each contrast rectangle contributes two triangles after the
  // roof planes. Count only those belonging to the actual roof.
  let highest=0;
  for(let i=0;i<p.length-n*18;i+=9){
    const tri=[i,i+3,i+6].map(k=>[p[k],p[k+2]]);
    cover+=area(tri);
    highest=Math.max(highest,p[i+1],p[i+4],p[i+7]);
  }
  // Check every panel vertex against the pitched triangle directly
  // underneath. No bank may bridge a step or overhang a clipped corner.
  const end=p.length-n*18;
  for(let i=end;i<p.length;i+=3){
    let supported=false;
    for(let k=0;k<end;k+=9){
      const x=p[i]-p[k],z=p[i+2]-p[k+2];
      const a=p[k+3]-p[k],b=p[k+5]-p[k+2],c=p[k+6]-p[k],d=p[k+8]-p[k+2];
      const den=a*d-b*c;
      if(Math.abs(den)<1e-8)continue;
      const u=(x*d-z*c)/den,v=(a*z-b*x)/den;
      if(Math.min(u,v,1-u-v)<-1e-6)continue;
      const gap=p[i+1]-(p[k+1]*(1-u-v)+p[k+4]*u+p[k+7]*v);
      if(Math.abs(gap-.045)<1e-6)supported=true;
    }
    assert.ok(supported,b.i+' unsupported at '+p.slice(i,i+3));
  }
  close(cover,area(b.p));
  close(highest,y);
  console.log(b.i,cover.toFixed(2),highest,n);
}
