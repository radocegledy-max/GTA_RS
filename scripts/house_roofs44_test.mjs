import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import records from '../src/data/house-roofs44.json' with {type:'json'};
import oldGables from '../src/data/house-gables.json' with {type:'json'};
import oldSections from '../src/data/house-sections.json' with {type:'json'};
import oldReviews from '../src/data/house-roof-review.json' with {type:'json'};
import albedo from '../src/data/roof-albedo.json' with {type:'json'};
import {prepareHouseRoofs44,renderHouseRoof44} from '../src/engine/houseRoofs44.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), survey=read('rs-bu');
const originalRoofs=new Map(models.map(b=>[b.i,b.rf]));
const dem=new DemField(read('rimavska-sobota-dem'));
const audit=new Map(read('rs-city-audit').buildings.map(b=>[b.id,b]));
useMeasuredHeights(models,survey,read('rs-scan-facades').facades,read('rs-height-estimates'));
const before=JSON.stringify(models.map(b=>[b.i,b.h,b.rise,b.yg,b.p,b.rf]));
prepareHouseRoofs44(models);
assert.equal(before,JSON.stringify(models.map(b=>[b.i,b.h,b.rise,b.yg,b.p,b.rf])));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
function area(pts){
  return Math.abs(pts.reduce((a,[x,z],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    return a+x*v-z*u;
  },0)/2);
}
let changed=0, finishes=0, meshes=0, gables=0, cells=0, oldLoss=0,newLoss=0;
for(const current of models) {
  // Keep the original mesh topology test on all source rings. The new
  // section surfaces are checked in house_fronts55 and street_survey55.
  let b=current;
  if(current.i===2758 && current.streetSurvey55)
    b={...current,...current.streetSurvey55.previous,streetSurvey55:null,sectionEave:null};
  if([1128,1503,2571,2806,2913,2920,4636,4943].includes(current.i)){
    assert.equal(current.roof46.crest,current.surveyRidge,current.i);
    assert.ok(Math.abs(current.roof46.crest-audit.get(current.i).top)<.006,current.i);
    b={...current,rf:originalRoofs.get(current.i),roof46:null,sectionEave:null};
  }
  const ref=records[b.i];
  if(!ref){
    assert.ok(!b.roofFinish44 && !b.roofMesh44);
    continue;
  }
  assert.equal(b.c,'house');
  assert.ok(!oldGables[b.i] && !oldReviews[b.i] && !oldSections[b.i]);
  const {mesh,finish}=ref;
  if(finish){
    // The later SRF1 pass found flat parapets on two houses. Keep the
    // earlier measured colour reference for the editor.
    assert.equal(b.r,[2147,4332].includes(b.i)?'roofFlatWhite':finish.key,b.i);
    if([2147,4332].includes(b.i)){
      assert.deepEqual(b.roofFinish44.refs,finish.refs);
      assert.equal(b.roofFinish44.key,b.r);
    }else assert.deepEqual(b.roofFinish44,finish);
    assert.ok(finish.refs.gku && (finish.refs.ortho || finish.refs.srf));
    assert.notEqual(b.originalRoof,b.r);
    const linear=value=>value<.04045?value/12.92:((value+.055)/1.055)**2.4;
    for(let i=0;i<3;i++){
      const target=linear(Math.min(207,Math.max(45,.89*finish.refs.gku[i]+7))/255);
      const measured=albedo[b.r][i]*b.roofFinish44.rgb[i];
      assert.ok(Math.abs(target-measured)<.075,b.i+' colour');
    }
    finishes++;
  }
  if(mesh){
    assert.deepEqual(b.roofMesh44,mesh);
    assert.ok(mesh.old-mesh.new>=10 && mesh.tested>=26,b.i+' withheld cells');
    cells+=mesh.tested;
    oldLoss+=mesh.old*mesh.tested;
    newLoss+=mesh.new*mesh.tested;
    meshes++;
    gables+=mesh.ends.length;
    const shifted=[];
    assert.ok(renderHouseRoof44(b,19.5,{
      addQuad(){},addTri(k,a,c,d){if(k==='roof')shifted.push(a,c,d);}
    },'roof'));
    const rise=audit.get(b.i).top-audit.get(b.i).h;
    assert.ok(Math.abs(Math.max(...shifted.map(p=>p[1]))-19.5-rise)<.012,b.i+' edit');
    assert.equal(renderHouseRoof44({...b,rf:{m:'flat'}}),false);
  }
  const roof=[],gable=[];
  let collisions=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(){},
    addTri(key,a,c,d,u,v,w,n,rgb){
      if(key.toLowerCase().includes('roof') && key!=='roofSoffit'){
        assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
        if(finish){
          assert.equal(key,'rs_'+b.r);
          assert.deepEqual(rgb,b.roofFinish44.rgb,b.i+' rendered colour');
        }
        roof.push([a,c,d]);
      }else if(key==='plasterClean')gable.push([a,c,d]);
    }
  },{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}});
  assert.equal(collisions,1,b.i);
  assert.ok(roof.length>0,b.i);
  if(mesh){
    const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
    assert.ok(Math.abs(coverage-area(b.rf.e))<.002,b.i+' roof coverage');
    assert.equal(gable.length,mesh.ends.length,b.i+' end walls');
    const top=Math.max(...roof.flat().map(p=>p[1]));
    assert.ok(Math.abs(top-b.yg-.14-audit.get(b.i).top)<.012,b.i+' height');
    // Every interior edge has a mate. A single edge is allowed only on
    // the outer outline or on the two open ends of an actual gable.
    const edges=new Map();
    for(const t of roof)for(let j=0;j<3;j++){
      const k=[t[j].join(','),t[(j+1)%3].join(',')].sort().join('|');
      edges.set(k,(edges.get(k)??0)+1);
    }
    assert.ok([...edges.values()].every(n=>n===1||n===2));
    assert.equal([...edges.values()].filter(n=>n===1).length,b.p.length+mesh.ends.length,b.i);
  }
  changed++;
}
assert.equal(changed,Object.keys(records).length);
assert.ok(finishes>=190 && meshes>=75);
console.log({changed,finishes,meshes,gables,cells,oldCm:oldLoss/cells,newCm:newLoss/cells});
