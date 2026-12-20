import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {sedliacka97} from '../src/engine/sedliacka97.js';
import {surveyedPanels} from '../src/engine/adstudio.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const b=models.find(q=>q.i===1038),raw=structuredClone(b);
assert.ok(atlas.photoKeys.includes('1038_2'));
assert.equal(atlas.atlases[22],'atlas_22.jpg');
assert.deepEqual(atlas.facades['1038_2'],[22,.42065,.90747,.47437,.9519]);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.equal(b.cloudRoof90?.dormers,8);
assert.equal(sedliacka97({...b,p:b.p.slice(1)},null,0,null),false);
const base=b.yg+.14,[x,z]=raw.p[2],[a,d]=raw.p[3],L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
const rings=[],roof=[],skin=[],glass=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){assert.fail('Generic wall on measured elevation');},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const q=[a,c,d,e].map(local);
    assert.ok(q.flat().every(Number.isFinite));
    if(k==='winGlassModern')glass.push(q);
    if(col)skin.push({col:new Color(...col).getHexString(),q});
  },
  addTri(k,a,c,d){
    assert.match(k,/^(rs_)?roofTerra$/);
    roof.push([a,c,d]);
  }
},{addPolygon(p){rings.push(p);}},atlas);
assert.deepEqual(rings,[raw.p]);
assert.equal(roof.length,46);
assert.equal(glass.length,2);
assert.ok(skin.some(q=>q.col==='3e7b7f'));
assert.ok(skin.some(q=>q.col==='b6b2bb'));
const roofSide=roof.flat().map(local).filter(([u,y])=>u<.1&&y>5.3);
const peaks=Array.from(new Map(roofSide.map(q=>[q[2],q])).values()).sort((a,b)=>b[2]-a[2]);
assert.equal(peaks.length,8);
for(const [i,t] of [1.63,5.72,8.68,12.87,15.97,19.12,22.31,24.30].entries()){
  const [u,y,v]=peaks[i];
  assert.ok(Math.abs(v+t)<.01&&y>6.26&&y<6.41);
}
const stack=Math.max(...skin.flatMap(q=>q.q.map(p=>p[1])));
assert.ok(Math.abs(stack-8.05)<.001);
const panels=surveyedPanels(1038);
assert.equal(panels.length,1);
const [s]=panels;
const [u,h,v]=local([s.x,dem.heightAt(s.x,s.z)+s.yOff,s.z]);
assert.ok(v>.04&&v<.13&&Math.abs(tx-Math.cos(s.rotY))<1e-6&&Math.abs(tz+Math.sin(s.rotY))<1e-6);
const bounds=[(u-s.w/2)*111/L,(u+s.w/2)*111/L,(4.6-h-s.h/2)*20,(4.6-h+s.h/2)*20];
[26,65,9,27].forEach((value,i)=>assert.ok(Math.abs(bounds[i]-value)<1.5));
console.log('1038: eight dormers, two windows, editable sign, stack and BU collider checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({roof,base,bounds,glass,peaks,stack}));
