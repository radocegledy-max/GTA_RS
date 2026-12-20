import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {barrel94} from '../src/engine/barrel94.js';
import {surveyedPanels} from '../src/engine/adstudio.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const b=models.find(q=>q.i===1127),raw=structuredClone(b);
assert.ok(atlas.photoKeys.includes('1127_0'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.ok(b.cloudRoof90.barrel&&b.r==='roofStanding85');
assert.equal(barrel94({...b,p:b.p.slice(1)},null,0,null),false);
const base=b.yg+.14,[[x,z],[a,d]]=raw.p,L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
const rings=[],roof=[],skin=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){assert.fail('Unsurveyed apertures on the barrel');},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    assert.equal(k,'plasterClean');
    const q=[a,c,d,e].map(local);
    assert.ok(q.flat().every(Number.isFinite));
    if(q.every(([,,v])=>Math.abs(v)<.016)){
      assert.equal(new Color(...col).getHexString(),'175171');
      skin.push(q);
    }
  },
  addTri(k,a,c,d){
    assert.match(k,/^(rs_)?roofStanding85$/);
    roof.push([a,c,d]);
  }
},{addPolygon(p){rings.push(p);}},atlas);
assert.deepEqual(rings,[raw.p]);
assert.equal(roof.length,68);
assert.equal(skin.filter(q=>q.some(([,,v])=>v>.01)).length,208);
assert.ok(Math.abs(Math.max(...skin.flat().map(p=>p[1]))-5.3193)<.001);
// Check the editable board against the original 215 x 76 projection.
const panels=surveyedPanels(1127);
assert.equal(panels.length,1);
const [s]=panels;
const [u,h,v]=local([s.x,dem.heightAt(s.x,s.z)+s.yOff,s.z]);
assert.ok(v>.04&&v<.13&&Math.abs(tx-Math.cos(s.rotY))<1e-6&&Math.abs(tz+Math.sin(s.rotY))<1e-6);
const bounds=[(u-s.w/2)*215/L,(u+s.w/2)*215/L,(3.8-h-s.h/2)*20,(3.8-h+s.h/2)*20];
[46,168,1,39].forEach((value,i)=>assert.ok(Math.abs(bounds[i]-value)<1.5));
console.log('1127: curved metal roof, corrugated blue front, single editable panel and BU collider checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({roof,base,bounds}));
