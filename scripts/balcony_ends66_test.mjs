import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
import {renderBalconyEnd66} from '../src/engine/balconyEnds66.js';
import {test} from 'node:test';

const cases=[
  [2749,0,4.52,5.55,-1.19,8.4418],
  [2841,17,5.6,5.86,-.65,9.5672],
  [2724,0,4.13,5.02,-1.23,8.91],
  [3074,0,7.23,4.85,-.94,8.82],
];
for(const [id,i,u,y,back,peak] of cases)test('Measured street loggia '+id,()=>{
  const b=models.find(q=>q.i===id),p=structuredClone(b.p),origin=b.yg+.14;
  const [x,z]=p[i],[a,c]=p[(i+1)%p.length],L=Math.hypot(a-x,c-z);
  const local=([X,Y,Z])=>[((X-x)*(a-x)+(Z-z)*(c-z))/L,Y-origin,((Z-z)*(a-x)-(X-x)*(c-z))/L];
  let deck=0,top=-Infinity;
  const hits=[],rails=[],rings=[];
  function face(k,pts){
    const q=pts.map(local);
    assert.ok(q.flat().every(Number.isFinite));
    const [S,T,D]=[0,1,2].map(j=>q.map(v=>v[j]));
    top=Math.max(top,...T);
    if(Math.max(...D)-Math.min(...D)>.0001)return;
    const contains=(s,t)=>Math.min(...S)<s&&Math.max(...S)>s&&Math.min(...T)<t&&Math.max(...T)>t;
    if(contains(u,y)&&D[0]<.02&&D[0]>-2)hits.push([k,D[0]]);
    if(D[0]>-.4&&Math.min(...T)>3.5&&Math.max(...T)<5.57)rails.push(q);
  }
  const builder={addQuad(k,a,b,c,d){face(k,[a,b,c,d]);},addPanel(){},
    addTri(k,a,b,c){
      face(k,[a,b,c]);
      if(k.includes('roof')&&k!=='roofSoffit')deck+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
    }};
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}});
  assert.deepEqual(rings,[p]);
  assert.ok(hits.some(([k,d])=>k==='winGlassModern'&&Math.abs(d-back+.165)<.003),JSON.stringify(hits));
  assert.ok(!hits.some(([k,d])=>k==='plasterClean'&&d>back+.015),JSON.stringify(hits));
  assert.ok(rails.length>=4);
  assert.ok(Math.abs(top-peak)<.015,[top,peak].join());
  if(id!==3074){
    const plan=Math.abs(p.reduce((v,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return v+x*c-z*a;},0))*.5;
    assert.ok(Math.abs(deck-plan)<.05,[id,deck,plan].join());
  }
  assert.equal(renderBalconyEnd66({...b,h:b.h+.1},i,builder,origin,[]),false);
  assert.equal(renderBalconyEnd66({...b,p:[]},i,builder,origin,[]),false);
});
