import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderCampusRoof} from '../src/engine/campusRoofs.js';
import {school610Bays} from '../src/engine/civicSurvey.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const city=read('rs-buildings-3d');
useMeasuredHeights(city,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const b=city.find(q=>q.i===610), p=b.p;
const length=i=>Math.hypot(...p[i].map((x,k)=>x-p[(i+1)%p.length][k]));
const windows=i=>school610Bays(i,length(i));
const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{
  const [u,v]=ring[(i+1)%ring.length];return sum+x*v-z*u;
},0))*.5;

assert.equal(p.length,38);
assert.equal(windows(4).length,0,'gym end');
assert.equal(windows(3).length,4,'four deep window banks behind trusses');
assert(windows(3).every(q=>q.source==='survey'&&q.panes===6&&q.b===3.98&&q.t===6.34));
assert.equal(windows(5).length,3,'return interrupted by the hall');
assert.equal(windows(18).length,8*4);
assert.equal(windows(36).length,32*4);
assert.equal(windows(33).length,5);
for(const [i,count,width,lights] of [[18,8,6.54,6],[36,32,.90,1],[33,1,2.96,3]]){
  const cells=windows(i);
  for(const [j,w] of cells.entries()){
    assert.equal(w.panes,lights);
    assert.ok(Math.abs(w.r-w.l-width)<1e-5);
    if(j>=count){
      const prev=cells[j-count];
      assert.deepEqual([prev.l,prev.r],[w.l,w.r]);
      assert.ok(Math.abs(w.b-prev.b-(i===33?3.30:3.31))<1e-5);
    }
  }
}
assert.equal(windows(27).length,3);
assert.ok(windows(27).every(w=>w.r<3.91||w.l>6.42),'annex gate clear');
assert.ok(windows(27)[0].b>windows(27)[1].b+1);
for(let i=0;i<p.length;i++){
  const cells=windows(i);
  for(const a of cells){
    assert(a.l>0&&a.r<length(i)&&a.b<a.t);
    for(const c of cells)if(a!==c)assert(Math.max(a.l-c.r,c.l-a.r,a.b-c.t,c.b-a.t)>.05);
  }
}
let coverage=0,top=-Infinity;
const levels=new Set();
function check(key,points){
  for(const v of points){
    assert(v.every(Number.isFinite));
    top=Math.max(top,v[1]);
  }
  if(key==='roofFlatWhite'||key==='roofSlate'){
    coverage+=area(points.map(([x,_,z])=>[x,z]));
    for(const v of points)levels.add(+v[1].toFixed(2));
  }
}
const builder={addQuad:(k,a,c,d,e)=>check(k,[a,c,d,e]),addTri:(k,a,c,d)=>check(k,[a,c,d])};
assert.equal(renderCampusRoof(b,builder,0),true);
assert.equal(top,16.39);
assert.equal(levels.size,9);
console.log({footprint:area(p),coverage,levels});
assert(Math.abs(coverage-area(p))<.00001,'roof projections must cover the plan exactly');
