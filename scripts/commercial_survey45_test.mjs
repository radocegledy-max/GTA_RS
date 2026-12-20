import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {commercialHeights45,commercialFronts45,prepareCommercial45,
  renderCommercialRoof45,renderCommercial45} from '../src/engine/commercialSurvey45.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades');
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const original=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const blocks=new Map(models.map(b=>[b.i,b]));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const ids=new Set([...Object.keys(commercialHeights45).map(Number),...commercialFronts45.map(k=>+k.split('_')[0])]);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
let glazing=0,sections=0;
for(const id of ids){
  const b=blocks.get(id),base=b.yg+.14,top=commercialHeights45[id];
  const copy=structuredClone(b);
  prepareCommercial45([b]);
  assert.deepEqual(b,copy);
  assert.deepEqual(b.p,original.get(id));
  if(top!=null){
    assert.equal(b.estimate.source,'scan');
    assert.ok(Math.abs((b.surveyRidge??b.h+.42)-top)<1e-5,id+' top');
  }
  if(b.commercial45){
    sections++;
    let highest=-Infinity,coverage=0;
    assert.equal(renderCommercialRoof45(b,{
      addQuad(){},
      addTri(k,a,c,d){
        assert.ok([a,c,d].flat().every(Number.isFinite));
        if(!k.includes('roof'))return;
        highest=Math.max(highest,a[1],c[1],d[1]);
        coverage+=area([a,c,d].map(([x,,z])=>[x,z]));
      },
    },b.h,b.r),true);
    // Registered SRF1 returns and HRES distinguish the 26.84 m² open
    // yard on #2792. The registered parcel stays in the source layer.
    // The rear wing at #2780 is present in SRF1 and HRES only.
    const expectedArea=area(b.p)+(id===2780?107.69016476:id===2792?-26.84268109:0);
    assert.ok(Math.abs(coverage-expectedArea)<.003,id+' roof area '+coverage+' / '+expectedArea);
    assert.ok(Math.abs(highest-top)<.02,id+' roof top '+highest+' / '+top);
  }
  const edges=commercialFronts45.filter(k=>k.startsWith(id+'_')).map(k=>+k.split('_')[1]);
  let expected=0,actual=0,collisions=0;
  for(const i of edges){
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const windows=[];
    assert.ok(renderCommercial45(b,i,{
      addPanel(){},
      addQuad(k,p,q,r,s){
        assert.ok([p,q,r,s].flat().every(Number.isFinite));
        if(k!=='sashPane')return;
        const u=P=>((P[0]-x)*(a-x)+(P[2]-z)*(c-z))/len;
        const l=u(p),t=r[1],right=u(r),low=p[1];
        assert.ok(l>=.03&&right<=len-.03&&low<t&&l<right,id+'_'+i);
        assert.ok(windows.every(([L,R,S,T])=>l>=R||right<=L||low>=T||t<=S),id+' overlaps');
        windows.push([l,right,low,t]);
        expected++;
      },
    },base,dem),id+'_'+i);
  }
  // The two older sash plans for 1608_4 and _6 are still checked above.
  // The final model uses the two steel gates and six grille windows on
  // 1608_2, _4 and _6. Check actual positions and window material.
  const grilles=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addTri(){},addQuad(key,p,q,r,s){
      if(key==='sashPane')actual++;
      if(id===1608&&key==='winGlassModern'){
        assert.ok([p,q,r,s].flat().every(Number.isFinite));
        grilles.push([(p[0]+r[0])*.5,(p[2]+r[2])*.5]);
      }
    },
  },{addPolygon(){collisions++;}},scan);
  if(id===1608){
    assert.equal(expected,6);
    assert.equal(actual,0,'obsolete 1608 panes layered under new grilles');
    for(const [i,centres]of [[2,[7.63]],[4,[2.07,8.57]],[6,[1.66,3.97,6.38]]]){
      const [x,z]=b.p[i],[u,v]=b.p[i+1],a=u-x,c=v-z,L=Math.hypot(a,c);
      for(const mid of centres){
        const index=grilles.findIndex(([X,Z])=>
          Math.abs(((X-x)*a+(Z-z)*c)/L-mid)<.01&&Math.abs(((Z-z)*a-(X-x)*c)/L+.124)<.01);
        assert.ok(index>=0,'1608_'+i+' grille at '+mid);
        grilles.splice(index,1);
        actual++;
      }
    }
    assert.equal(grilles.length,0);
  }
  assert.equal(actual,expected,id+' dispatch');
  assert.equal(collisions,id===3668?3:(id===2774||id===3301||id===2802)?2:1,id+' collider');
  glazing+=actual;
}
console.log({models:ids.size,walls:commercialFronts45.length,glazing,heights:Object.keys(commercialHeights45).length,sections});

// Passes 40 and 48 independently resolve the lower eave. Edge 1
// has a dark opening in the triangular infill, not another window row.
const hall=blocks.get(1608),base4006=hall.yg+.14;
assert.equal(hall.h,3.66);assert.equal(hall.rise,3.10);
for(const i of [2,4,6])assert.ok(scan.photoKeys.includes('1608_'+i));
const [[x,z],[a,c]]=hall.p.slice(1,3),width=Math.hypot(a-x,c-z);
const depth=([u,,v])=>((v-z)*(a-x)-(u-x)*(c-z))/width;
let covered4006=0,recess4006=0,green4006=0;
buildLoD3Buildings([hall],dem,mats,{
  addPanel(){},
  addQuad(k,p,q,r,s,uv,v,w,t,n,colour){
    if(k!=='plasterClean')return;
    if([p,q,r,s].every(pt=>Math.abs(depth(pt)+.12)<.001)&&Math.abs(p[1]-base4006-3.70)<.001){
      assert.ok(Math.abs(r[1]-base4006-4.94)<.001);recess4006++;
    }
    if(colour&&new THREE.Color().fromArray(colour).getHexString()==='649487')green4006++;
  },
  addTri(k,p,q,r){
    if(k==='plasterClean'&&[p,q,r].every(pt=>Math.abs(depth(pt))<.001&&pt[1]>base4006+3.65)){
      covered4006+=new THREE.Triangle(...[p,q,r].map(pt=>new THREE.Vector3(...pt))).getArea();
    }
  }
},{addPolygon(){}},scan);
assert.equal(recess4006,1);assert.equal(green4006,1);
assert.ok(Math.abs(covered4006-width*3.10/2+.55*1.24)<.00001);
