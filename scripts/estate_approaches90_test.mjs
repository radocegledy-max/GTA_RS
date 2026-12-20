import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockEntrance} from '../src/engine/blockLayout.js';
import {shell90} from '../src/engine/estateApproaches90.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));

const expected={
  853:{total:6,stairs:3,street:[3,9,15],pullBack:true},
  856:{total:6,stairs:6,street:[29,35,41,47,53,59],pullBack:true},
  935:{total:6,stairs:3,street:[2,26,32],pullBack:true},
  928:{total:6,stairs:6,street:[4,10,16,22,29,35],pullBack:true},
  850:{total:6,stairs:6,street:[20,24,32,36,44,48],pullBack:false},
  933:{total:6,stairs:6,street:[17,23,30,36,42,49],pullBack:false},
  927:{total:7,stairs:6,street:[1,5,13,17,26,35],pullBack:false},
  3328:{total:3,stairs:3,street:[1,5,10],pullBack:false},
  3334:{total:3,stairs:3,street:[5,10,14],pullBack:false},
};

let totalFlights=0;
for(const [idStr,exp] of Object.entries(expected)){
  const id=Number(idStr);
  const raw=models.find(q=>q.i===id);
  assert.ok(raw && raw.approach90,String(id));
  const b=shell90(raw);
  assert.equal(Boolean(b.shell90),exp.pullBack,`${id} pullBack`);
  const yStreet=b.yg+.14;
  const ent=blockEntrance(b,0,(x,z)=>dem.surfaceAt(x,z)-yStreet,null);
  assert.equal(ent.positions.length,exp.total,`${id} total entries (got ${ent.positions.length})`);
  const flights=ent.stairs.filter(Boolean);
  assert.equal(flights.length,exp.stairs,`${id} stepped flights (got ${flights.length})`);
  for(const edge of exp.street){
    const idx=ent.positions.findIndex(d=>d.edge===edge);
    assert.ok(idx>=0,`${id} missing street edge ${edge}`);
    const s=ent.stairs[idx];
    assert.ok(s && s.count>=4 && s.count<=11,`${id} edge ${edge} steps=${s?.count}`);
    assert.ok(s.base-s.ground>=0.75 && s.base-s.ground<=1.75,`${id} edge ${edge} rise`);
    if(exp.pullBack) assert.equal(s.back,0,`${id} edge ${edge} open exterior flight`);
    totalFlights++;
  }
  const collect=p=>assert.ok(p.every(Number.isFinite));
  let quads=0;
  buildLoD3Buildings([raw],dem,mats,{
    addPanel(k,p){p.forEach(collect);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(collect);quads++;},
    addTri(k,a,c,d){[a,c,d].forEach(collect);}
  },{addPolygon(){},addOrientedBox(){}},atlas);
  assert.ok(quads>100,`${id} rendered quads`);
}
for(const id of [5724,5872]){
  const b=models.find(q=>q.i===id);
  const yStreet=b.yg+.14;
  const ent=blockEntrance(b,0,(x,z)=>dem.surfaceAt(x,z)-yStreet,null);
  assert.equal(ent.positions.length,4,`${id} 4 entrances`);
  assert.equal(ent.stairs.filter(Boolean).length,4,`${id} 4 flights`);
  totalFlights+=4;
}
console.log(`Verified ${Object.keys(expected).length} apartment blocks and ${totalFlights} SRF1-measured stepped entrances.`);
