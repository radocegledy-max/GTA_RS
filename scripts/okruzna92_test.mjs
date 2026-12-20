import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {renderOkruzna92,porchCollider92} from '../src/engine/okruzna92.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const b=models.find(q=>q.i===1906),ground=b.yg+.14;
const stale=structuredClone(b);
stale.p[1][1]+=.14;
assert.equal(renderOkruzna92(stale,null,ground+b.h),false);
assert.equal(porchCollider92(stale,null),false);
assert.equal(renderOkruzna92({...b,c:'garage'},null,ground+b.h),false);
assert.deepEqual(b.p,raw.find(q=>q.i===1906).p);
const collect=delta=>{
  const rings=[],roof=[],panes=[],caps=[],ceilings=[],triangles=[];
  const tri=(k,a,c,d)=>{
    const pts=[a,c,d].map(p=>new Vector3(...p));
    assert.ok(pts.every(p=>Number.isFinite(p.lengthSq())));
    assert.ok(pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).length()>.00001);
    triangles.push(pts);
    if(/^(rs_)?roofBrownTile$/.test(k))roof.push([a,c,d]);
  };
  buildLoD3Buildings([structuredClone({...b,h:b.h+delta})],dem,mats,{
    addQuad(k,a,c,d,e,u,v,w,t,n){
      tri(k,a,c,d);tri(k,a,d,e);
      if(k==='winGlassModern')panes.push([a,c,d,e]);
      if(k==='anthraciteMetal'&&n[1]>.99&&a[1]>ground+7.5+delta)caps.push([a,c,d,e]);
    },
    addTri(k,a,c,d){tri(k,a,c,d);},
    addPanel(){throw Error('Unexpected generic elevation');}
  },{addPolygon(p){rings.push(p);},addOrientedBox(){},addCeiling(p,y){ceilings.push([p,y]);}},scan);
  return {rings,roof,caps,ceilings,panes,triangles};
};
const {rings,roof,caps,ceilings,panes,triangles}=collect(0),higher=collect(.32);
assert.equal(rings.length,12);
assert.deepEqual(ceilings[0][0],b.p);
assert.ok(Math.abs(ceilings[0][1]-ground-2.57)<1e-6);
assert.equal(caps.length,1);
assert.equal(panes.length,8);
assert.equal(roof.length,28);
assert.ok(Math.abs(Math.max(...roof.flat().map(p=>p[1]))-ground-b.surveyRidge)<.001);
assert.ok(roof.flat().every((p,j)=>Math.abs(higher.roof.flat()[j][1]-p[1]-.32)<.00001));
const [core,...posts]=rings;
const centre=p=>new Box3().setFromPoints(p.map(([x,z])=>new Vector3(x,ground,z))).getCenter(new Vector3());
const hit=(point,dir,faces=triangles)=>{
  const ray=new Ray(point,dir);
  return faces.some(t=>ray.intersectTriangle(...t,false,new Vector3()));
};
// No missing wall between the bays. Each mapped pillar has a mesh at
// standing height, and an overhead roof above it.
for(const [i,p] of core.entries()){
  const [x,z]=p,[a,c]=core[(i+1)%4];
  const out=new Vector3(z-c,0,a-x).normalize();
  for(let j=1;j<64;j++){
    const u=j/64;
    for(const y of [.23,1.75,2.38,3.8]){
      const target=new Vector3(x+(a-x)*u,ground+y,z+(c-z)*u);
      assert.ok(hit(target.clone().addScaledVector(out,-.64),out));
    }
  }
}
for(const post of posts){
  const pt=centre(post);
  assert.ok(hit(pt.clone().add(new Vector3(0,1,0)),new Vector3(1,0,0)));
  assert.ok(hit(pt,new Vector3(0,1,0),roof.map(t=>t.map(p=>new Vector3(...p)))));
}
console.log('Verified Okružná 41 gables, eight glazed bays, porch clearance, 11 posts, collisions, closure and vertical edits.');
if(process.argv.includes('--report'))console.log(JSON.stringify({rings,roof,caps,ground,panes,plan:b.p}));
