import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderHouseAerials61} from '../src/engine/houseAerials61.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const extra={
  1034:[10.09,2],1610:[14.51,2],2527:[25.2,3],3859:[16.16,1],
  4372:[11.47,1],4635:[12.17,1],4731:[20.44,2],4743:[16.03,1],
  4747:[20.07,1],4928:[13.02,1],4938:[11.50,3],5071:[14.05,1]
};
const tips={...Object.fromEntries(Object.entries(extra).map(([id,[y]])=>[id,y])),
  823:11.82,1096:11.72,1128:10.26,1143:10.33,1393:12.29,1646:12.63,
  1684:10.78,2147:13.42,2653:10.62,2770:11.61,2913:12.62,2920:12.09,2942:11.99,
  3920:12.63,4486:11.37,4636:13.65,4749:15.42,4751:12.75,4772:13.50,5111:14.23};
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const center=points=>[0,1,2].map(j=>points.reduce((s,p)=>s+p[j],0)/points.length);
const report=[];
const nothing={antennaPass(){assert.fail('stale or foreign footprint');}};
for(const [id,tip] of Object.entries(tips)){
  const b=models.find(q=>q.i===+id),base=b.yg+.14;
  renderHouseAerials61({...b,c:'garage'},nothing,base+b.h);
  renderHouseAerials61({...b,p:b.p.map(([x,z])=>[x+100,z])},nothing,base+b.h);
  let on=false,runs=0,structure=-Infinity;
  const quads=[],triangles=[];
  const point=([x,y,z])=>[x,y-base,z];
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const q=p.map(point);
    if(on){
      assert.equal(p.length,4);
      assert.equal(name,'anthraciteMetal');
      quads.push(q);
    }else{
      structure=Math.max(structure,...q.map(v=>v[1]));
      if(/^(rs_)?roof/.test(name)){
        for(let i=1;i<q.length-1;i++)triangles.push([q[0],q[i],q[i+1]]);
      }
    }
  };
  const builder={antennaPass(state){assert.notEqual(state,on);on=state;if(on)runs++;},
    addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},addTri(k,a,b,c){collect(k,[a,b,c]);},
    addPanel(k,p){collect(k,p);}};
  const grid={addPolygon(){},addOrientedBox(){}};
  buildLoD3Buildings([b],dem,mats,builder,grid,scan);
  assert.equal(on,false);
  assert.equal(runs,1,id+' masts');
  assert.equal((quads.length-6)%12,0);
  const [x,t,z]=center(quads[4]),lo=center(quads[5])[1];
  assert.ok(Math.abs(t-tip)<1e-5,id+' mast tip '+t);
  assert.ok(t>structure+1.6,id+' mast height');
  assert.ok(lo<=b.h);
  const ray=new THREE.Ray(new THREE.Vector3(x,tip,z),new THREE.Vector3(0,-1,0));
  const cuts=triangles.map(q=>ray.intersectTriangle(
    ...q.map(v=>new THREE.Vector3(...v)),false,new THREE.Vector3())).filter(Boolean);
  assert.ok(cuts.some(c=>c.y>=lo&&c.y<t),id+' roof contact '+cuts.map(c=>c.y));
  const arms=[];
  for(let k=6;k<quads.length;k+=12){
    const support=center(quads[k+4]);
    const [a,c,d,e]=quads[k+10],left=center([a,e]),right=center([c,d]);
    const span=new THREE.Line3(new THREE.Vector3(...left),new THREE.Vector3(...right));
    const join=new THREE.Vector3(2*support[0]-x,left[1],2*support[2]-z);
    assert.ok(span.closestPointToPoint(join,true,new THREE.Vector3()).distanceTo(join)<.001);
    assert.ok(left[1]>.6+structure && left[1]<tip);
    arms.push([left,right]);
  }
  assert.ok(arms.length>0);
  if(extra[id]){
    assert.equal(arms.length,extra[id][1],id+' crossbars');
    const changed=structuredClone(b);
    changed.p[0][0]+=.01;
    renderHouseAerials61(changed,nothing,base+b.h);
  }
  report.push({id:b.i,p:b.p,x,z,base,tip,arms,structure});
  const old=quads.length;
  renderHouseAerials61(b,builder,base+b.h+.8);
  assert.ok(Math.abs(center(quads[old+4])[1]-t-.8)<1e-5);
}
const arms=report.reduce((s,r)=>s+r.arms.length,0);
assert.equal(report.length,32);
assert.equal(arms,57);
console.log('Verified',report.length,'roof contacts and',arms,'braced crossbars');
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
