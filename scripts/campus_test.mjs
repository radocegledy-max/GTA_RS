import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderCampusRoof} from '../src/engine/campusRoofs.js';
import {renderStation} from '../src/engine/stationRoofs.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {roofTint} from '../src/engine/roofTint.js';
import {roofSurvey} from '../src/engine/roofSurvey.js';
import mean from '../src/data/roof-albedo.json' with {type:'json'};

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const city=read('rs-buildings-3d');
useMeasuredHeights(city,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
let top,windows;
function collect(k,...v){
  for(const p of v){
    assert.ok(p.every(Number.isFinite));
    top=Math.max(top,p[1]);
  }
  if(k==='winGlassModern')windows++;
}
const builder={addQuad:(k,a,b,c,d)=>collect(k,a,b,c,d),addTri:(k,a,b,c)=>collect(k,a,b,c)};
for(const [id,rise] of [[610,5.04],[909,3.98],[1795,3.33],[2827,1.71]]){
  const b=city.find(b=>b.i===id);
  top=-Infinity; windows=0;
  renderCampusRoof(b,builder,12);
  assert.ok(Math.abs(top-b.h-12-rise)<1e-5,'school '+id);
  assert.ok(windows>=12*6);
}
for(const [id,peak,count] of [[4225,7.45,6],[4234,7.21,6],[4230,4.71,5],[4236,4.71,4],[5433,7.21,5]]){
  const b=city.find(b=>b.i===id), posts=[];
  top=-Infinity;
  assert.ok(renderStation(b,builder,{heightAt:()=>b.y0},{addPolygon:p=>posts.push(p)}));
  assert.ok(Math.abs(top-b.y0-peak)<1e-6);
  assert.equal(posts.length,count);
  if(count!==6)continue;
  for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
    const [x,z]=posts[i][0],[u,v]=posts[j][0];
    const distance=Math.hypot(x-u,z-v);
    assert.ok(distance>(i>>1===j>>1?3:6.5));
  }
}
let adjusted=0;
for(const b of city){
  const from=mean[b.originalRoof],to=mean[b.r],m=roofSurvey[b.i];
  if(!from||!to||!m||to===from)continue;
  const tint=roofTint(b);
  assert.ok(tint.every((k,j)=>Math.abs(k*to[j]-m[j]/1000*from[j])<1e-7));
  adjusted++;
}
assert.ok(adjusted>100);
console.log('4 schools, 5 canopies and',adjusted,'calibrated roof material changes');
