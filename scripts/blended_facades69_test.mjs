import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,MeshStandardMaterial} from 'three';
import {wallCamera} from '../src/engine/wallComparison.js';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderSobotkaOffice} from '../src/engine/sobotkaOffices.js';
import {renderMeasuredFront} from '../src/engine/measuredFronts.js';
import blends from '../src/data/wall-blends.json' with {type:'json'};

const data=k=>JSON.parse(readFileSync(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(data('rimavska-sobota-dem'));
const models=data('rs-buildings-3d').filter(b=>b.i===5778);
addSobotka(models,[],dem);
useMeasuredHeights(models,data('rs-bu'),{});
const office=models.find(b=>b.i===6258);
const source=blends['6258_2'];
const {camera}=wallCamera(office,2,source);
const pixel=p=>{
  const v=new Vector3(...p).project(camera);
  return [(1+v.x)*267/2,(1-v.y)*122/2];
};
const windows=[];
assert.ok(renderSobotkaOffice(office,2,{
  addTri(){},
  addQuad(k,a,b,c){
    if(k==='sashPane')windows.push([pixel(a),pixel(c)]);
  }
},dem));
// Four manually located edges in the recovered frame, including the
// narrow single light at the top centre and the unequal pair below.
assert.equal(windows.length,5);
for(const [i,[l,r,t,b]] of [[21,64,73,102],[161,191,73,102],[39,70,4,32],
  [92,111,4,32],[134,163,4,32]].entries()){
  const [[x,y],[u,v]]=windows[i];
  assert.ok(Math.max(Math.abs(x-l),Math.abs(u-r),Math.abs(y-b),Math.abs(v-t))<2,i);
}
assert.equal(wallCamera(office,2,{...source,shiftAlong:NaN}),null);
const hall=models.find(b=>b.i===5778),seen=[];
const words=[];
const ctx={measureText:()=>({width:200}),fillText:s=>words.push(s),translate(){},scale(){},save(){},restore(){}};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const mats=new Proxy({},{get:(target,k)=>target[k]??=new MeshStandardMaterial({name:k})});
const builder={
  addPanel(){},
  addQuad(key,...points){
    const ps=points.slice(0,4);
    assert.ok(ps.flat().every(Number.isFinite));
    seen.push({key,ps});
  }
};
assert.ok(renderMeasuredFront(hall,0,builder,hall.yg+.14,dem,mats));
assert.deepEqual(words,['VODA','KÚRENIE']);
const count=k=>seen.filter(p=>p.key===k).length;
assert.equal(count('supplyLetters69'),2);
assert.equal(count('garageWall'),1);
assert.equal(count('winGlassModern'),10);
const hallCamera=wallCamera(hall,0,blends['5778_0']).camera;
const axes=seen.filter(p=>p.key==='winGlassModern'||p.key==='garageWall').map(({ps})=>{
  const v=new Vector3(...ps[0]).lerp(new Vector3(...ps[2]),.5).project(hallCamera);
  return (v.x+1)*256;
});
axes.sort((x,y)=>x-y);
for(const [i,x] of [22,69,116,162,210,256,303,348,396,443,489].entries())assert.ok(Math.abs(axes[i]-x)<3,i);
console.log('Sobôtka: five apertures. Supply hall: 11 openings and both text locations.');
