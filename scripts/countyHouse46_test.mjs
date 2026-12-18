import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderCountyHouse46} from '../src/engine/countyHouse46.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const model=models.find(b=>b.i===2408);
const area=p=>Math.abs(p.reduce((acc,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return acc+x*v-z*u;
},0))*.5;
assert.equal(renderCountyHouse46({i:0}),false);
assert.equal(renderCountyHouse46({...model,p:[]}),false);
assert.equal(renderCountyHouse46({...model,ho:[[]]}),false);
for(const scale of [1,.92,1.08]){
  const b={...model,h:model.h*scale},before=JSON.stringify(b);
  let projected=0,panes=0,top=-Infinity,faces=0;
  const tips=new Set(),base=b.yg+.14;
  const glass=[],geometry=[];
  function panesOn(start,end,depths=[.166,.285]){
    const [x,z]=b.p[start],[u,v]=b.p[end],L=Math.hypot(u-x,v-z);
    const tx=(u-x)/L,tz=(v-z)/L;
    return glass.map(points=>{
      const [xx,,zz]=points[0],[ex,,ez]=points[1];
      const d=(zz-z)*tx-(xx-x)*tz,along=(xx-x)*tx+(zz-z)*tz;
      const right=(ex-x)*tx+(ez-z)*tz;
      return {x:(along+right)*.5,w:right-along,depth:-d,bottom:(points[0][1]-base)/scale,top:(points[2][1]-base)/scale,
        ok:depths.some(x=>Math.abs(d+x)<.006) && along>=0 && right<=L && right>along};
    }).filter(q=>q.ok);
  }
  for(const i of [2,3,18,21,23,26,28,30,32,36,40,42,44,46,98,0])
    assert.ok(scan.facades['2408_'+i]);
  function verify(key,n,values){
    assert.ok(values.flat().filter(x=>x!=null).every(x=>Number.isFinite(x)||typeof x==='boolean'),b.i+' invalid');
    geometry.push([key,values.slice(0,n)]);
    if(key==='sashPane'){panes++;glass.push(values.slice(0,4));}
    if(n===3 && values[6]?.[1]===1 && values[8]===true && key!=='darkSpireMetal')
      projected+=area(values.slice(0,n).map(([x,,z])=>[x,z]));
    if(n===3 && key==='darkSpireMetal' && values[2][1]>base+22*scale)
      tips.add(+((values[2][1]-base)/scale).toFixed(2));
    top=Math.max(top,...values.slice(0,n).map(a=>a[1]-base));
    faces++;
  }
  const builder={addQuad:(k,...v)=>verify(k,4,v),addTri:(k,...v)=>verify(k,3,v)};
  assert.equal(renderCountyHouse46(b,builder,dem),true);
  assert.equal(JSON.stringify(b),before);
  console.log({id:b.i,scale,top,panes,faces,projected,plan:area(b.p)});
  assert.ok(Math.abs(top-26.73*scale)<.01);
  assert.deepEqual([...tips].sort((a,b)=>a-b),[22.93,23.82,23.92,24.04,26.02,26.25,26.57,26.73]);
  assert.ok(Math.abs(projected-area(b.p))<.015);
  // 2408_5 and 2408_18 each have one large three-light opening.
  // Never split these two into pairs of detached windows again.
  assert.equal(panes,145);
  for(const [i,x] of [[5,2.47],[7,2.55],[9,1.75],[11,2.56],[13,1.68],[15,2.26],[18,2.05]]){
    const row=panesOn(i,i+1,[.3,.39,.42,.47,.52]).sort((a,b)=>a.bottom-b.bottom);
    const tower=i===7||i===15,outer=i===5||i===18;
    assert.equal(row.length,tower?1:3,'gate bay '+i);
    for(const o of row)assert.ok(Math.abs(o.x-x)<.001,'axis '+i);
    const spec=row.map(o=>[o.w,o.depth,o.bottom,o.top].map(v=>Math.round(100*v)));
    if(i===11){
      assert.deepEqual(spec[0].slice(0,2),[261,52]);
      assert.equal(spec[0][3],492);
    }else assert.deepEqual(spec[0],[tower?89:107,30,305,509]);
    if(!tower)assert.deepEqual(spec.slice(1),outer
      ?[[166,39,723,960],[102,30,1152,1266]]
      :[[250,47,674,1025],[248,42,1116,1324]]);
  }
  // The actual mesh is testable on both sides of the rails. Preserve the
  // gaps, turn the central balcony forward, and keep the two tower faces blind.
  function sample(edge){
    const [x,z]=b.p[edge],[u,v]=b.p[edge+1],L=Math.hypot(u-x,v-z);
    const dx=(u-x)/L,dz=(v-z)/L;
    const project=([a,y,c])=>new THREE.Vector3((a-x)*dx+(c-z)*dz,(y-base)/scale,(c-z)*dx-(a-x)*dz);
    const faces=geometry.map(([key,p])=>[key,p.map(project)])
      .filter(([,p])=>p.some(q=>q.x>=-.1&&q.x<L+.1&&Math.abs(q.z)<1.9));
    return (at,h)=>{
      const r=new THREE.Ray(new THREE.Vector3(at,h,1.56),new THREE.Vector3(0,0,-1));
      let front=-2,mat=null;
      for(const [key,[a,c,d,e]] of faces){
        const p=r.intersectTriangle(a,c,d,false,new THREE.Vector3())||
          (e&&r.intersectTriangle(a,d,e,false,new THREE.Vector3()));
        if(p&&p.z>front){front=p.z;mat=key;}
      }
      return {front,mat};
    };
  }
  const main=sample(11);
  assert.ok(main(2.56,7.19).front>1.07);
  assert.ok(main(1.33,7.19).front<.89);
  assert.ok(main(2.56+.1376,6.91).front>.99);
  assert.equal(main(2.56,6.91).mat,'sashPane');
  for(const [i,x] of [[5,2.47],[18,2.05]]){
    const a=sample(i);
    assert.equal(a(x,8.17).mat,'sashPane');
    for(const dir of [-1,1])assert.equal(a(x+dir*1.66/6,8.17).mat,'plasterClean');
  }
  for(const [i,x] of [[7,2.55],[15,2.26]]){
    const a=sample(i);
    assert.ok(a(x,10.75).front>.25);
    for(const y of [6.8,9.12,10.2,12.41])assert.equal(a(x,y).mat,'plasterClean');
  }
  // One side gate, two inner lights per floor and one on either
  // side. The original ground-level outline is never simplified.
  const gate=panesOn(33,40);
  assert.equal(gate.length,5);
  for(const bottom of [4.67,8.93]){
    const row=p=>p.filter(o=>Math.abs(o.bottom-bottom)<.001);
    assert.deepEqual(row(gate).map(o=>Math.round(o.x*100)),[117,401]);
    for(const i of [32,40])assert.equal(row(panesOn(i,i+1)).length,1);
  }
  for(const [i,n,heights] of [
    [2,3,[3.51,7.89,12.52]], [21,4,[1.03,5.41,9.83]],
    [28,5,[.44,4.67,8.93]],[44,5,[.44,4.67,8.93]],
  ]){
    const openings=panesOn(i,i+1);
    assert.equal(openings.length,3*n);
    for(const s of heights)assert.equal(openings.filter(o=>Math.abs(o.bottom-s)<.001).length,n);
  }
}
