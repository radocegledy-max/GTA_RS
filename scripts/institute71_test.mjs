import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Vector3} from 'three';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderInstitute71} from '../src/engine/institute71.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===5271),old=structuredClone(b);
const dem=new DemField(get('rimavska-sobota-dem')),grid=new SpatialCollisionGrid(),scan=get('rs-scan-facades');
const prepare=()=>useMeasuredHeights([b],get('rs-bu'),scan.facades,get('rs-height-estimates'));
prepare();const saved=structuredClone(b);prepare();assert.deepEqual(saved,b);
for(const k of ['i','c','p','f','yg','y0','x'])assert.deepEqual(b[k],old[k]);
assert.equal(b.h,16.78);assert.equal(b.surveyRidge,19.75);assert.equal(b.estimate.source,'partial');
for(const delta of [{i:0},{p:b.p.slice(1)},{square:true},{h:12},{zbgis:true},{ho:[b.p]},{rf:{m:'shed'}}])
  assert.equal(renderInstitute71({...b,...delta}),false);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const base=b.yg+.14,mats=new Proxy({},{get:(t,k)=>t[k]??=new MeshStandardMaterial({name:k})});
let top=-Infinity,total=0,rise=0,wings=0,deck=0,pods=0,lights=0,panels=0;
function face(k,p,n){
  assert.ok(p.flat().every(Number.isFinite));
  close(Math.hypot(...n),1);
  top=Math.max(top,...p.map(q=>q[1]-base));
  const [a,c,d]=p.map(q=>new Vector3(...q));
  assert.ok(c.sub(a).cross(d.sub(a)).length()>1e-8,'degenerate '+k);
  const A=area(p.map(([x,,z])=>[x,z]));
  const eq=y=>p.every(q=>Math.abs(q[1]-base-y)<1e-5);
  if(k==='roofFlatWhite'){
    assert.ok(p.every(q=>q[1]-base>=16.779));
    total+=A;if(eq(19.75))deck+=A;else rise+=A;
  }else if(k==='roofBitumen'){
    assert.ok(eq(6.62));wings+=A;total+=A;
  }else if(eq(3.82)&&A>1e-6&&n[1]>.99){
    pods+=A;total+=A;
  }
  if(k==='winGlassModern'&&n[1]>.8&&p[0][1]>base+16)lights++;
}
buildLoD3Buildings([b],dem,mats,{
  addTri(k,a,c,d,t,u,v,n){face(k,[a,c,d],n);},
  addQuad(k,a,c,d,e,t,u,v,w,n){face(k,[a,c,d,e],n);},
  addPanel(k,p,uv,ix,n){panels++;for(let j=0;j<ix.length;j+=3)face(k,ix.slice(j,j+3).map(t=>p[t]),n);}
},grid,scan);
console.log({top,total,rise,wings,deck,pods,lights,panels});
close(top,19.75);
close(total,1189.695);
close(area(b.p),total);
assert.ok(deck>520&&rise>270&&wings>160&&pods>65);
assert.equal(lights,5);
assert.ok(panels>=8);
assert.ok(grid.contains(-439,-279)&&!grid.contains(-425,-306));
