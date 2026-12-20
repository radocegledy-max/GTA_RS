import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Color,MeshStandardMaterial} from 'three';
import {BucketBuilder} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {westGarageDeck} from '../src/engine/westGarageDeck.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const counts={6222:15,6239:16,6255:9,6060:3,6488:1,6489:1};
const west=[],dem=new DemField(get('rimavska-sobota-dem'));
addSobotka(west,[],dem);
const models=west.filter(b=>counts[b.i]);
const heights=get('rs-bu'),atlas=get('rs-scan-facades');
useMeasuredHeights(models,heights,atlas.facades,get('rs-height-estimates'));
const output={};
assert.equal(models.length,Object.keys(counts).length);
for(const b of models){
  const before=structuredClone(b),edit=structuredClone(b);
  edit.p[0][0]+=.001;
  assert.equal(westGarageDeck(edit,0,{}),false);
  assert.equal(westGarageDeck({...b,west:'other'},0,{}),false);
  assert.equal(westGarageDeck({...b,rf:{m:'hip'}},0,{}),false);
  const builder=new BucketBuilder(),rings=[],panels=[];
  const mats=new Proxy({},{get:(m,k)=>m[k]??=new MeshStandardMaterial({name:k})});
  const quad=builder.addQuad.bind(builder);
  builder.addQuad=(key,...args)=>{
    if(key==='plasterClean'&&args[8][1]===1){
      const p=args.slice(0,4);
      assert.ok(p.every(v=>Math.abs(v[1]-b.yg-.14-b.h-.08)<1e-8));
      const rgb=new Color().fromArray(args[9]).convertLinearToSRGB().toArray().map(x=>Math.round(x*255));
      panels.push({xz:p.map(([x,,z])=>[x,z]),rgb});
    }
    quad(key,...args);
  };
  const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){rings.push(p)}});
  let gates=0;
  group.traverse(m=>{if(m.isInstancedMesh&&m.material.name.startsWith('gateSteel'))gates+=m.count;});
  assert.equal(gates,counts[b.i],b.i+' gates');
  assert.equal(panels.length,gates);
  assert.deepEqual(b,before);
  assert.deepEqual(rings,[b.p]);
  for(const [,bucket] of builder.buckets){
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
  }
  output[b.i]={ring:b.p,panels};
}
console.log(process.argv.includes('--json')?JSON.stringify(output):'Sobôtka · 6 garage footprints, 45 gates and roof colours.');
