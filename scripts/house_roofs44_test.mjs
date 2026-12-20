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
import {renderHouseSection} from '../src/engine/houseSections.js';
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
// The public mesh report keeps both bounds. Compare the roof planes to
// masonry and the equipment to the complete rendered tip. Do this on
// the live survey before exercising the earlier editor fixtures below.
const roofPeak=row=>row.structureTop??row.top;
function checkAerial(b){
  const row=audit.get(b.i);
  if(row.structureTop==null)return;
  const base=b.yg+.14;
  let active=false,peak=-Infinity,masonry=-Infinity;
  const collect=pts=>{
    const height=Math.max(...pts.map(v=>v[1]-base));
    if(active)peak=Math.max(peak,height);
    else masonry=Math.max(masonry,height);
  };
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(value){assert.notEqual(active,value);active=value;},
    addQuad(key,a,c,d,e){collect([a,c,d,e]);},
    addTri(key,a,c,d){collect([a,c,d]);},
    addPanel(key,p){collect(p);},
  },{addPolygon(){}});
  assert.equal(active,false);
  assert.ok(masonry<peak,b.i+' roof below aerial');
  assert.ok(Math.abs(peak-row.top)<.006,b.i+' aerial tip');
  assert.ok(Math.abs(masonry-row.structureTop)<.006,b.i+' structure height');
}
function area(pts){
  return Math.abs(pts.reduce((a,[x,z],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    return a+x*v-z*u;
  },0)/2);
}
// A later survey can replace the roof while retaining its fitted colour.
// Exercise both the v44 topology on its source ring and the live section.
function checkSection(b) {
  const section=b.roof46;
  assert.equal(section.crest,b.surveyRidge,b.i);
  assert.equal(section.h,b.sectionEave,b.i);
  assert.ok(Math.abs(section.crest-roofPeak(audit.get(b.i)))<.006,b.i+' surveyed crest');
  const shifted=[];
  assert.ok(renderHouseSection(b,19.5,{
    addQuad(){},addTri(key,...values){if(key==='roof')shifted.push(...values.slice(0,3));}
  },'roof'),b.i+' active section');
  assert.equal(shifted.length,3*section.t.length,b.i+' shifted faces');
  assert.ok(Math.abs(Math.max(...shifted.map(p=>p[1]))-19.5-(section.crest-section.h))<.012,b.i+' shifted crest');
  const faces=[];
  let collisions=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(){},
    addTri(key,a,c,d,u,v,w){
      if(!key.toLowerCase().includes('roof') || key==='roofSoffit')return;
      assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
      faces.push([a,c,d]);
    }
  },{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}});
  assert.equal(collisions,1,b.i);
  assert.equal(faces.length,section.t.length,b.i+' section faces');
  const coverage=faces.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,b.i+' section coverage');
  const top=Math.max(...faces.flat().map(p=>p[1]));
  assert.ok(Math.abs(top-b.yg-.14-section.crest)<.012,b.i+' section height');
  // Breaklines subdivide edges. Count each interior edge twice and compare
  // the remaining boundary length with the original footprint.
  const edges=new Map();
  for(const t of faces)for(let j=0;j<3;j++){
    const [x,y,z]=t[j],[u,v,w]=t[(j+1)%3];
    const k=[[x,y,z].join(','),[u,v,w].join(',')].sort().join('|');
    const edge=edges.get(k)??{count:0,length:Math.hypot(u-x,w-z)};
    edge.count++;
    edges.set(k,edge);
  }
  let boundary=0;
  for(const edge of edges.values()){
    assert.ok(edge.count===1 || edge.count===2,b.i+' section topology');
    if(edge.count===1)boundary+=edge.length;
  }
  const perimeter=b.p.reduce((sum,[x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length];
    return sum+Math.hypot(u-x,v-z);
  },0);
  assert.ok(Math.abs(boundary-perimeter)<.002,b.i+' section perimeter');
}
let replacements=0;
let changed=0, finishes=0, meshes=0, gables=0, cells=0, oldLoss=0,newLoss=0;
for(const current of models) {
  let b=current;
  if(records[current.i])checkAerial(current);
  if(current.i===2758 && current.streetSurvey55){
    // Retest the original editor mesh at its old height. The measured
    // rear roof and chimney are exercised separately in kupelna2758.
    assert.equal(current.surveyRidge,8.44);
    assert.equal(current.streetSurvey55.previous.surveyRidge,8.18);
    b={...current,...current.streetSurvey55.previous,streetSurvey55:null,sectionEave:null};
  }
  const section=current.roof46;
  if(section && current.sectionEave && records[current.i]){
    assert.equal(section.crest,current.surveyRidge,current.i);
    if(current.i===4936){
      // Železničná 29. The two measured chimney caps project above the
      // street ridge. Verify the roof and the reported masonry separately.
      const base=current.yg+.14,caps=[];
      let ridge=-Infinity;
      const collect=(key,pts)=>{
        if(key.endsWith(current.r))ridge=Math.max(ridge,...pts.map(p=>p[1]-base));
      };
      buildLoD3Buildings([current],dem,mats,{
        addPanel(){},
        addTri(key,a,b,c){collect(key,[a,b,c]);},
        addQuad(key,a,b,c,d,u,v,w,t,n){
          collect(key,[a,b,c,d]);
          if(key==='anthraciteMetal'&&n?.[1]>.99&&a[1]>base+section.crest)
            caps.push(a[1]-base);
        },
      },{addPolygon(p){assert.deepEqual(p,current.p);}});
      assert.equal(caps.length,2);
      assert.ok(Math.abs(ridge-9.95)<.006&&Math.abs(ridge-section.crest)<.006);
      assert.ok(Math.abs(Math.min(...caps)-10.49)<.006);
      assert.ok(Math.abs(Math.max(...caps)-11.13)<.006);
      assert.ok(Math.abs(Math.max(...caps)-roofPeak(audit.get(current.i)))<.006);
    }else if(current.i===2147){
      // Check the flat roof and the cap separately. checkAerial above
      // verifies the live upper bound and the TV aerial independently.
      assert.equal(section.crest,8.46);
      assert.equal(roofPeak(audit.get(current.i)),9.74);
      const surfaces=[];
      buildLoD3Buildings([current],dem,mats,{
        addPanel(){},addQuad(){},
        addTri(key,a,b,c){if(key.endsWith(current.r))surfaces.push(a[1],b[1],c[1]);},
      },{addPolygon(p){assert.deepEqual(p,current.p);}});
      assert.ok(Math.abs(Math.max(...surfaces)-current.yg-.14-section.crest)<.006);
    }else assert.ok(Math.abs(section.crest-roofPeak(audit.get(current.i)))<.006,current.i+' section audit');
    if(records[current.i].mesh){
      checkSection(current);
      replacements++;
      const [h,top]=section.previous??[current.h,section.crest];
      b={...current,h,rise:top-h,surveyRidge:top,rf:originalRoofs.get(current.i),
        roof46:null,sectionEave:null};
    }
  }
  let target=b!==current && (section||current.i===2758) ? {h:b.h,top:b.surveyRidge} : audit.get(b.i);
  if(b.i===4066){
    // Historical editor roof on the old plan. pivovarska136_test
    // verifies the complete surveyed roof and both flues.
    assert.equal(b.h,4.57);
    assert.equal(target.h,3.98);
    assert.equal(roofPeak(target),9.69);
    target={h:4.57,top:6.93};
  }
  if(b.i===1507){
    // The archived 1507 editor mesh has its own wall and ridge.
    // putru132_test checks the fitted corner, roof and higher flue.
    assert.equal(b.h,4.36);
    assert.equal(b.surveyRidge,7.18);
    assert.equal(target.h,4.08);
    assert.equal(roofPeak(target),8.84);
    target={h:4.36,top:7.18};
  }
  const ref=records[b.i];
  if(!ref){
    assert.ok(!b.roofMesh44,b.i);
    if(b.i===2670){
      // Both Mládeže 27 panoramas in houseFronts58 supersede the
      // generic finish. Keep checking the exact active roof material.
      assert.equal(b.r,'roofBrownTile');
      assert.deepEqual(b.roofFinish44,{key:b.r,rgb:[1.32,1.62,2.25]});
      assert.equal(b.roof46.crest,b.surveyRidge);
    }else if(b.i===2729){
      // Measured green sheet metal. dukel96_test also checks the
      // resulting albedo on the actual emitted roof triangles.
      assert.equal(b.cloudRoof90.crest,7.6085);
      assert.equal(b.r,'roofStanding85');
      assert.deepEqual(b.roofFinish44,{key:b.r,rgb:[3.95317,4.04687,1.80820]});
    }else if([4293,4826,5372,5739].includes(b.i)){
      // RoofPairs116 uses HRES albedo on these four exact footprints.
      // On the shared pair the caps extend .30 m above the ridge.
      const [rise,tip,colour]={
        4293:[1.75,5.55,[1.800,1.536,1.239]],
        4826:[3.20,10.06,[4.029,2.827,1.807]],
        5372:[3.20,10.07,[4.082,2.865,1.861]],
        5739:[2.40,5.96,[2.785,2.237,1.766]],
      }[b.i];
      assert.equal(b.roofPair116,true);
      assert.equal(b.r,'roofSlate');
      assert.deepEqual(b.roofFinish44,{key:b.r,rgb:colour});
      assert.equal(b.rise,rise);
      assert.equal(audit.get(b.i).h,b.h);
      assert.equal(roofPeak(audit.get(b.i)),tip);
    }else if(b.i===4825||b.i===4828){
      // A shared 9 m BU roof above Hviezdoslavova 450/28, split
      // between two footprints with different ground elevations.
      const [shape,tip,rgb]=b.i===4825
        ?['shed',8.54,[2.911,1.998,1.534]]:['hip',8.68,[2.314,1.519,1.296]];
      assert.equal(b.roofPair116,true);
      assert.equal(b.estimate.ref,'7844DD5D-2115-41C4-A5A4-C7CF555FD0B9');
      assert.equal(b.rf.m,shape);
      assert.equal(b.rise,2.75);
      assert.equal(b.r,'roofSlate');
      assert.deepEqual(b.roofFinish44,{key:b.r,rgb});
      assert.equal(audit.get(b.i).h,b.h);
      assert.equal(roofPeak(audit.get(b.i)),tip);
      assert.ok(Math.abs(b.yg+.14+b.h+b.rise-10.54)<1e-8);
    }else if(b.i===2775||b.i===3130){
      // Independent sloping metal roof surveys, after the v44 table.
      // trzna2775 and hall3130 also check the emitted slope and footprint.
      const [eave,peak,colour]=b.i===2775?[2.81,4.57,0xbe4447]:[4.16,5.18,0x373b44];
      assert.equal(b.r,'roofFlatWhite');
      assert.deepEqual(b.roofFinish44,{key:b.r,rgb:new THREE.Color(colour).toArray()});
      assert.equal(b.h,eave);
      assert.equal(b.surveyRidge,peak);
      assert.equal(audit.get(b.i).h,eave);
      assert.equal(roofPeak(audit.get(b.i)),peak);
    }else if(b.i===4652||b.i===4655){
      // Two surveyed adjoining roofs have a common slate finish. The
      // paired_roof99 test also checks their joint and chimney geometry.
      assert.equal(b.cloudRoof90.crest,b.i===4652?10.4905:10.2998);
      assert.equal(b.r,'roofSlate');
      assert.deepEqual(b.roofFinish44,{key:b.r,rgb:[2.3255,1.9625,1.4975]});
    }else assert.ok(!b.roofFinish44,b.i);
    continue;
  }
  assert.equal(b.c,b.i===2790?'garage':'house');
  assert.ok(!oldGables[b.i] && !oldReviews[b.i] && !oldSections[b.i]);
  const {mesh,finish}=ref;
  if(finish){
    // The later SRF1 pass found flat parapets. Preserve each earlier
    // measured colour reference when switching to the new material.
    const flat={2790:'roofFlatWhite',2147:'roofFlatWhite',4332:'roofFlatWhite',2618:'roofBitumen',3311:'roofBitumen'};
    assert.equal(b.r,flat[b.i]??finish.key,b.i);
    if(flat[b.i]){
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
    const rise=roofPeak(target)-target.h;
    assert.ok(Math.abs(Math.max(...shifted.map(p=>p[1]))-19.5-rise)<.012,b.i+' edit');
    assert.equal(renderHouseRoof44({...b,rf:{m:'flat'}}),false);
  }
  if(b.i===2829){
    // Both panoramas show an open gravel lot. Validate the current
    // surface and single roadside wall, then the v44 roof on an
    // independent editor copy outside the cadastral override.
    const barriers=[];
    let gravel=0,wall=0;
    buildLoD3Buildings([b],dem,mats,{
      addPanel(){assert.fail('2829 panel');},addTri(){assert.fail('2829 triangle');},
      addQuad(k,a,c,d,e){
        if(k==='roadPlain'){
          for(const [x,y,z] of [a,c,d,e])assert.equal(y,dem.surfaceAt(x,z));
          gravel+=area([a,c,d,e].map(([x,,z])=>[x,z]));
        }else{assert.equal(k,'plasterClean');wall++;}
      }
    },{addPolygon(p){barriers.push(p);}});
    assert.ok(Math.abs(gravel-291.28)<.001);
    assert.equal(wall,36);
    assert.equal(barriers.length,1);
    assert.ok(Math.abs(area(barriers[0])-3.552)<.001);
    b={...b,zbgis:'v44-fixture'};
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
  },{addPolygon(p){
    // 3311 has two additional landings and two lower flights.
    if(b.i===3311 && collisions>0){
      const size=[3.14*2.22,2.60*.56,4.20*1.76,3.66*.56][collisions-1];
      assert.ok(Math.abs(area(p)-size)<.001);
    }else if(b.i===2790){
      assert.deepEqual(p.slice(0,5),b.p);
      assert.equal(p.length,7);
      assert.ok(Math.abs(area(p)-area(b.p)-19.63)<.01);
    }else assert.deepEqual(p,b.p);
    collisions++;
  }});
  assert.equal(collisions,b.i===3311?5:1,b.i);
  assert.ok(roof.length>0,b.i);
  if(mesh){
    const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
    assert.ok(Math.abs(coverage-area(b.rf.e))<.002,b.i+' roof coverage');
    assert.equal(gable.length,mesh.ends.length,b.i+' end walls');
    const top=Math.max(...roof.flat().map(p=>p[1]));
    assert.ok(Math.abs(top-b.yg-.14-roofPeak(target))<.012,b.i+' height');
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
console.log({changed,replacements,finishes,meshes,gables,cells,oldCm:oldLoss/cells,newCm:newLoss/cells});
