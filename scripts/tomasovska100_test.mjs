import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Vector3} from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCloudRoofs90} from '../src/engine/cloudRoofs90.js';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const b=models.find(q=>q.i===1438),original=structuredClone(b);
const stale={...original,h:2.56,p:structuredClone(original.p)};
stale.p[2][1]+=.15;
prepareCloudRoofs90([stale]);
assert.ok(!stale.cloudRoof90&&!stale.sectionWindows);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{}),base=b.yg+.14;
assert.deepEqual(b.p,original.p);
assert.equal(b.h,2.56);
assert.equal(b.surveyRidge,6.0039);
assert.ok(atlas.photoKeys.includes('1438_2')&&atlas.facades['1438_1']);
const panels=[],roof=[],eaves=[],rings=[];
const group=buildLoD3Buildings([b],dem,new Proxy({},{get:(_,name)=>({name})}),{
  addQuad(key,...args){
    const points=args.slice(0,4);
    points.forEach(p=>assert.ok(p.every(Number.isFinite)));
    if(key===b.r)eaves.push(points);
  },
  addTri(key,a,b,c){if(/^(rs_)?roof/.test(key))roof.push([a,b,c]);},
  addPanel(key,p){if(key==='plasterClean')panels.push(p);}
},{addPolygon(p){rings.push(p);}},scan);
assert.deepEqual(rings,[b.p]);
assert.equal(roof.length,4);
assert.equal(eaves.length,1);
const [a,d,c,end]=eaves[0];
assert.ok(Math.abs((d[1]-base)-2.65)<1e-5&&Math.abs(c[1]-d[1])<1e-5);
for(const point of [a,end])assert.ok(roof.flat().some(p=>Math.hypot(...p.map((x,j)=>x-point[j]))<1e-5));
assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-base-6.0039)<.001);
const close=(a,b)=>Math.abs(a-b)<.001;
const glass=group.children.filter(q=>q.material?.name==='winGlassModern');
for(const i of [1,2]){
  const [x,z]=b.p[i],[u,v]=b.p[i+1],L=Math.hypot(u-x,v-z),dx=(u-x)/L,dz=(v-z)/L;
  const relative=([a,y,c])=>[(a-x)*dx+(c-z)*dz,y-base,(c-z)*dx-(a-x)*dz];
  const ground=t=>dem.surfaceAt(x+t*dx,z+t*dz)-base;
  const windows=houseLayout(b,i,L,ground);
  assert.equal(houseEntry(b,i),null);
  assert.deepEqual(windows.map(q=>[q.l,q.b,q.r,q.t]),b.sectionWindows[i][1]);
  assert.equal(windows.length,i===1?1:3);
  const cuts=panels.filter(p=>p.length>4&&p.every(q=>close(relative(q)[2],0))).flatMap(p=>p.slice(4).map(relative));
  const panes=[];
  for(const g of glass)for(let k=0;k<g.count;k++){
    const matrix=new Matrix4();g.getMatrixAt(k,matrix);
    panes.push(relative(new Vector3().setFromMatrixPosition(matrix).toArray()));
  }
  for(const {l,r,b:s,t} of windows){
    for(const [u,y] of [[l,s],[l,t],[r,s],[r,t]])assert.ok(cuts.some(([x,z])=>close(x,u)&&close(z,y)),i+' missing reveal');
    assert.equal(panes.filter(([x,y,d])=>close(x,(l+r)/2)&&close(y,(s+t)/2)&&close(d,-.16)).length,1,i+' missing glass');
  }
}
console.log('Tomašovská 55: three street windows, one gable window, four panes, continuous eave and original collider.');
if(process.argv.includes('--report'))console.log(JSON.stringify({roof,eave:eaves[0],base,p:b.p,windows:b.sectionWindows}));
