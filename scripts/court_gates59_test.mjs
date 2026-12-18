import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCourtGates59} from '../src/engine/courtGates59.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades'),photos=new Set(scan.photoKeys);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const courts=models.filter(b=>b.courtGate59);
assert.deepEqual(courts.map(b=>b.i).sort(),[5898,6020]);
const copy=structuredClone(courts);
prepareCourtGates59(courts);
assert.deepEqual(courts,copy);
const rejected=[{...before.get(5898),f:[0,0,0,1]},{...before.get(6020),c:'house'},
  {...before.get(5898),p:before.get(6020).p}];
prepareCourtGates59(rejected);
assert.ok(rejected.every(b=>!b.courtGate59));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of courts){
  const old=before.get(b.i),base=b.yg+.14;
  assert.equal(b.zbgis,old.zbgis);
  assert.deepEqual(b.p,old.p);
  assert.deepEqual(b.rf,old.rf);
  assert.equal(b.garageEntry,3);
  assert.deepEqual(b.gateCounts,{3:1});
  assert.deepEqual(b.photoGateSpans,{3:[b.i===6020?[5.72,2.52]:[2.73,2.84]]});
  const [x,z]=b.p[3],[a,d]=b.p[0],L=Math.hypot(a-x,d-z);
  const local=([u,y,v])=>[((u-x)*(a-x)+(v-z)*(d-z))/L,y-base,((v-z)*(a-x)-(u-x)*(d-z))/L];
  let panels=0,pane=0,top=-Infinity;
  const cols=[],collect=(key,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    top=Math.max(top,...p.map(q=>q[1]-base));
    if(key==='winGlassModern'){
      pane++;
      for(const q of p.map(local)){
        assert.ok(q[0]>2.29&&q[0]<3.76&&q[1]>.91&&q[1]<2.09&&q[2]<-.12);
      }
    }
  };
  const root=buildLoD3Buildings([b],dem,mats,{
    addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},
    addPanel(k,p,uv,indices){
      collect(k,p);
      if(!p.every(q=>Math.abs(local(q)[2])<1e-5))return;
      panels++;
      const points=p.map(local);
      assert.equal(points.length,b.i===6020?12:8);
      const [left,right]=[points[4],points[6]];
      const [cx,w]=b.photoGateSpans[3][0];
      assert.ok(Math.abs(right[0]-left[0]-w)<1e-5);
      assert.ok(Math.abs((right[0]+left[0])/2-cx)<1e-5);
      for(const j of [4,7]){
        const [u,y,v]=p[j];
        const gap=dem.surfaceAt(u,v)-y;
        assert.ok(gap>=-.003&&gap<.13,b.i+' gate gap '+gap);
      }
      const y=dem.surfaceAt(x+(a-x)*cx/L-(d-z)*.03/L,z+(d-z)*cx/L+(a-x)*.03/L);
      assert.ok(Math.abs(right[1]+base-y-(b.i===6020?2.09:2.04))<1e-5);
      const rect=([l,h],[r,t])=>(r-l)*(t-h);
      let expected=rect(points[0],points[2])-rect(points[4],points[6]);
      if(points.length===12)expected-=rect(points[8],points[10]);
      let actual=0;
      for(let j=0;j<indices.length;j+=3){
        const [[x,y],[a,b],[u,v]]=indices.slice(j,j+3).map(i=>points[i]);
        actual+=Math.abs((a-x)*(v-y)-(u-x)*(b-y))/2;
      }
      assert.ok(Math.abs(expected-actual)<1e-5);
    }
  },{addPolygon(p){cols.push(p);}},scan);
  assert.ok(!root.children.some(c=>/^gateSteel/.test(c.material?.name)&&c.count));
  assert.deepEqual(cols,[b.p]);
  assert.equal(panels,1);
  assert.equal(pane,b.i===6020?2:0);
  assert.ok(Math.abs(top-b.h-.08)<1e-5,b.i+' top '+top);
}
console.log('Two courtyard garage fronts, original GKÚ roof levels and footprints, inset gate openings, two lights and continuous collision.');
