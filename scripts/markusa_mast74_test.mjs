import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Line3,MeshStandardMaterial,Ray,Vector3} from 'three';
import {markusaMast74} from '../src/engine/markusaMast74.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===4332),base=b.yg+.14;
const near=(x,y)=>Math.abs(x-y)<1e-5;
const V=([x,y,z])=>new Vector3(x,y-base,z);
const stale=structuredClone(b);
stale.p[2][1]+=.14;
const fail={addQuad(){assert.fail('stale geometry');}};
markusaMast74(stale,fail,base+b.h);
markusaMast74({...b,c:'garage'},fail,base+b.h);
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
assert.ok(near(structure,8.98));
assert.ok(near(Math.max(...quads.flat().map(p=>p.y)),21.31));
const center=q=>q.reduce((r,p)=>r.addScaledVector(p,.25),new Vector3());
const rods=[];
for(let i=0;i<quads.length;i+=6)rods.push([center(quads[i+4]),center(quads[i+5]),quads[i][0].distanceTo(quads[i][1])]);
const guys=rods.filter(([p,q])=>q.distanceTo(p)>8&&p.y>9);
assert.equal(guys.length,4);
for(const [p,q] of guys){
  assert.ok(near(q.y,17.27));
  assert.ok(near(p.y,9.02));
  const ray=new Ray(new Vector3(p.x,10,p.z),new Vector3(0,-1,0));
  const cover=triangles.some(t=>{const hit=ray.intersectTriangle(...t,false,new Vector3());return hit&&near(hit.y,8.98);});
  assert.ok(cover);
}
// All other rods must connect to the rooftop or the central support.
const linked=new Set([0]);
for(let round=0;round<rods.length;round++){
  const before=linked.size;
  for(const [j,[a,c,d]] of rods.entries()){
    if(linked.has(j))continue;
    const ray=new Ray(a,c.clone().sub(a).normalize());
    for(const k of linked){
      const [p,q,w]=rods[k],closest=new Vector3();
      const meet=ray.distanceSqToSegment(p,q,closest)<=((w+d)/2+.002)**2&&closest.distanceTo(a)<=a.distanceTo(c)+.002;
      const segment=new Line3(p,q);
      if(meet||[a,c].some(v=>v.distanceTo(segment.closestPointToPoint(v,true,closest))<(w+d)/2+.002)){
        linked.add(j);break;
      }
    }
  }
  if(before===linked.size)break;
}
assert.ok(linked.size===rods.length,'disconnected: '+rods.map((_,j)=>j).filter(j=>!linked.has(j)));
let count=0;
markusaMast74(b,{addQuad(k,...points){
  for(const [i,p] of points.slice(0,4).entries())assert.ok(near(V(p).y,quads[count][i].y+.42));
  count++;
}},base+b.h+.42);
assert.equal(count,quads.length);
console.log('Verified',rods.length,'connected members, 4 guy wires, 8.98 m deck and 21.31 m tip');
if(process.argv.includes('--report'))console.log(JSON.stringify(rods.map(([p,q,w])=>[p.toArray(),q.toArray(),w])));
