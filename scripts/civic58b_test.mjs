import assert from 'node:assert/strict';
import {prepareReviewedRoofs,renderReviewedRoofs} from '../src/engine/reviewedRoofs.js';

const b={i:4926,rf:{m:'flat'}};
prepareReviewedRoofs([b]);
const round=n=>+n.toFixed(3);
function check(delta){
  const base=6.04;
  const panels=[],vents=[];
  const builder={addQuad(key,a,b,c,d,uv1,uv2,uv3,uv4,normal,tint){
    for(const p of [a,b,c,d])assert.ok(p.every(Number.isFinite));
    if(normal?.[1]!==1)return;
    const x=(a[0]+c[0])/2-215.301,z=(a[2]+c[2])/2+271.565;
    const u=round(x*.025573+z*.999673),v=round(x*.999673-z*.025573);
    const y=round(a[1]-base-delta);
    if(tint?.[0]===.054)panels.push({u,v,y});
    if(key==='trimWhite'&&y===10.62)vents.push({u,v});
  }};
  const edited={...b,h:b.h+delta};
  const snapshot=structuredClone(edited);
  renderReviewedRoofs(edited,builder,base);
  assert.deepEqual(edited,snapshot);
  assert.equal(panels.length,22);
  for(const [v,count,h] of [[4.91,6,15.42],[8.21,6,15.42],[4.93,6,10.15],[7.31,4,10.15]]){
    const row=panels.filter(p=>p.v===v);
    assert.equal(row.length,count);
    assert.ok(row.every(p=>p.y===h&&
      (h>15?p.u>26.2&&p.u<34.8:p.u>9&&p.u<21)));
    for(let i=1;i<row.length;i++)assert.equal(round(row[i-1].u-row[i].u),1.055);
  }
  assert.equal(vents.filter(p=>p.u===22).length,4);
  assert.equal(vents.filter(p=>p.u===8.06).length,3);
  assert.ok(vents.every(p=>p.v>5&&p.v<9));
}
check(0);
check(1.48);
console.log('Železničná 686/23: 22 panels in four banks on two decks, 7 lower vent caps.');
