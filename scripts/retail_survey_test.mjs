import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DemField } from '../src/engine/dem.js';
import { retailDoor, retailFront, retailLayout, retailPaint, retailTrim } from '../src/engine/retailSurvey.js';
import { perforatedWall } from '../src/engine/facadePlan.js';

const load = name => JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models = load('rs-buildings-3d');
const audit = load('rs-city-audit').buildings;
const dem = new DemField(load('rimavska-sobota-dem'));
const views = load('rs-scan-facades').facades;
const buildings=new Set();
let count=0, glazed=0, apertureCount=0;
for(const b of models) {
  b.h = audit[b.i].h;
  for(let i=0;i<b.p.length;i++){
    const [x,z]=b.p[i], [endX,endZ]=b.p[(i+1)%b.p.length];
    const L=Math.hypot(endX-x,endZ-z), tx=(endX-x)/L, tz=(endZ-z)/L;
    const base=b.yg+.14;
    const terrain=u=>dem.surfaceAt(x+tx*u,z+tz*u)-base;
    const cells=retailLayout(b,i,L,terrain);
    const id=b.i+'_'+i;
    const front=retailFront(b,i);
    if(front){
      assert.ok(views[id],id+' missing photographic or scan reference');
      assert.ok(cells?.some(q=>q.kind==='shop'),id+' missing display glazing');
      glazed++;
    }
    if(!cells || (b.f?.[i]&1))continue;
    buildings.add(b.i);
    count++;
    const u=retailDoor(b,i);
    const margin=(front?.66:.52)+.18;
    if(u!=null) assert.ok(u>margin && u<L-margin,id+' door beyond edge');
    for (const [k,s] of cells.entries()){
      apertureCount++;
      assert.ok(s.l>=.14 && s.r<=L-.14 && s.b>.42 && s.t<=b.h-.26 && s.t>s.b && s.r>s.l,id+' aperture bounds');
      assert.ok(s.b>=terrain((s.l+s.r)/2)+.12,id+' terrain');
      assert.ok(cells.slice(0,k).every(q=>Math.max(q.l-s.r,s.l-q.r,s.b-q.t,q.b-s.t)>.05),id+' overlapping apertures');
      if(u!=null&&s.b<=terrain(u)+2.36) assert.ok(s.r<u-margin || s.l>u+margin,id+' doorway blocked');
    }
    const normal=[-tz,0,tx], tangent=[tx,tz];
    let actual=0;
    perforatedWall({addPanel(material,v,uv,indices){
      for(let j=0;j<indices.length;j+=3) {
        const a=v[indices[j]], c=v[indices[j+1]], d=v[indices[j+2]];
        const dx=(c[0]-a[0])*tx+(c[2]-a[2])*tz;
        const dy=(d[0]-a[0])*tx+(d[2]-a[2])*tz;
        actual+=Math.abs(dx*(d[1]-a[1])-dy*(c[1]-a[1]))/2;
      }
    }},[x,z],tangent,normal,L,base,.36,b.h,cells,retailPaint(b,i));
    const expected=L*(b.h-.36)-cells.reduce((sum,c)=>sum+(c.r-c.l)*(c.t-c.b),0);
    assert.ok(Math.abs(expected-actual)<1e-5,id+' invalid cutout area');
    retailTrim({addQuad(mat,...values){
      assert.ok(values.filter(Boolean).flat().every(Number.isFinite),id+' invalid canopy geometry');
    }},b,i,[x,z],tangent,normal,L,base);
    if ([2000,3056].includes(b.i)) {
      assert.equal(front,false,id+' lacks photographic coverage');
      assert.ok(cells.every(q=>q.source==='model'&&q.t<3.6),id+' no residential windows over the market');
      if (i!==(b.i===2000?1:0))assert.equal(cells.length,0,id+' blank service wall');
    }
  }
}
assert.ok(buildings.has(2000)&&buildings.has(3056)&&buildings.has(2078));
console.log({buildings:buildings.size, walls:count, confirmedDisplayFronts:glazed, apertureCount});
