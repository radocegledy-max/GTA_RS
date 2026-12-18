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
import {renderHeritage62} from '../src/engine/heritage62.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const cases=[
  [2420,11,'window window window window window window',0],
  [2420,12,'window window window window',0],
  [2421,1,'window',0],[2421,3,'window window',0],[2421,5,'window',0],
  [3020,1,'window',0],[3020,3,'window window',0],[3020,5,'window',0],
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
    if(k==='2420_11')assert.ok(groundBays[0].b>3.32 && groundBays[1].b<2.4);
    if(k==='2420_12')assert.deepEqual(plan.floors[0].openings.map(q=>q.x),[2.09,5.58,8.56,12.02]);
    if(k==='2421_3')assert.deepEqual(plan.floors[0].openings.map(q=>q.x),[1.84,3.69]);
    if(id===3020){
      assert.equal(plan.divisions,i===3?2:3);
      assert.equal(plan.floors[0].openings[0].w,i===3?1.16:1.86);
      assert.ok(groundBays.every(q=>q.b===2.17&&q.t===4.42));
    }
    let glass=0;
    const builder={addPanel(m,p){check.add(signature(m,...p));},addTri(m,a,c,d){ check.add(signature(m,a,c,d)); },addQuad(m,a,c,d,e){
      if(m==='sashPane')glass++;
      check.add(signature(m,a,c,d,e));
    }};
    buildElevation(builder,plan,id,[x,z],[tx,tz],n,len,base,b.h,terrain);
    assert.equal(glass,bays.length,k);
    panes+=glass;
    for(const scale of [1,.73,1.16]){
      let n=0,hoods=0;
      const inspect=(count,m,args)=>{
        const points=args.slice(0,count);
        assert.ok(args.flat().every(Number.isFinite),k);
        for(const [xx,yy,zz] of points){
          const local=(xx-x)*tx+(zz-z)*tz;
          assert.ok(local>=-.001 && local<=len+.001,k+' '+local+' / '+len);
          assert.ok(yy>=base-.001 && yy<base+scale*b.h+(plan.pediment?.h??0)+.001,k);
          const d=(zz-z)*tx-(xx-x)*tz;
          assert.ok(d>=-.29&&d<=(plan.balcony?.depth??.46)+.06,k);
        }
        const [a,c,d,e]=points;
        assert.ok(area(a,c,d)>1e-8 && (!e||area(a,d,e)>1e-8),k);
        n++;
        if(scale===1)check.add(signature(m,...points));
      };
      const relief={addQuad(m,...args){inspect(4,m,args);},addTri(m,...args){hoods++;inspect(3,m,args);}};
      renderHeritage62({...b,h:scale*b.h},i,relief,base,plan);
      assert.ok(n>12,k);
      assert.equal(hoods,id===3020?0:4*(id===2420?1:0)+(id===2421?groundBays.length:0),k);
      if(scale===1)details+=n;
    }
    for(const excluded of [{...b,zbgis:true},{...b,f:b.f.map(()=>1)},{...b,i:0}])
      renderHeritage62(excluded,i,{addQuad:()=>assert.fail(k)},base,plan);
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
assert.equal(panes,18);
console.log({walls:cases.length,buildings:ids.size,panes,details});
