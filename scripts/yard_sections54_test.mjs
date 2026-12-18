import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {prepareYardSections54,renderYardSections54} from '../src/engine/yardSections54.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(get('rimavska-sobota-dem'));
const models=get('rs-buildings-3d'),scan=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=models.filter(b=>b.yardSection54);
assert.deepEqual(blocks.map(b=>b.i).sort(),[5706,5713,5835]);
const copy=structuredClone(blocks);
prepareYardSections54(blocks);
assert.deepEqual(blocks,copy);
const surface=p=>Math.abs(p.reduce((s,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];
  return s+(x*v-u*z)*.5;
},0));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of blocks){
  const base=b.yg+.14;
  for(const key of ['p','f','zbgis','y0','yg'])assert.deepEqual(before.get(b.i)[key],b[key]);
  const top={5706:3.43,5713:3.77,5835:6.64}[b.i];
  let max=0,deck=0,soffit=0,collisions=0,low=0,cap=0,strict=true;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    const a=surface(p.map(([x,,z])=>[x,z]));
    const peak=Math.max(...p.map(v=>v[1]-base));
    if(/^(rs_)?roof(Slate|Terra|FlatWhite|Bitumen)$/.test(name)){
      deck+=a;
      if(peak<1.83)low+=a;
    }
    if(name==='roofSoffit')soffit+=a;
    if(name==='roofFlatWhite')cap+=a;
    max=Math.max(max,peak);
    if(strict&&p.length===3){
      const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
      assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+b.i);
    }
  };
  const builder={addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},addTri(k,a,b,c){collect(k,[a,b,c]);},addPanel(k,p){collect(k,p);}};
  assert.ok(renderYardSections54(b,base+b.h,builder,b.r,null));
  const check=(link=0)=>{
    assert.ok(Math.abs(max-top)<1e-5,b.i+' peak '+max);
    assert.ok(Math.abs(deck-soffit-link-surface(b.p))<1e-5,b.i+' projected area '+deck+' minus '+soffit);
    if(b.i===5713)assert.ok(low>10&&low<23,b.i+' ends '+low);
    if(b.i===5835)assert.ok(soffit>17&&soffit<19&&cap-link>7&&cap-link<8);
    else assert.equal(soffit,0);
  };
  check();
  strict=false;max=deck=soffit=low=cap=0;
  const extras=[];
  const scene=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){
    if(!collisions++)assert.deepEqual(p,b.p);
    else extras.push(surface(p));
  }},scan);
  assert.equal(collisions,b.i===5835 ? 3 : 1);
  if(b.i===5835){
    // Separate surveyed link and the enclosed strip under the existing eave.
    assert.ok(Math.abs(extras[0]-14.54543)<.001);
    assert.ok(Math.abs(extras[1]-13.81657)<.001);
  }
  check(extras[0]??0);
  const gates=scene.children.filter(m=>/^gateSteel/.test(m.material?.name)).reduce((n,m)=>n+m.count,0);
  assert.equal(gates,{5706:2,5713:0,5835:0}[b.i]);
  console.log({id:b.i,deck,soffit,low,max,gates});
}
