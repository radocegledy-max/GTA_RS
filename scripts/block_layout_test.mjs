// Run with node scripts/block_layout_test.mjs. Use the same model preparation
// and elevation datum as city_audit.mjs and the game's building renderer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DemField } from '../src/engine/dem.js';
import { addOutbuildings } from '../src/engine/outbuildings.js';
import { useMeasuredHeights } from '../src/engine/surveyHeights.js';
import { fitFronts } from '../src/engine/photoGeometry.js';
import { layout } from '../src/engine/facadePlan.js';
import { blindEdges } from '../src/engine/blockFootprint.js';
import {paintBlock} from "../src/engine/blockPaint.js";
import { apartmentLayout, blockInfo, blockEntrance } from '../src/engine/blockLayout.js';
import details from '../src/data/rs-wall-details.json' with { type: 'json' };

const read = name => JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem = new DemField(read('rimavska-sobota-dem'));
const models = read('rs-buildings-3d'), atlas = read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
fitFronts(models,atlas,()=>{});
const blocks = models.filter(b => b.c==='cinziak' || b.c==='tower');
const stats = {blocks:blocks.length,faces:0,blind:0,glazed:0,columns:0,windows:0,balconies:0};
const tol = 1e-6;
const close = (u,v) => Math.abs(u-v)<tol;

function checkFace(b, info, edge, blind) {
  const {i,len,tx,tz} = edge;
  const [x,z] = b.p[i];
  const id = b.i+'_'+i;
  const ground = u => dem.surfaceAt(x+tx*u,z+tz*u)-(b.yg+.14);
  const entry = details.entrances[b.i]===i;
  const cells = apartmentLayout(b,i,ground,entry);
  const flat = apartmentLayout(b,i,()=>0,entry);
  const street = !!(b.f?.[i]&2);
  assert.deepEqual(layout(b,i,len,ground,street,entry),cells,id+' layout dispatch');
  // Paint-zone seams must never fill a hole or create an opening in
  // otherwise solid plaster. Integrate the area of real earcut triangles.
  let area=0;
  const builder={addPanel(k,p,uv,indices,n,color){
    assert.ok(color.every(Number.isFinite));
    for(let i=0;i<indices.length;i+=3) {
      const [a,c,d]=indices.slice(i,i+3).map(j=>p[j]);
      area+=Math.abs((c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]))*.5;
    }
  }};
  paintBlock(builder,b,info,i,[0,0],[1,0],[0,0,1],0,.36,cells,[1,1,1]);
  const solid=len*(b.h-.36)-cells.reduce((s,c)=>s+(c.r-c.l)*(c.t-c.b),0);
  assert.ok(close(area,solid),id+' paint seams changed wall area '+area+' vs '+solid);
  stats.faces++;
  assert.equal(edge.blind,blind.has(i),id);
  if (edge.blind || edge.party) {
    if (edge.blind) stats.blind++;
    assert.equal(cells.length+flat.length,0,id+' has openings on a blind wall');
    return;
  }

  // Flat ground exposes the entire grid. On terrain only low openings are
  // allowed to disappear, with no change to the axes or the upper levels.
  const columns = new Map();
  for (const cell of flat) {
    const {l,r,b:bottom,t,row,axis} = cell;
    assert.ok([l,r,bottom,t].every(Number.isFinite),id+' invalid cell');
    assert.ok(l>=0 && l<r && r<=len && bottom>0 && bottom<t && t<b.h,id+' outside wall');
    assert.ok(Number.isInteger(row) && row>=(cell.cellar?-1:0) && row<info.floors,id+' invalid floor');
    if(cell.cellar){
      if(edge.ref?.cellar)assert.ok(edge.ref.cellar.some(x=>close(x,(l+r)/2)));
      assert.ok(row===-1 && axis<0 && !cell.balcony);
      assert.ok(t<info.basement.cut && info.basement.cut<info.sill-.85);
      continue;
    }
    assert.ok(close(t,info.sill+row*info.pitch+info.windowHeight),id+' inconsistent floor height');
    if (!columns.has(axis)) columns.set(axis,[]);
    columns.get(axis).push(cell);
  }
  for (const stack of columns.values()) {
    stack.sort((a,b)=>a.row-b.row);
    assert.equal(stack.length,info.floors,id+' incomplete window stack');
    const top = stack.at(-1);
    for (const [j,cell] of stack.entries()) {
      assert.equal(cell.row,j,id+' non-contiguous stack');
      assert.ok(close(cell.l,top.l) && close(cell.r,top.r),id+' changing window axis or width');
      if (j>0) {
        assert.ok(stack[j-1].t < cell.b,id+' vertical overlap');
        assert.equal(cell.balcony,top.balcony,id+' broken balcony stack');
        if (cell.balcony) assert.ok(close(cell.deck,top.deck),id+' changing balcony width');
      }
    }
  }
  for (const grid of [flat,cells]) checkClearance(grid,info.floors,len,id);
  const actual = new Map(cells.map(cell=>[cell.axis+'/'+cell.row,cell]));

  assert.equal(actual.size,cells.length,id+' duplicate window');
  for (const cell of flat) {
    const key = cell.axis+'/'+cell.row;
    const c = actual.get(key);
    const floor = ground((cell.l+cell.r)*.5);
    if (!c) {
      assert.ok(cell.b<floor+.11,id+' missing above-ground window');
      continue;
    }
    assert.ok(close(c.l,cell.l) && close(c.r,cell.r) && close(c.t,cell.t),id+' terrain shifts axis');
    assert.ok(c.b>=floor+.1-tol && c.b<c.t,id+' underground opening');
    if (c.balcony!==cell.balcony) {
      // A downhill slope can expose a usable ground-floor deck.
      if (c.balcony) assert.ok(c.row===0 && floor<0 && c.b>floor+1.12,id+' extra deck');
      else assert.ok(cell.b<=floor+1.12,id+' unexplained balcony change');
    }
    actual.delete(key);
  }
  assert.equal(actual.size,0,id+' extra opening on terrain');
  if (cells.length) stats.glazed++;
  stats.columns += columns.size;
  stats.windows += cells.length;
  stats.balconies += cells.filter(cell=>cell.balcony).length;
}

function checkClearance(grid,floors,len,id) {
  const rows = Array.from({length:floors+1},()=>[]);
  for (const cell of grid) rows[cell.row+1].push(cell);
  for (const row of rows) {
    row.sort((a,b)=>a.l-b.l);
    let cursor = 0;
    for (const cell of row) {
      const centre = (cell.l+cell.r)*.5;
      const half = .5*Math.max(cell.r-cell.l, cell.balcony ? cell.deck : 0);
      assert.ok(centre-half>=cursor-tol && centre+half<=len+tol,id+' overlap or deck beyond corner');
      cursor = centre+half;
    }
  }
}

for (const b of blocks) {
  const info = blockInfo(b), blind = blindEdges(b);
  assert.equal(info.edges.length,b.p.length);
  assert.ok(Number.isInteger(info.floors) && info.floors>0 && info.pitch>info.windowHeight,b.i);
  const portal=b.i===4529?{limits:i=>[15,32,33].includes(i)}:null;
  const terrain=(x,z)=>dem.surfaceAt(x,z)-(b.yg+.14);
  const door=blockEntrance(b,details.entrances[b.i],terrain,portal);
  assert.ok(door,b.i+' missing entrance');
  for(const d of door.positions??[door]){
    const e=info.edges[d.edge],id=b.i+'_'+d.edge;
    assert.ok((!blind.has(d.edge) || d.confirmed && b.series) && !portal?.limits(d.edge),id+' invalid entrance');
    assert.ok(!e.ref?.landing && !e.party,id+' door through lift or party wall');
    if(d.span){
      const next=info.edges[(d.edge+1)%info.edges.length];
      assert.ok(close(d.span,e.len+next.len),id+' split door span');
      assert.ok(e.tx*next.tx+e.tz*next.tz>.99,id+' door straddles a corner');
    }
  }
  const before = stats.windows;
  for (const edge of info.edges) checkFace(b,info,edge,blind);
  assert.ok(stats.windows>before,b.i+' has no windows');
}
assert.ok(stats.blocks && stats.blind && stats.balconies);
console.log(stats);
