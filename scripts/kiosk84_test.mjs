import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {drawKiosk84,ring84,useKiosk84} from '../src/engine/kiosk84.js';

const booth=()=>[{i:2007,outbuilding:true,yg:-6,h:2.6,f:[0,0,0,0],p:[[-196.9,814.5],[-195.8,812.3],[-199.5,810.6],[-200.5,812.8]]}];

test('the petrol station shop stands on the plan of the orthophoto',()=>{
  const m=booth();
  assert.equal(useKiosk84(m),1);
  assert.deepEqual(m[0].p,ring84);
  assert.equal(m[0].f.length,ring84.length);
  assert.equal(m[0].h,4.2);
  assert.equal(useKiosk84([{i:2008}]),0);
});

test('band and openings lie on the walls and face outwards',()=>{
  const m=booth(),quads=[],boxes=[],cx=-199.5,cz=808.1;
  useKiosk84(m);
  const pool={pushBox:(...v)=>boxes.push(v)};
  assert.equal(drawKiosk84(m,{addQuad:(...v)=>quads.push(v)},{glass:pool,frame:pool}),5);
  assert.equal(quads.length,5);
  for(const q of quads){const [x,,z]=q[1],n=q[9];assert.ok((x-cx)*n[0]+(z-cz)*n[2]>0);}
  assert.ok(boxes.length>20&&boxes.flat().every(Number.isFinite));
  assert.ok(boxes.every(b=>b[1]<-6+.14+4.2&&b[1]>-6));
});

test('the step runs at start-up and the garages stay last',()=>{
  const s=readFileSync('src/main.js','utf8');
  assert.ok(s.indexOf('useKiosk84(buildings3d)')>s.indexOf('addMinorStructures'));
  assert.ok(s.indexOf('useKiosk84(buildings3d)')<s.indexOf('useGarages78(buildings3d)'));
});
