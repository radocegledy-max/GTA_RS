import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Vector3} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareSedliacka93,compositeFronts93} from '../src/engine/compositeFronts93.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import views from '../src/data/wall-blends.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const originals=new Map(models.filter(b=>[829,1064].includes(b.i)).map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
// Left, right, head and sill in the original cache projection. No
// photographic test is possible above the cropped Sedliacka heads.
const checks={
  '829_6': [203,76,[[50,91,3,33],[155,196,3,33],[55,88,58,68],[165,196,58,68]]],
  '1064_0':[236,76,[[39,79,38,58],[131,170,38,58],[39,80,null,7],[132,171,null,7]]]
};
const scores={};
for(const [key,[w,h,openings]] of Object.entries(checks)){
  const [id,edge]=key.split('_').map(Number),b=models.find(x=>x.i===id),source=originals.get(id);
  const {camera}=wallCamera(source,edge,views[key]);
  const px=p=>{const v=new Vector3(...p).project(camera);return [(1+v.x)*w/2,(1-v.y)*h/2];};
  const [x,z,u,v]=compositeFronts93[key].plan,L=Math.hypot(u-x,v-z);
  const depth=([X,,Z])=>((Z-z)*(u-x)-(X-x)*(v-z))/L;
  const roof=[],cuts=[],rings=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){if(p.length===20&&p.every(q=>Math.abs(depth(q))<.00001))cuts.push(...p.slice(4));},
    addQuad(){},
    addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);}
  },{addPolygon(p){rings.push(p);},addCircle(){},addOrientedBox(){}},atlas);
  assert.deepEqual(rings,[source.p],key);
  assert.equal(cuts.length,4*openings.length,key);
  for(const [j,expected] of openings.entries()){
    const points=cuts.slice(j*4,j*4+4).map(px);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const measured=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
    expected.forEach((value,i)=>{if(value!=null)assert.ok(Math.abs(value-measured[i])<2,key+' '+measured);});
  }
  if(id===1064){
    assert.ok(b.h===5.47&&b.roof46?.crest===9.3392);
    const old={...source,h:4.57};
    old.p[0][0]+=.15;
    prepareSedliacka93(old);
    assert.ok(!old.roof46);
    assert.equal(roof.length,b.roof46.t.length);
    for(const [a,c,d] of roof)assert.ok((c[2]-a[2])*(d[0]-a[0])>(c[0]-a[0])*(d[2]-a[2]));
  }
  scores[key]={roof,base:b.yg+.14,openings:compositeFronts93[key].windows,plan:compositeFronts93[key].plan};
}
console.log('Eight openings checked against two projections. Upper Sedliacka heads require the SRF1 check.');
if(process.argv.includes('--report'))console.log(JSON.stringify(scores));
