import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {fucikova108} from '../src/engine/fucikova108.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;
const checked=[];
for(const [id,faces]of [[2946,[[6,[2,3]],[8,[2,2]],[10,[2,3]]]],[2920,[[0,[1,1,2,2]],[10,[2]]]]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,p=structuredClone(b.p);
  const builder=new BucketBuilder(),rings=[];
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}},scan);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[p]);
  const scene=builder.buildMeshes(mats);
  for(const [i,counts]of faces){
    const stale={...b,p:p.map(([x,z])=>[x,z+1])};
    for(const bad of [stale,{...b,h:b.h+.1},{...b,c:'garage'}])
      assert.equal(fucikova108(bad,i,{},base,{}),false);
    const [x,z]=p[i],[u,v]=p[i+1];
    const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
    const at=(s,h,material)=>{
      const start=new V(x+dx*s-dz*1.52,base+h,z+dz*s+dx*1.52);
      const q=new THREE.Raycaster(start,new V(dz,0,-dx)).intersectObject(scene,true)[0];
      assert.equal(q?.object.material.name,material,[id,i,s,h,material,q?.object.material.name]);
      return q;
    };
    const cells=b.sectionWindows[i][1];
    const row={id,i,base,p,cells,depths:[]};
    for(const [j,[l,b,r,t]]of cells.entries()){
      const w=(r-l)/counts[j],h=(t+b)/2;
      for(let k=0;k<counts[j];k++){
        const d=at(l+(k+.5)*w,h,'winGlassModern').distance-1.52;
        assert.ok(d>.175&&d<.57,[id,i,j,d]);
        if(k===0)row.depths.push(d);
        else assert.ok(Math.abs(d-row.depths[j])<.001);
        if(k)at(l+k*w,h,'plasterClean');
      }
      at(l-.11,h,'plasterClean');
      at(r+.11,h,'plasterClean');
    }
    checked.push(row);
    if(id===2946){
      const d=at(2.24,8.52,'plasterClean').distance;
      assert.ok(d>.16&&d<1.12,[i,d]);
      if(i===8)assert.ok(at(5.52,2.1,'plasterClean').distance<1.46);
    }
    if(id===2920&&i===0){
      const rgb=(a,h)=>{
        const hit=at(a,h,'plasterClean'),attr=hit.object.geometry.attributes.color;
        return new THREE.Color().fromBufferAttribute(attr,hit.face.a).getHexString();
      };
      assert.equal(rgb(4.5,.9),'e36f65');
      assert.equal(rgb(4.5,3.3),'f9b9ba');
      assert.equal(rgb(2.85,1.97),'ede9e8');
      assert.equal(rgb(4.66,2.34),'ede9e8');
    }
  }
}
if(process.argv.includes('--report'))console.log(JSON.stringify(checked));
else console.log('Fučíkova 5 and 11: 5 walls, 11 openings, 22 lights, plinth and roof edge');
