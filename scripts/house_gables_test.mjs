import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {roofRise,prepareSurveyBase,useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderHouseGable} from '../src/engine/houseGables.js';
import {DemField} from '../src/engine/dem.js';
import gables from '../src/data/house-gables.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), survey=read('rs-bu');
const original5347=structuredClone(models.find(b=>b.i===5347));
const originalRoofs=new Map(models.map(b=>[b.i,b.rf]));
const dem=new DemField(read('rimavska-sobota-dem'));
const audit=new Map(read('rs-city-audit').buildings.map(b=>[b.id,b]));
useMeasuredHeights(models,survey,read('rs-scan-facades').facades,read('rs-height-estimates'));
const earlier=read('rs-buildings-3d').filter(b=>gables[b.i]&&models.find(q=>q.i===b.i)?.cloudRoof90);
prepareSurveyBase(earlier,survey,read('rs-scan-facades').facades,read('rs-height-estimates'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
function area(pts){
  return Math.abs(pts.reduce((a,[x,z],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    return a+x*v-z*u;
  },0)/2);
}
let changed=0, strong=0, aerial=0, checked=0;
const gains=[];
for(const current of models) {
  let b=current;
  const ref=gables[b.i];
  if(!ref){
    assert.equal(renderHouseGable(b),false);
    continue;
  }
  if(b.i===5347){
    // Public services wing on Škultétyho. Preserve the earlier full-gable
    // fixture below as well as the new partial hip in skultetyho72_test.
    assert.equal(b.c,'civic');
    assert.ok(b.skultetyho72);
    assert.equal(b.use,'publicServices');
    assert.equal(b.surveyRidge,10.99);
    assert.equal(renderHouseGable(b),false);
    b=original5347;
  }
  assert.equal(b.c,'house');
  const {edge,contrast,srf}=ref;
  assert.ok(edge===0 || edge===1);
  assert.ok(contrast || srf?.strong);
  if(contrast){
    assert.equal(contrast.length,4);
    assert.ok(contrast.every(t=>Math.sign(t)===Math.sign(contrast[0]) && Math.abs(t)>=14));
    aerial++;
  }
  if(srf){
    assert.ok(srf.before>srf.after,b.i);
    gains.push(srf.before-srf.after);
    checked++;
    if(srf.strong){
      assert.ok(Math.min(...srf.cells)>=3 && srf.after<=45);
      strong++;
    }
  }
  if(b.i===1613 || b.i===3038){
    // Gables now meet the checked civic roof planes (civic50_test).
    assert.equal(b.surveyRidge,b.i===1613?4.92:4.99);
    assert.ok(b.civicRoof50);
    continue;
  }
  if(b.i===5165){
    // Registered slopes replace the symmetric gable, keeping the same
    // polygon and an editable roof measured above the street.
    assert.equal(b.sectionEave,7.34);
    assert.equal(b.roof53.crest,12.0585);
    assert.equal(b.surveyRidge,b.roof53.crest);
    assert.equal(renderHouseGable(b),false);
    continue;
  }
  if(b.i===1949){
    // Full 3D section now replaces the old symmetric four-triangle fit.
    // Its exact area and height are tested in house_sections49_test.
    assert.ok(b.sectionEave && b.roof46);
    assert.equal(renderHouseGable(b),false);
    continue;
  }
  let row=b.i===5347?{h:3.8,top:6.82}:audit.get(b.i);
  if(b.i===3160){
    // The skewed profile and recessed west gable replace the original
    // simple gable. mlynska3160_test exercises the active renderer.
    assert.equal(b.h,9.74);
    assert.equal(row.h,b.h);
    assert.equal(b.surveyRidge,12.88);
    assert.equal(row.top,b.surveyRidge);
    assert.ok(b.mlynska3160);
    assert.equal(renderHouseGable(b),false);
    row={h:8.71,top:12.55};
    b={...b,mlynska3160:false,rf:originalRoofs.get(b.i),h:row.h,rise:3.84,surveyRidge:row.top};
  }
  if(b.i===1710){
    // The full scene installs both Okružná wings in addOutbuildings.
    // This fixture deliberately loads the original model without that pass.
    // Exercise its old gable and height edits alongside the new survey.
    const fit=JSON.parse(readFileSync(new URL('../src/data/okruzna123.json',import.meta.url))).find(q=>q.i===1710);
    assert.deepEqual(row.buFootprint,fit.official);
    assert.equal(row.h,fit.section.h);
    assert.ok(Math.abs(row.top-fit.section.crest)<.005);
    assert.deepEqual(b.p,fit.old);
    row={h:5.95,top:9.07};
    assert.equal(b.h,row.h);
  }
  if(b.i===1214){
    // Office on Športová: reprojected to its BU ring with a red gable.
    assert.equal(row.category,'commercial');
    assert.deepEqual(row.buFootprint,b.p);
    assert.ok(Math.abs(row.top-row.h-1.68)<.01);
    row={h:3.25,top:5.90};
    assert.equal(b.h,row.h);
  }
  if(b.i===5645||b.i===5647){
    // The two C 506 warehouse ridges appeared as contrasting slopes
    // in the original coarse aerial test. HRES resolves both barrels.
    // outer_halls_test also verifies all 16 slopes of each new roof.
    assert.equal(row.category,'industrial');
    assert.ok(Math.abs(row.top-row.h-4.7)<.01);
    assert.deepEqual(row.buFootprint,b.p);
    assert.equal(row.top,row.referenceTop);
    row=b.i===5645?{h:2.94,top:6.14}:{h:1.98,top:5.15};
    assert.equal(row.h,b.h);
  }
  if (b.i===2777) {
    // The shop now has a pierced plaster gable and two dormers.
    // Its two upper planes meet the actual wall edges, not the former
    // overhanging hip ring. Check both the new mesh and old fixture.
    assert.ok(b.front62);
    assert.equal(b.h,3.34);
    assert.equal(b.surveyRidge,8.61);
    assert.equal(row.h,b.h);
    assert.equal(row.top,b.surveyRidge);
    const sheets=[],panels=[];
    buildLoD3Buildings([b],dem,mats,{
      addPanel(key,p){panels.push(p);},addQuad(){},
      addTri(key,a,c,d){
        if(key.toLowerCase().includes('roof')&&key!=='roofSoffit')sheets.push([a,c,d]);
      }
    },{addPolygon(p){assert.deepEqual(p,b.p);}});
    assert.equal(sheets.length,4);
    assert.ok(Math.abs(sheets.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0)-area(b.p))<.0001);
    const heights=sheets.flat().map(p=>p[1]-b.yg-.14);
    assert.ok(Math.abs(Math.min(...heights)-b.h)<.001);
    assert.ok(Math.abs(Math.max(...heights)-b.surveyRidge)<.001);
    const attic=panels.find(p=>p.length===8&&p[0][1]>b.yg+3);
    assert.ok(attic);
    const y=attic.slice(4).map(p=>p[1]-b.yg-.14);
    assert.ok(Math.abs(Math.min(...y)-5.03)<.001);
    assert.ok(Math.abs(Math.max(...y)-5.66)<.001);
    assert.equal(renderHouseGable(b),false);
    b={...b,front62:false,rf:originalRoofs.get(b.i),h:5.09,rise:row.top-5.09};
  }
  if (b.i===2670) {
    // Mládeže 929/27 has a front dormer. Its full section renders first,
    // with opening clearances and coverage exercised in house_fronts59.
    assert.equal(b.h,4.29);
    assert.equal(b.sectionEave,b.h);
    assert.equal(b.roof46.crest,b.surveyRidge);
    assert.equal(renderHouseGable(b),false);
    // Keep the original gable fixture and its editor translation checks.
    const [h,top]=b.roof46.previous;
    row={h,top};
    b={...b,h,rise:top-h,surveyRidge:top,rf:originalRoofs.get(b.i),
       sectionEave:null,roof46:null};
  }
  if(b.cloudRoof90){
    // Check the installed section, then exercise the superseded gable
    // and its edit path on the original eave datum.
    assert.equal(renderHouseGable(b),false);
    assert.equal(b.h,row.h);
    // Structural height includes the surveyed chimney caps, but excludes aerials.
    const caps={13:6.25,1199:10.69,1414:9.40,5033:9.08,5036:10.54};
    const ridge=b.cloudRoof90.crest;
    assert.equal(b.surveyRidge,ridge);
    assert.ok(Math.abs((row.structureTop??row.top)-Math.max(ridge,caps[b.i]??0))<.012,b.i);
    const old=earlier.find(q=>q.i===b.i);
    assert.equal(old.h,b.cloudRoof90.previous);
    b=old;
    row={h:b.h,top:b.surveyRidge??(b.h+(b.rise??roofRise(b)))};
  }
  assert.ok(!b.airborneRoof && !b.zbgis && !b.sectionEave);
  const roof=[],gable=[];
  let collisions=0,antenna=false,mast=-Infinity;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    antennaPass(value){assert.notEqual(antenna,value);antenna=value;},
    addQuad(key,...args){
      if(antenna)mast=Math.max(mast,...args.slice(0,4).map(p=>p[1]));
    },
    addTri(key,a,c,d,u,v,w){
      if(key.toLowerCase().includes('roof') && key!=='roofSoffit'){
        assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
        roof.push([a,c,d]);
      }else if(key==='plasterClean')gable.push([a,c,d]);
    }
  },{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}});
  assert.equal(collisions,1,b.i);
  assert.equal(roof.length,4,b.i);
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.rf.e))<.0001,b.i);
  const top=Math.max(...roof.flat().map(p=>p[1]));
  assert.equal(antenna,false);
  // A mast above a ridge has its own bound in the city report.
  assert.ok(Math.abs(top-b.yg-.14-(row.structureTop??row.top))<.012,b.i+' peak mismatch');
  if(row.structureTop!=null){
    assert.ok(mast>top,b.i+' roof below aerial');
    assert.ok(Math.abs(mast-b.yg-.14-row.top)<.006,b.i+' aerial tip');
  }
  for(const j of [edge+1,(edge+3)%4]){
    const [x,z]=b.rf.e[j],[u,v]=b.rf.e[(j+1)%4];
    assert.ok(roof.flat().some(p=>Math.abs(p[1]-top)<.001 &&
      Math.hypot(p[0]-(x+u)/2,p[2]-(z+v)/2)<.0001),b.i);
    assert.ok(gable.some(t=>t[0][0]===b.p[j][0] && t[2][1]===top),b.i);
  }
  // Moving the eave in the inspector translates both the plaster closure
  // and the roof. No vertices are anchored at the old ground height.
  const shift=1.27;
  const edited=[];
  const ends=[];
  assert.equal(renderHouseGable(b,b.yg+.14+b.h+shift,{
    addQuad(){},
    addTri(key,p,q,r){if(key==='plasterClean')ends.push(r[1]);}
  },(...points)=>edited.push(...points)),true);
  assert.equal(edited.length,12);
  assert.ok(Math.abs(Math.max(...edited.map(p=>p[1]))-top-shift)<1e-6);
  assert.ok(ends.length===2 && ends.every(y=>Math.abs(y-top-shift)<1e-6));
  assert.equal(renderHouseGable({...b,rf:{m:'flat'}}),false);
  assert.equal(renderHouseGable({...b,airborneRoof:true}),false);
  changed++;
}
assert.equal(changed,Object.keys(gables).length-4);
assert.ok(changed>=75 && strong>=30 && aerial>=50);
console.log({changed,aerial,strong,checked,medianGainCm:gains.sort((a,b)=>a-b)[Math.floor(checked/2)]});
