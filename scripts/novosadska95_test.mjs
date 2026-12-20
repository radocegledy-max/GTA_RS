import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {novosadska95} from '../src/engine/novosadska95.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const b=models.find(q=>q.i===1420),raw=structuredClone(b);
assert.ok(atlas.photoKeys.includes('1420_0'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.equal(b.cloudRoof90.crest,7.6111);
assert.equal(novosadska95({...b,h:5},0),false);
assert.equal(novosadska95(b,3),false);
const base=b.yg+.14,[[x,z],[a,d]]=raw.p,L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
const rings=[],roof=[],skin=[],cuts=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(k,p){if(p.length===24&&p.every(q=>Math.abs(local(q)[2])<.001))cuts.push(...p.slice(4).map(local));},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const p=[a,c,d,e].map(local);
    assert.ok(p.flat().every(Number.isFinite));
    if(col)skin.push({col:new Color(...col).getHexString(),p});
  },
  addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);}
},{addPolygon(p){rings.push(p);}},atlas);
assert.deepEqual(rings,[raw.p]);
assert.equal(roof.length,b.cloudRoof90.t.length);
assert.equal(cuts.length,20);
const metric=(colour,axis,high=false)=>{
  const vs=skin.filter(q=>q.col===colour).flatMap(q=>q.p.map(p=>p[axis]));
  assert.ok(vs.length>0,colour);
  return high?Math.max(...vs):Math.min(...vs);
};
const depths=[metric('c67f68',2),metric('ce986f',2),metric('b06264',2,true)];
[-.43,-1.422,.77].forEach((value,i)=>assert.ok(Math.abs(value-depths[i])<.001));
// Pixel extents on the original projection. The cropped upper opening and
// the two lower edges masked at street level have no paired image bounds.
const photo=[[31,78,19,49],[140,151,19,49],[95,122,24,null],[163,217,25,null],[49,117,null,10]];
for(const [i,expected] of photo.entries()){
  const vs=cuts.slice(i*4,i*4+4);
  const x=vs.map(q=>q[0]*245/L),y=vs.map(q=>76-20*q[1]);
  const pixels=[Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)];
  expected.forEach((value,j)=>{if(value!=null)assert.ok(Math.abs(pixels[j]-value)<2);});
}
console.log('1420: two windows, separate entrance, garage, hood and upper loggia checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({depths,cuts,base}));
