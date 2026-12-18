import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderSobotkaSurvey49} from '../src/engine/sobotkaSurvey49.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[];
addSobotka(models,[],new DemField(read('rimavska-sobota-dem')));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));

const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length]; return a+x*v-z*u;
},0))*.5;

function survey(id,dy=0){
  const b=models.find(m=>m.i===id),copy=structuredClone(b),faces=[];
  const keep=(k,p,rgb)=>{
    assert.ok(p.flat().every(Number.isFinite));
    faces.push({k,p,rgb,top:Math.max(...p.map(v=>v[1]))});
  };
  const replaced=renderSobotkaSurvey49(b,{
    addTri(k,a,b,c,u,v,w,n,rgb){keep(k,[a,b,c],rgb);},
    addQuad(k,a,b,c,d,u,v,w,t,n,rgb){keep(k,[a,b,c,d],rgb);}
  },dy+b.h);
  assert.deepEqual(b,copy);
  return {b,replaced,faces};
}

test('Sobôtka 6185 — six separate covers tile the full ring exactly, retaining the survey vents',()=>{
  const {b,faces,replaced}=survey(6185);
  assert.equal(replaced,true);
  const decks=faces.filter(f=>f.k==='roofFlatWhite');
  assert.equal(new Set(decks.map(f=>f.rgb.join())).size,6);
  assert.equal(faces.filter(f=>f.k==='trimWhite').length,24);
  assert.ok(decks.every(f=>f.top===b.h+.08));
  const measured=decks.reduce((s,f)=>s+area(f.p.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(measured-area(b.p))<.0001);
  assert.equal(faces.filter(f=>f.k==='anthraciteMetal' && f.p.every(p=>Math.abs(p[1]-b.h-.73)<.001)).length,6);
});

test('Sobôtka 6385 — both folded roofs intersect the parent pitch and retain a raised head',()=>{
  const {b,faces,replaced}=survey(6385);
  assert.equal(replaced,false);
  const wings=faces.filter(f=>f.k==='roofTerra');
  assert.equal(wings.length,4);
  const [[x,z],[a,c]]=b.p,span=Math.hypot(a-x,c-z);
  for(const f of wings){
    const y=f.p.map(p=>p[1]-b.h);
    assert.ok(Math.max(...y)-Math.min(...y)>.6);
    assert.ok(Math.max(...y)<b.rise);
    for(const [u,h,v] of f.p.slice(1,3)){
      const d=((a-u)*(a-x)+(c-v)*(c-z))/span;
      assert.ok(Math.abs(h-b.h-d*2*b.rise/span)<.0025);
    }
  }
});

test('Sobôtka — five capped stacks move with the eave and retain both BU silhouettes',()=>{
  for(const [id,count,delta] of [[6385,2,.44],[6064,3,.45]])for(const dy of [0,.83]){
    const {b,replaced,faces}=survey(id,dy);
    assert.equal(replaced,false);
    const crest=b.h+(b.rise??b.westRise)+dy;
    const stacks=faces.filter(f=>f.k==='anthraciteMetal'&&f.top>crest&&
      f.p.every(p=>p[1]===f.top)&&area(f.p.map(([x,,z])=>[x,z]))<.09);
    assert.equal(stacks.length,count*2);
    assert.ok(Math.abs(Math.max(...faces.map(f=>f.top))-crest-delta)<.00001);
  }
  assert.equal(renderSobotkaSurvey49({i:6185},{},0),false);
});
