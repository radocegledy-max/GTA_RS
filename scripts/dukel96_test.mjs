import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {dukel96} from '../src/engine/dukel96.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const b=models.find(q=>q.i===2729),raw=structuredClone(b);
assert.ok(atlas.photoKeys.includes('2729_0'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.equal(b.cloudRoof90.crest,7.6085);
assert.equal(dukel96({...b,h:5},0),false);
assert.equal(dukel96(b,2),false);
assert.equal(dukel96({...b,p:b.p.slice().reverse()},1),false);
const base=b.yg+.14;
function frame(i){
  const [x,z]=raw.p[i],[a,d]=raw.p[(i+1)%4],L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
  return ([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
}
const rings=[],roof=[],skin=[],cuts=[[],[],[],[]],dish=[],lights=[];
const local=frame(0);
buildLoD3Buildings([b],dem,mats,{
  addPanel(k,p){
    for(const i of [0,1,3]){
      const q=p.map(frame(i));
      if(q.every(([,,v])=>Math.abs(v)<.001))cuts[i].push(...q.slice(4));
    }
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const p=[a,c,d,e].map(local);
    assert.ok(p.flat().every(Number.isFinite));
    if(k==='shopGlass')lights.push(p);
    if(col)skin.push({col:new Color(...col).getHexString(),p});
  },
  addTri(k,a,c,d,s,t,u,n,col){
    if(/^(rs_)?roof/.test(k)){
      roof.push([a,c,d]);
      assert.equal(k,'rs_roofStanding85');
      assert.equal(new Color(0x3d4856).multiply(new Color(...col)).getHexString(),'778c72');
    }
    if(k==='plasterClean'&&col&&new Color(...col).getHexString()==='e1dbdf')
      dish.push([a,c,d].map(local));
  }
},{addPolygon(p){rings.push(p);}},atlas);
assert.deepEqual(rings,[raw.p]);
assert.equal(roof.length,b.cloudRoof90.t.length);
assert.deepEqual(cuts.map(q=>q.length),[8,4,0,0]);
assert.equal(dish.length,20);
assert.equal(lights.length,2);
assert.ok(skin.some(q=>q.col==='868281'));
const caps=[2.53,6.05].map(u=>{
  const q=skin.flatMap(q=>q.p).filter(([x,y,d])=>Math.abs(x-u)<.48&&Math.abs(d+5.25)<.62);
  return Math.max(...q.map(([,y])=>y));
});
[8.47,8.21].forEach((value,i)=>assert.ok(Math.abs(value-caps[i])<.015));
console.log('2729: two front windows, both returns, satellite, green hip, rooflights and two stacks checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({base,roof,cuts,lights,dish,caps}));
