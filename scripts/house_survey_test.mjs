import sedliacka93 from '../src/data/sedliacka93.json' with {type:'json'};
import cloud from '../src/data/cloud-roofs90.json' with {type:'json'};
import sections59 from '../src/data/house-sections59.json' with {type:'json'};
import sections58 from '../src/data/house-sections58.json' with {type:'json'};
import sections49 from '../src/data/house-sections49.json' with {type:'json'};
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {prepareMarkusaRoofs58,renderMarkusaFace58} from '../src/engine/markusaRoofs58.js';
import {layout} from '../src/engine/facadePlan.js';
import surveyed from '../src/data/house-openings.json' with {type:'json'};
import reviewed from '../src/data/house-roof-review.json' with {type:'json'};
import sections from '../src/data/house-sections.json' with {type:'json'};
import reviewed45 from '../src/data/house-review45.json' with {type:'json'};
import sections46 from '../src/data/house-sections46.json' with {type:'json'};
import sections48 from '../src/data/house-sections48.json' with {type:'json'};
const eaves47={1607:2.34,1613:2.96,1618:3.15,1619:3,1684:3.8,3038:2.99,3046:3.8,3925:3.9,4388:3.8,1031:3.91,1339:3.8,1863:2.82,1025:3.3,1426:2.55,2583:4.06,2804:3.8,2814:5.43,2816:3.8,2822:3.8};
const roofs={...reviewed,...reviewed45,...sections,...sections46,...sections48,...sections49};
import {DemField} from '../src/engine/dem.js';

const json=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(json('rimavska-sobota-dem'));
const buildings=new Map(json('rs-buildings-3d').map(b=>[b.i,b]));
const audit=new Map(json('rs-city-audit').buildings.map(b=>[b.id,b]));

// The old atlas contains only the lower strip on 5107_2 and 5112_2.
// Check the complete elevations in the renderer, then keep checking
// the original survey rectangles at the datum at which they were read.
const markusa=[
  [5107,4.35,7.45,9.69,[[1.04,2.26,null,2.30],[1.03,2.34,3.94,6.65],
    [3.36,5.42,2.30,3.53],[7.20,9.51,2.24,3.54],
    [3.36,5.42,5.37,6.66],[7.20,9.51,5.37,6.65]]],
  [5112,3.8,7.29,9.05,[[.44,4.09,null,2.63],[.48,1.62,4.94,6.19],[2.12,3.36,4.94,6.19]]],
  [5116,3.8,7.14,8.42,[[.10,1.04,null,2.50],[1.23,3.66,null,2.58]]],
];
for(const [id,previous,h,top,holes] of markusa){
  const b={...buildings.get(id),h:previous},base=b.yg+.14;
  prepareMarkusaRoofs58([b]);
  assert.equal(b.h,h);
  assert.equal(audit.get(id).h,h);
  assert.equal(audit.get(id).top,top);
  const [x,z]=b.p[2],[a,c]=b.p[3],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  let panels=0;
  const builder={addQuad(){},addTri(){},addPanel(material,p){
    panels++;
    assert.equal(p.length,4+4*holes.length);
    for(const [j,[l,r,s,t]] of holes.entries()){
      const u=(l+r)/2,bottom=s??dem.surfaceAt(x+dx*u,z+dz*u)-base-.05;
      assert.ok(l>=0&&l<r&&r<=L&&bottom<t&&t<h);
      for(const [k,[along,y]] of [[l,bottom],[l,t],[r,t],[r,bottom]].entries()){
        const [X,Y,Z]=p[4+4*j+k];
        assert.ok(Math.hypot(X-x-dx*along,Y-base-y,Z-z-dz*along)<1e-6,id+' opening '+j);
      }
    }
  }};
  assert.ok(renderMarkusaFace58(b,2,builder,base,dem));
  assert.equal(panels,1);
}

const ids=new Set();
let windows=0,solid=0,doors=0;
for(const [key,[height,openings,door]] of Object.entries(surveyed)){
  const [i,edge]=key.split('_').map(Number);
  const b={...buildings.get(i),c:audit.get(i).category,sectionEave:sections49[i]?.h??sections48[i]?.h??sections46[i]?.h??sections[i]?.h,h:roofs[i]?.h??audit.get(i).h};
  // #3039 is now a dedicated public pavilion (pavilions48_test).
  // Check its original registered house openings at the old eave here.
  // 2727_4 is the archived partial outline. trzna125_test.mjs
  // checks its door and narrow window on the complete measured house.
  if(i===3160){
    // Keep the 3160_3 atlas measurements at the original 8.71 m datum.
    // The 3D pair and roof recess are checked in mlynska3160_test.
    assert.equal(key,'3160_3');
    assert.equal(height,8.71);
    assert.equal(audit.get(i).h,9.74);
    assert.equal(audit.get(i).top,12.88);
    b.h=height;
  }
  if(i===2727){
    assert.equal(key,'2727_4');
    assert.equal(height,4.27);
    assert.equal(audit.get(i).h,3.43);
    b.h=height;
  }
  // 2732_0 projected the two narrow lights onto a former hip.
  // The actual side wall runs behind both parts, along the long
  // elevation on 2724. mladeze131_test checks all three openings.
  if(i===2732){
    assert.equal(key,'2732_0');
    assert.equal(height,3.60);
    assert.equal(openings.length,2);
    assert.equal(audit.get(i).h,2.37);
    assert.equal(audit.get(i).category,'ancillary');
    assert.equal(audit.get(i).top,5.22);
    Object.assign(b,{c:'house',h:height});
  }
  if(i===3039)Object.assign(b,{c:'house',h:2.34});
  // The trade pavilion replaced a house whose two solid wall records
  // are still checked below. fresh80_test checks the emitted shop.
  if(i===1379){
    assert.equal(audit.get(i).category,'commercial',key);
    assert.equal(audit.get(i).h,3.51,key);
    assert.ok(edge===4||edge===6,key);
    assert.equal(openings.length,0,key);
    b.c='house';
  }
  // 2030_3 was recorded as one broad window at a 3.80 m eave.
  // Retain that source check. civic86_test verifies the metal gate
  // and drip cap replacing it on the lower garage.
  if(i===2030){
    assert.equal(audit.get(i).category,'garage',key);
    assert.equal(audit.get(i).h,2.86,key);
    assert.equal(audit.get(i).top,2.94,key);
    assert.equal(edge,3,key);
    assert.deepEqual(openings,[[.64,.51,3.34,2.41]],key);
    assert.equal(door,null,key);
    Object.assign(b,{c:'house',h:3.8});
  }
  if(i===5013){
    // Preserve the scanned jambs and door station on the calibrated
    // facade. outer_halls_test verifies the new frames and upper bays.
    const row=audit.get(i);
    assert.equal(row.category,'industrial');
    assert.deepEqual(row.buFootprint,b.p);
    assert.equal(row.top,8.71);
    assert.equal(edge,4);
    assert.equal(openings.length,2);
    assert.equal(door,2.06);
    Object.assign(b,{c:'house',h:5.41});
  }
  if(i===3252){
    // Check the archived 3252_6 layout at its original datum. Seven
    // windows are reprojected to BU edge 4 in outer_halls_test.mjs.
    const row=audit.get(i);
    assert.equal(row.category,'industrial');
    assert.deepEqual(row.buFootprint,b.p);
    assert.equal(row.top,4.09);
    assert.equal(edge,6);
    assert.equal(openings.length,7);
    assert.equal(door,null);
    Object.assign(b,{c:'house',h:2.47});
  }
  // #4043 has dedicated louvres and grilles now (utility49_test).
  if(i===4043)Object.assign(b,{c:"house",h:3.9});
  // The newer roof survey has separate openings for these two walls.
  // The earlier single flat wall on Mlynská has since been replaced
  // by a plaster gable with an attic opening (street_survey55_test).
  if(i===2136){assert.equal(b.h,4.52); b.h=5.72;}
  if(cloud[i]){
    assert.equal(audit.get(i).h,cloud[i].h,key);
    if(!roofs[i])b.h=cloud[i].previous;
  }
  if(i===3130){
    // The parking wall is solid at both datums. The current mono-pitch
    // is measured in hall3130_check.py and exercised in hall3130_test.
    assert.equal(audit.get(i).h,4.16,key);
    assert.equal(audit.get(i).top,5.18,key);
    assert.equal(edge,2,key);
    assert.equal(height,4.88,key);
    assert.deepEqual(openings,[],key);
    assert.equal(door,null,key);
    b.h=4.88;
  }
  if(i===3173){
    // Historical blank wall. The replacement garage door and the new
    // 3.26 m roof are measured separately in yard92_test.
    assert.equal(audit.get(i).h,3.11);
    assert.equal(audit.get(i).top,3.26);
    assert.equal(openings.length,0);
    b.h=5.9;
  }
  if(i===1484)b.h=6.51;
  if(i===2777){
    // The survey rectangles predate the shop doors and high gable
    // opening. Keep their 5.09 m datum for this source-layout check.
    // The current geometry is exercised in house_gables and plant62.
    assert.equal(audit.get(i).h,3.34,key);
    assert.equal(audit.get(i).top,8.61,key);
    assert.equal(height,5.09,key);
    b.h=5.09;
  }
  // Three windows on the old partial elevations. Both walls and
  // new survey depths are checked by raycast in putru132_test.mjs.
  if(i===1507){
    assert.equal(openings.length,{'1507_4':2,'1507_6':1}[key]);
    assert.equal(height,4.36);
    assert.equal(audit.get(i).h,4.08);
    assert.equal(audit.get(i).top,8.84);
    b.h=height;
  }
  // Keep the historical four-aperture camera layout and verify
  // the complete model in tolsteho133_test.mjs.
  if(i===4977){
    assert.equal(key,'4977_1');
    assert.equal(openings.length,4);
    assert.equal(height,4.05);
    assert.equal(audit.get(i).h,3.35);
    b.h=height;
  }
  // The old survey was scaled to the partial 4.57 m front.
  // The new three-light elevation is checked in pivovarska136_test.
  if(i===4066){
    assert.equal(key,'4066_3');
    assert.deepEqual(openings,[[5.72,2.60,6.58,4.17]]);
    assert.equal(height,4.57);
    assert.equal(audit.get(i).h,3.98);
    assert.equal(audit.get(i).top,9.69);
    b.h=height;
  }
  if(i===4831)b.h=3.8;
  const raised59={2650:[5.42,6.96],2839:[4.57,6.88],2032:[5.62,6.44]}[i];
  if(raised59){assert.equal(audit.get(i).h,raised59[1],key);b.h=raised59[0];}
  if(sections59[i]){
    assert.equal(audit.get(i).h,sections59[i].h,key);
    if(!roofs[i])b.h=sections59[i].previous[0];
  }
  if(sections58[i]){
    assert.equal(audit.get(i).h,sections58[i].h,key);
    if(!roofs[i])b.h=sections58[i].previous[0];
  }
  if(i===1064){
    // Retain original opening coordinates at the survey datum. The
    // enlarged upper openings are checked in composite_fronts93_test.
    assert.equal(audit.get(i).h,sedliacka93.h,key);
    assert.ok(Math.abs(audit.get(i).top-sedliacka93.crest)<.01,key);
    b.h=sedliacka93.previous;
  }
  if(i===4572){
    // Exercise the archived ground-floor crop here. hatvaniho103_test.mjs
    // checks both registered levels and the actual roof.
    assert.equal(audit.get(i).h,10.40,key);
    assert.equal(audit.get(i).top,13.09,key);
    assert.equal(height,3.80,key);
    b.h=3.80;
  }
  const correction=markusa.find(([id])=>id===i);
  if(correction)b.h=correction[1];
  if(eaves47[i])b.measuredEave47=b.h;
  assert.equal(roofs[i]?.previous[0]??eaves47[i]??b.h,height,key);
  const [x0,z0]=b.p[edge],[x1,z1]=b.p[(edge+1)%b.p.length];
  const L=Math.hypot(x1-x0,z1-z0);
  const ground=u=>dem.surfaceAt(x0+(x1-x0)*u/L,z0+(z1-z0)*u/L)-b.yg-.14;
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!==null),bays,key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.equal(bays.length,openings.length,key);
  if(roofs[i] && b.h!==height && openings.length) {
    // Switching to a taller roof must not stretch a registered street window.
    const revised=houseLayout(b,edge,L,()=>0);
    const edited=houseLayout({...b,h:1.2*b.h},edge,L,()=>0);
    for(const [j,rect] of openings.entries()){
      assert.equal(revised[j].t,Math.min(rect[3],b.h-.26),key);
      assert.ok(Math.abs(edited[j].t-Math.min(rect[3]*1.2,b.h*1.2-.26))<1e-6,key);
    }
  }
  if(door!==null){
    assert.ok(door>.68 && door<L-.68 && bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    for(let j=0;j<b.p.length;j++) if(edge!==j) assert.equal(houseEntry(b,j),null,key);
    doors++;
  }
  for(const [j,q] of bays.entries()){
    assert.ok(q.source==='survey'&&q.kind==='window',key);
    assert.ok(q.l>=.14&&q.r<=L-.14&&q.b>=.4&&q.t<=b.h-.26,key);
    assert.ok(q.b>=ground((q.l+q.r)*.5)+.12,key);
    for(const a of bays.slice(j+1)){
      assert.ok(Math.max(a.l-q.r,q.l-a.r,a.b-q.t,q.b-a.t)>.095,key);
    }
    windows++;
  }
  if(!bays.length && door===null) solid++;
  ids.add(i);
}
const fixture={c:'house',i:1025,h:3.3};
assert.equal(houseLayout(fixture,2,5.9,()=>0).length,2);
assert.equal(houseEntry(fixture,2),null);
assert.equal(houseLayout(fixture,99,5.9,()=>0),null);
assert.equal(houseEntry(fixture,99),undefined);
assert.equal(houseLayout({...fixture,c:'cinziak'},2,5.9,()=>0),null);
assert.ok(ids.size>650 && windows>1600 && solid>85 && doors>=50);
console.log({houses:ids.size,walls:Object.keys(surveyed).length,windows,solid,doors});
