import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {elevations} from '../src/engine/squareElevations.js';
import {centreElevation} from '../src/engine/centreFronts.js';
import {historicElevation} from '../src/engine/historicFronts.js';
import {buildElevation,squareBays} from '../src/engine/squareMasonry.js';
import {renderSquareDetails61} from '../src/engine/squareDetails61.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const cases=[
  [2172,3,'door shop shop shop shop',5],
  [2172,5,'shop shop shop shop shop door shop',8],
  [2174,4,'shop door shop shop',5],
  [2175,7,'portal shop door shop',4],
  [2184,1,'portal window window window window',3],
  [2184,2,'window window window window window door window window',8],
  [2185,7,'shop door shop shop',5],
  [3117,0,'door shop',3],
  [3117,1,'arch portal arch',6],
];
const area=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
const signature=(material,...points)=>material+points.flat().map(n=>n.toFixed(5)).join(',');
const ids=new Set(cases.map(([id])=>id));
let panes=0,details=0;
for(const id of ids){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  assert.deepEqual(b.p,old.p);
  const initial=JSON.stringify([b.p,b.h,b.rf,b.rise,b.yg]);
  const check=new Set(),base=b.yg+.14;
  for(const [,i,ground,upper] of cases.filter(row=>row[0]===id)){
    const k=id+'_'+i;
    assert.ok(atlas.facades[k],k);
    assert.ok(!(b.f[i]&1),k);
    const plan=elevations[k]??historicElevation(b,i)??centreElevation(b,i);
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
    const groundBays=bays.filter(q=>!q.floor);
    if(k==='2185_7'){
      assert.ok(groundBays.every(q=>q.t<2.6));
      assert.ok(Math.abs(groundBays[1].l+groundBays[1].r-10.12)<.001);
    }
    if(k==='2184_2')assert.equal(groundBays[5].t,2.38);
    if(k==='2172_3')assert.equal(plan.balcony.depth,1.22);
    if(k==='3117_0')assert.ok(groundBays[1].l>3&&groundBays[0].r<2.8);
    let glass=0;
    const builder={addPanel(m,p){check.add(signature(m,...p));},addTri(m,a,c,d){ check.add(signature(m,a,c,d)); },addQuad(m,a,c,d,e){
      if(m==='sashPane')glass++;
      check.add(signature(m,a,c,d,e));
    }};
    buildElevation(builder,plan,id,[x,z],[tx,tz],n,len,base,b.h,terrain);
    assert.equal(glass,bays.length,k);
    panes+=glass;
    for(const scale of [1,.73,1.16]){
      let n=0;
      const relief={addQuad(m,...args){
        const points=args.slice(0,4);
        assert.ok(args.flat().every(Number.isFinite),k);
        for(const [xx,yy,zz] of points){
          const local=(xx-x)*tx+(zz-z)*tz;
          assert.ok(local>=-.001 && local<=len+.001,k+' '+local+' / '+len);
          assert.ok(yy>=base-.001 && yy<base+scale*b.h+(plan.pediment?.h??0)+.001,k);
          const d=(zz-z)*tx-(xx-x)*tz;
          assert.ok(d>=-.29&&d<=(plan.balcony?.depth??.46)+.06,k);
        }
        const [a,c,d,e]=points;
        assert.ok(area(a,c,d)>1e-8 && area(a,d,e)>1e-8,k);
        n++;
        if(scale===1)check.add(signature(m,a,c,d,e));
      }};
      renderSquareDetails61({...b,h:scale*b.h},i,relief,base,plan);
      assert.ok(n>12,k);
      if(scale===1)details+=n;
    }
    for(const excluded of [{...b,zbgis:true},{...b,f:b.f.map(()=>1)},{...b,i:0}])
      renderSquareDetails61(excluded,i,{addQuad:()=>assert.fail(k)},base,plan);
  }
  let collision=0;
  buildLoD3Buildings([b],dem,mats,{
    addQuad(m,a,c,d,e){check.delete(signature(m,a,c,d,e));},
    addTri(m,a,c,d){check.delete(signature(m,a,c,d));},addPanel(m,p){check.delete(signature(m,...p));},
  },{addPolygon(outline){assert.deepEqual(outline,b.p);collision++;}},atlas);
  assert.equal(check.size,0,'Production dispatch '+id+': '+[...check][0]);
  assert.equal(collision,1);
  assert.equal(initial,JSON.stringify([b.p,b.h,b.rf,b.rise,b.yg]));
}
console.log({walls:cases.length,buildings:ids.size,panes,details});
