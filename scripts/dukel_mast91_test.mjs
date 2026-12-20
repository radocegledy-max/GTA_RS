import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Line3,MeshStandardMaterial,Ray,Vector3} from 'three';
import {dukelMast91} from '../src/engine/dukelMast91.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2876),base=b.yg+.14;
const near=(x,y)=>Math.abs(x-y)<1e-5;
const V=([x,y,z])=>new Vector3(x,y-base,z);
const stale=structuredClone(b);
stale.p[2][1]+=.14;
const fail={addQuad(){assert.fail('stale geometry');}};
dukelMast91(stale,fail,base);
dukelMast91({...b,c:'garage'},fail,base);
const quads=[],triangles=[],rings=[];
let on=false,runs=0,structure=-Infinity;
function accept(key,ps,normal){
  const vertices=ps.map(V);
  if(on){
    assert.equal(key,'anthraciteMetal');
    assert.equal(ps.length,4);
    assert.ok(ps.flat().every(Number.isFinite));
    const [a,c,d]=vertices;
    const faceNormal=c.clone().sub(a).cross(d.clone().sub(a)).normalize();
    assert.ok(faceNormal.dot(new Vector3(...normal))>.99999);
    quads.push(vertices);
  }else{
    structure=Math.max(structure,...vertices.map(p=>p.y));
    if(/^(rs_)?roof/.test(key))
      for(let j=1;j<vertices.length-1;j++)triangles.push([vertices[0],vertices[j],vertices[j+1]]);
  }
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(flag){assert.notEqual(on,flag);on=flag;if(flag)runs++;},
  addPanel(k,verts){accept(k,verts);},
  addQuad(k,a,c,d,e,t,u,v,w,n){accept(k,[a,c,d,e],n);},
  addTri(k,a,c,d){accept(k,[a,c,d]);}
},{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
assert.deepEqual(rings,[b.p]);
assert.equal(on,false);
assert.equal(runs,1);
assert.ok(near(structure,9.12));
assert.ok(Math.abs(Math.max(...quads.flat().map(p=>p.y))-20.65)<.005);
const center=q=>q.reduce((r,p)=>r.addScaledVector(p,.25),new Vector3());
const rods=[];
for(let j=0;j<quads.length;j+=6)
  rods.push([center(quads[j+4]),center(quads[j+5]),quads[j][0].distanceTo(quads[j][1])]);
assert.equal(rods.length,12);
assert.equal(rods.filter(r=>near(r[2],.018)).length,6);
for(let j=0;j<3;j++){
  const [foot,cap]=rods[3+3*j];
  assert.ok(foot.y<8.78&&cap.y>9.12);
  for(let t=0;t<2;t++){
    const [a,c]=rods[4+j*3+t];
    const shaft=new Line3(...rods[t].slice(0,2));
    assert.ok(shaft.closestPointToPoint(c,true,new Vector3()).distanceTo(c)<.01);
    assert.ok(near(a.y,9.12)&&near(c.y,[12.91,16.05][t]));
    assert.ok(near(a.x,foot.x)&&near(a.z,foot.z));
  }
}
for(const j of [0,3,6,9]){
  const ray=new Ray(rods[j][0].clone().setY(9.4),new Vector3(0,-1,0));
  const q=new Vector3();
  assert.ok(triangles.some(t=>ray.intersectTriangle(...t,false,q)&&near(q.y,8.78)),'missing anchor support '+j);
}
console.log('2876: 8.78 m deck, 9.12 m parapets, 4 anchors, 6 stays, 20.65 m tip');
