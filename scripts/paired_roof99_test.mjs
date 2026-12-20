import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {photoStacks68} from '../src/engine/photoStacks68.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const ids=[4652,4655],raw=models.filter(b=>ids.includes(b.i)).map(b=>structuredClone(b));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const reports={},joints=[];
for(const [id,crest] of [[4652,10.17],[4655,9.62]]){
  const b=models.find(q=>q.i===id),s=b.cloudRoof90;
  const previous={...b,h:s.previous,rf:raw.find(r=>r.i===id).rf,surveyRidge:crest,
    rise:crest-s.previous,sectionEave:null,cloudRoof90:null,roofFinish44:null,estimate:{source:'scan',h:s.previous}};
  const base=b.yg+.14;
  function collect(model){
    const rings=[],roof=[],quads=new Set();
    buildLoD3Buildings([model],dem,mats,{
      addPanel(){},
      addQuad(k,a,c,d,e){quads.add(JSON.stringify([a,c,d,e]));},
      addTri(k,a,c,d,u,v,w,n,col){
        if(!/^(rs_)?roof/.test(k)||k==='roofSoffit')return;
        if(model===b){
          assert.equal(k,'rs_roofSlate');
          assert.deepEqual(col,[2.3255,1.9625,1.4975]);
        }
        roof.push([a,c,d]);
      }
    },{addPolygon(p){rings.push(p);}},atlas);
    assert.deepEqual(rings,[b.p]);
    return {roof,quads};
  }
  const {roof,quads}=collect(b),old=collect(previous).roof;
  assert.equal(roof.length,s.t.length);
  assert.ok(old.length);
  const stack=[];
  photoStacks68(b,{addQuad(k,...pts){
    const face=pts.slice(0,4);
    assert.ok(quads.has(JSON.stringify(face)));
    stack.push(face);
  }},base+b.h);
  if(id===4655){
    const peak=Math.max(...stack.flat().map(p=>p[1]))-base;
    assert.ok(Math.abs(peak-11.70)<.01);
  }else assert.equal(stack.length,0);
  // Match every emitted vertex along the party line, including the
  // different local ground datums. No snap to a shared unmeasured height.
  const joint=roof.flat().filter(([x,y,z])=>Math.abs((x+365.9)*13.1+(z+545)*7.9)<.0001);
  joints.push([...new Set(joint.map(p=>p.map(x=>x.toFixed(5)).join(',')))].sort());
  reports[id]={base,roof,old,stack};
}
assert.ok(joints[0].length>=8);
assert.deepEqual(...joints);
console.log('4652, 4655: shared crest and pediment, common colour, separate rings and measured eastern stack checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify(reports));
