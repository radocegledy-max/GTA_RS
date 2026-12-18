import {portalCollision} from './portal_collision80.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {elevations} from '../src/engine/squareElevations.js';
import {centreElevation} from '../src/engine/centreFronts.js';
import {buildElevation,squareBays} from '../src/engine/squareMasonry.js';
import {courtFacade59,renderSquareDetails59} from '../src/engine/squareDetails59.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
// Entries follow the order of the openings on the ground floor.
// 2393_4 is the projection between photos 2393_2 and 2393_6, measured
// from the SRF1 cross-section. No source photo is assumed for that wall.
const cases=[
  [2020,6,'arch portal arch',4],
  [2094,0,'shop door shop portal',5],
  [2167,1,'shop door shop portal shop door shop',7],
  [2167,3,'window window window window window',9],
  [2167,4,'door',1],
  [2167,8,'shop door shop',3],
  [2167,12,'shop door shop',3],
  [2188,7,'arch door arch',5,1.13],
  [2189,5,'shop shop shop door',4,1.23],
  [2190,0,'portal shop door shop',4],
  [2191,6,'door shop shop door',4],
  [2392,5,'portal portal portal arch',4],
  [2393,2,'shop',2],
  [2393,4,'door portal',2,1.23],
  [2393,6,'door shop',3],
  [3124,1,'shop door shop portal',4],
  [4559,4,'',0],
];
const area=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
const signature=(material,...points)=>material+points.flat().map(n=>n.toFixed(5)).join(',');
const ids=new Set(cases.map(([id])=>id));
let panes=0,blind=0,details=0,signs=0;
const lettering=[];
for(const id of ids){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  assert.deepEqual(b.p,old.p);
  const initial=JSON.stringify([b.p,b.h,b.rf,b.rise,b.yg]);
  const check=new Set(),base=b.yg+.14;
  for(const [,i,ground,upper,depth] of cases.filter(row=>row[0]===id)){
    const k=id+'_'+i;
    assert.ok(atlas.facades[k] || k==='2393_4',k);
    assert.ok(!(b.f[i]&1),k);
    const plan=elevations[k]??centreElevation(b,i)??courtFacade59(b,i);
    assert.ok(plan,k);
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],len=Math.hypot(u-x,v-z);
    const tx=(u-x)/len,tz=(v-z)/len,n=[-tz,0,tx];
    const terrain=x0=>dem.surfaceAt(x+x0*tx,z+x0*tz)-base;
    const bays=squareBays(plan,b.h,len,terrain);
    assert.equal(bays.length,plan.floors.flatMap(q=>q.openings).length,k);
    assert.equal(bays.filter(q=>q.floor===0).map(q=>q.type).join(' '),ground,k);
    assert.equal(bays.filter(q=>q.floor===1).length,upper,k);
    for(const q of bays.filter(q=>q.floor===0&&q.entry)){
      assert.ok(Math.abs(q.b-terrain((q.l+q.r)/2))<.035,k);
    }
    const blocked=bays.filter(q=>q.type==='niche').length;
    assert.equal(blocked,id===3124?16:0,k);
    blind+=blocked;
    if([2190,2094,3124].includes(id))assert.equal(plan.woodenPortal,true,k);
    if(k==='4559_4'){
      assert.equal(courtFacade59({...b,zbgis:true},i),null);
      assert.equal(courtFacade59({...b,p:[...b.p.slice(1),b.p[0]]},i),null);
    }
    if(depth){
      const o=bays.find(q=>q.entry&&q.floor);
      assert.ok(o && o.b>plan.balcony.y*b.h/plan.eave && o.b-plan.balcony.y*b.h/plan.eave<.12,k);
      assert.equal(plan.balcony.depth,depth);
    }
    let glass=0,outside=0;
    const builder={addPanel(m,p){check.add(signature(m,...p));},addTri(m,a,c,d){ check.add(signature(m,a,c,d)); },addQuad(m,a,c,d,e){
      if(m==='sashPane')glass++;
      for(const [xx,yy,zz] of [a,c,d,e])outside=Math.max(outside,(zz-z)*tx-(xx-x)*tz);
      check.add(signature(m,a,c,d,e));
    }};
    buildElevation(builder,plan,id,[x,z],[tx,tz],n,len,base,b.h,terrain);
    if(depth)assert.ok(Math.abs(outside-depth)<1e-6,k);
    assert.equal(glass,bays.length-blocked,k);
    panes+=glass;
    const relief={addQuad(m,...args){
      const points=args.slice(0,4);
      assert.ok(points.flat().every(Number.isFinite),k);
      for(const [xx,yy,zz] of points){
        const local=(xx-x)*tx+(zz-z)*tz;
        assert.ok(local>=-.001 && local<=len+.001,k+' '+local);
        assert.ok(yy>=base-.001 && yy<base+b.h+(k==='2167_1'?1.65:.001),k);
      }
      const [a,c,d,e]=points;
      assert.ok(area(a,c,d)>1e-8 && area(a,d,e)>1e-8,k);
      details++;
      check.add(signature(m,a,c,d,e));
    }};
    renderSquareDetails59(b,i,relief,base,plan,mats);
    // Verify the four cut-out text rectangles against the atlas bounds.
    const noop=()=>{};
    globalThis.document={createElement:()=>({getContext:()=>({
      fillRect:noop,save:noop,restore:noop,scale:noop,translate:noop,fillText:v=>lettering.push(v)
    })})};
    try {
      renderSquareDetails59(b,i,{addQuad(m,...v){
        if(m!=='squareLetters59')return;
        signs++;
        assert.ok(v.slice(4,8).flat().every(q=>q>0&&q<1));
      }},base,plan,mats);
    }finally{delete globalThis.document;}
  }
  let collision=0;
  buildLoD3Buildings([b],dem,mats,{
    addQuad(m,a,c,d,e){check.delete(signature(m,a,c,d,e));},
    addTri(m,a,c,d){check.delete(signature(m,a,c,d));},addPanel(m,p){check.delete(signature(m,...p));},
  },{addPolygon(outline){if(id===2020&&collision)portalCollision(b,outline);else assert.deepEqual(outline,b.p);collision++;}},atlas);
  assert.equal(check.size,0,'Production dispatch '+id+': '+[...check][0]);
  assert.equal(collision,id===2020?2:1);
  assert.equal(initial,JSON.stringify([b.p,b.h,b.rf,b.rise,b.yg]));
}
assert.deepEqual(lettering,['KNÍHKUPECTVO','KÖNYVESBOLT','KVETY   •   VIRÁG','Jedáleň','ČSOB']);
assert.deepEqual([cases.length,ids.size,panes,blind,signs],[17,11,118,16,4]);
console.log({walls:cases.length,buildings:ids.size,panes,blind,details,signs});
