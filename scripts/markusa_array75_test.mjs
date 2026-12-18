import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import {markusaArray75} from '../src/engine/markusaArray75.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===5077),base=b.yg+.14;
const near=(x,y)=>Math.abs(x-y)<1e-5;
const V=([x,y,z])=>new Vector3(x,y-base,z);
const stale=structuredClone(b);
stale.p[2][1]+=.14;
const fail={addQuad(){assert.fail('stale geometry');}};
markusaArray75(stale,fail,base+b.h);
markusaArray75({...b,c:'garage'},fail,base+b.h);
function collect(offset){
  const quads=[];
  markusaArray75(b,{
    addQuad(k,a,c,d,e,t,u,v,w,n){
      assert.equal(k,'anthraciteMetal');
      assert.ok([a,c,d,e,n].flat().every(Number.isFinite));
      const q=[a,c,d,e].map(V);
      if(quads.length<24){
        const normal=q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
        assert.ok(normal.dot(new Vector3(...n))>.99999);
      }
      quads.push(q);
    }},base+b.h+offset);
  return quads;
}
const expected=collect(0),higher=collect(.46);
assert.equal(expected.length,96);
assert.ok(higher.flat().every((p,j)=>near(p.y,expected.flat()[j].y+.46)));
assert.ok(near(Math.max(...expected.flat().map(p=>p.y)),8.30));
const panel=[expected[5][0],expected[5][1],expected[6][2],expected[6][3]];
const area=q=>q[0].distanceTo(q[1])*q[0].distanceTo(q[3]);
assert.ok(near(area(panel),expected.slice(5,24).reduce((s,q)=>s+area(q),0)));
assert.ok(panel[0].distanceTo(panel[1])>7.999);
const hits=[],roofs=[],rings=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addQuad(k,a,c,d,e){if(k==='anthraciteMetal')hits.push(JSON.stringify([a,c,d,e].map(V)));},
  addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roofs.push([a,c,d].map(V));}
},{addPolygon(q){rings.push(q);},addOrientedBox(){}},atlas);
assert.deepEqual(rings,[b.p]);
assert.equal(roofs.length,2);
for(const q of expected)assert.ok(hits.includes(JSON.stringify(q)));
for(const p of panel.concat(expected.slice(24).flat().filter(p=>p.y<6.69))){
  const ray=new Ray(new Vector3(p.x,11,p.z),new Vector3(0,-1,0));
  assert.ok(roofs.some(t=>{const hit=ray.intersectTriangle(...t,false,new Vector3());return hit&&near(hit.y,6.69);}));
}
console.log('Verified 8 m inclined surface and 10 posts inside deck, no roof replacement.');
if(process.argv.includes('--report'))console.log(JSON.stringify(panel.map(p=>p.toArray())));
