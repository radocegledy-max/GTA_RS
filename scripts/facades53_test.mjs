import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {topBrick53,brickFields53,facadeBands53,facadeMaterial53,facadePaint53,noInfill53} from '../src/engine/facades53.js';
import {wallInfill} from '../src/engine/wallInfill.js';

const data=JSON.parse(readFileSync('src/data/facades53.json'));
const plans=JSON.parse(readFileSync('public/data/rs-buildings-3d.json'));
const infill=JSON.parse(readFileSync('src/data/wall-infill.json'));
const scan=JSON.parse(readFileSync('public/data/rs-scan-facades.json'));
const plan=id=>plans.find(b=>b.i===id);

test('every correction names its picture and an existing wall',()=>{
  for(const q of [...Object.values(data.paint),...Object.values(data.brick),...Object.values(data.noInfill)])
    assert.ok(q.src.length>20);
  for(const [key,q] of Object.entries(data.brick)){
    const [id,edge]=key.split('_').map(Number);
    assert.deepEqual(plan(id).p[edge],q.origin);
    assert.ok(scan.facades[key],key);
  }
  for(const [id,q] of Object.entries(data.noInfill))q.edges.forEach((edge,j)=>{
    assert.deepEqual(plan(+id).p[edge],q.at[j]);
    assert.ok(infill[id].some(w=>Math.abs(w[0]-q.at[j][0])<.06&&Math.abs(w[1]-q.at[j][1])<.06),id+'_'+edge);
  });
});

test('Tesco is profiled sheet on every wall, also on a split part',()=>{
  const tint=facadePaint53({i:4077},3);
  assert.ok(tint.every(v=>v>.2&&v<.4)&&Math.max(...tint)-Math.min(...tint)<.04);
  assert.equal(facadeMaterial53({i:4077},26),'sheet53');
  assert.equal(facadePaint53({i:1407701,partOf:4077,edgeOf:[5]},0),tint);
  assert.equal(facadePaint53({i:4076},0),undefined);
  assert.equal(facadeMaterial53({i:4224},3),undefined);
});

test('walls pictured blind get no inferred windows',()=>{
  const pool=()=>({n:0,pushBox(){this.n++;}});
  const dem={surfaceAt:()=>-50};
  for(const id of [4077,4501,2393]){
    const b={...plan(id),yg:0,h:12};
    const glass=pool();
    const made=wallInfill(b,dem,glass,pool(),pool());
    const all=infill[id].reduce((s,w)=>s+w[6].length,0);
    const blind=infill[id].filter(w=>noInfill53(id,w[0],w[1]));
    assert.equal(blind.length,data.noInfill[id].edges.length);
    assert.equal(made,all-blind.reduce((s,w)=>s+w[6].length,0));
    if(id===4077)assert.ok(made>0);
  }
  assert.equal(noInfill53(4503,...infill[4503][0]),false);
});

test('brick wall 4224_3: plaster only between the windows, never on a pier or a pane',()=>{
  const q=data.brick['4224_3'];
  const bays=[];
  for(const [b,t] of [[1.09,3.62],[4.85,7.54]])for(let k=0;k<9;k++)bays.push({l:7.6+k*2.6,r:9.28+k*2.6,b,t,kind:'window'});
  bays.push({l:3.5,r:5,b:0,t:2.6,kind:'gate'});
  const {brick,plaster}=brickFields53(q,0,31.5,.36,9.1,bays);
  const area=list=>list.reduce((s,[l,r,b,t])=>s+(r-l)*(t-b),0);
  assert.ok(area(plaster)>20&&area(brick)>area(plaster));
  for(const [l,r,b,t] of [...brick,...plaster]){
    assert.ok(l>=q.from-1e-9&&r<=31.5+1e-9&&b>=.36-1e-9&&t<=9.1+1e-9);
    for(const w of bays)assert.ok(r<=w.l+1e-9||l>=w.r-1e-9||t<=w.b+1e-9||b>=w.t-1e-9);
  }
  for(const [l,r] of plaster)for(const [a,c] of q.piers)assert.ok(r<=a+1e-9||l>=c-1e-9);
  // Solid brick covers the whole wall right of the gate part, minus the panes.
  assert.ok(Math.abs(area(brick)-((31.5-q.from)*(9.1-.36)-9*1.72*(2.57+2.73)))<.5);
  // A part that starts 20 m along the surveyed edge keeps the piers in place.
  const part=brickFields53(q,20,11.5,.36,9.1,[]);
  for(const [l,r] of part.plaster)assert.ok(r<=2.28+1e-9||l>=3.2-1e-9);
  const quads=[];
  const builder={addQuad:(m,...rest)=>quads.push(m)};
  assert.equal(facadeBands53(builder,{i:4224,h:9.1},3,q.origin,[-.886,-.463],[.463,0,-.886],31.5,0,.36,bays),true);
  assert.ok(quads.includes('brick53')&&quads.includes('plasterClean'));
  assert.equal(facadeBands53(builder,{i:4224,h:9.1},2,q.origin,[1,0],[0,0,1],7,0,.36,bays),false);
});

test('gymnázium 4801: brick only between the top-storey window frames',()=>{
  const classic={floors:[{bottom:2.5,top:4.9,openings:[{x:5,w:1.5}]},{bottom:11.68,top:13.97,openings:[{x:3.05,w:1.49},{x:6.15,w:1.02},{x:7.53,w:1.02},{x:10.58,w:1.49}]}]};
  const {rects,rgb}=topBrick53('4801_89',classic,20.5);
  assert.ok(rgb.every(v=>v>.2&&v<.5)&&rgb[0]>rgb[2]);
  assert.ok(rects.length>=3);
  for(const [l,r,b,t] of rects){
    assert.deepEqual([b,t],[11.68,13.97]);
    assert.ok(l>=.9&&r<=20.5-.9+1e-9&&r-l>=.5);
    for(const o of classic.floors[1].openings)assert.ok(r<=o.x-o.w/2-.3||l>=o.x+o.w/2+.3);
  }
  assert.equal(topBrick53('4801_96',classic,16.4),null);
  for(const q of Object.values(data.topBrick))assert.ok(q.src.length>20);
});
