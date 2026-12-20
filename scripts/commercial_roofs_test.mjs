// node scripts/commercial_roofs_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/commercial-roofs.json' with {type:'json'};
import cloudSections from '../src/data/cloud-roofs90.json' with {type:'json'};
import {prepareCommercialRoofs} from '../src/engine/commercialRoofs.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {roof2909} from '../src/engine/bottova2909.js';
import {renderPublicRoof51} from '../src/engine/publicRoofs51.js';
import {DemField} from '../src/engine/dem.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
const bu=read('rs-bu'),original=structuredClone(bu);
const inputs=[bu,read('rs-scan-facades').facades,read('rs-height-estimates')];
const dem=new DemField(read('rimavska-sobota-dem'));
const plans=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const grid={addPolygon(){},addOrientedBox(){}};
const close=(a,b,id)=>assert.ok(Math.abs(a-b)<.00001,id+' '+a+' vs '+b);
function area(p) {
  return Math.abs(p.reduce((a,[x,z],i)=>{
    const [u,v]=p[(i+1)%p.length];
    return a+x*v-z*u;
  },0)/2);
}

useMeasuredHeights(models,...inputs);
prepareCommercialRoofs(models);
const reviewed=models.filter(b=>sections[b.i]);
const once=structuredClone(reviewed);
useMeasuredHeights(models,...inputs);
prepareCommercialRoofs(models);
assert.deepEqual(reviewed,once);
assert.deepEqual(bu,original);
assert.equal(reviewed.length,Object.keys(sections).length);
// New measured roof planes replace these earlier single-level ring fits.
// Check their emitted heights and areas below, and retain the ring check
// for every other commercial building.
// Wall, structural apex and upper roof deck on either side of the workshop seam.
const workshop={4089:[3.15,11.25,8.75],4092:[3.14,11.08,8.74]};
const profiles54={2385:10.0982,2405:17.58,2457:10.6734,5071:10.4868};
const oblique={4710:[12.46,16.3742],4731:[9.74,14.7255]};
const gables={2388:15.36,2389:14.78,2390:8.65,2395:13.43};
const wings={2526:10.42,2529:15.33,2910:18.64};
const serviceProfiles={1360:[4.55,7.65],1610:[3.74,7.95]};
let triangles=0,pitched=0;
for(const b of reviewed) {
  const id=b.i,section=sections[id];
  const cloud=cloudSections[id];
  assert.ok(['commercial','historic'].includes(b.c),id);
  assert.ok(!b.zbgis && !b.square && !b.ho?.length,id);
  assert.deepEqual(plans.get(id),b.p);
  assert.equal(b.estimate?.source,id===2395||id===2156?'airborne':'scan',id);
  assert.equal(b.h,cloud ? cloud.h : id===1664?9.64:id===2362?4.22:id===3108?6.26:id===2527?15.48:id===4120?7.81:id===2156?4.39:id===2811?8.11:id===2909?6.18:workshop[id]?.[0]??oblique[id]?.[0]??serviceProfiles[id]?.[0]??section.h,id);
  assert.ok(!b.calibrated,id);
  const measured=serviceProfiles[id]?.[1]??gables[id]??wings[id]??(id===4165?7.83:null);
  if(cloud){
    // Registered SRF1 sections at 4181, 4901 and 5546 supersede the
    // earlier level decks. Compare the rendered peak with the highest
    // fitted vertex, before rounding the survey label to 4 decimals.
    assert.equal(b.cloudRoof90,cloud,id);
    assert.deepEqual(b.p,cloud.ring,id);
    close(b.surveyRidge,cloud.crest,id);
    close(b.h+b.rise,cloud.crest,id);
    pitched++;
  } else if(id===2362){
    // Dobšinského. The SRF1 returns at the top of the free-standing
    // panel are only 4.26 m wide. Check its height separately from
    // the two flat decks that replace the old 9.74 m mansard.
    assert.equal(section.crest,9.74);
    assert.ok(b.premises1949);
    assert.equal(b.rf.m,'flat');
    close(b.surveyRidge,6.40,id);
    close(b.h+b.rise,6.40,id);
  } else if(id===3108){
    // Ground photographs 3108_3 and 3108_8 separate two horizontal
    // decks. The old 8.10 m section was a single plane. Test both.
    assert.equal(section.h,8.1);
    assert.ok(b.front62);
    assert.equal(b.rf.m,'flat');
    close(b.surveyRidge,7.64,id);
    close(b.h+b.rise,7.64,id);
  } else if(workshop[id]){
    assert.ok(b.workshop56,id);
    close(b.surveyRidge,workshop[id][1],id);
    close(b.h+b.rise,workshop[id][1],id);
    pitched++;
  } else if(id===2561){
    assert.ok(b.centreRoof58,id);
    assert.equal(b.rf.m,'gable');
    assert.equal(b.r,'roofTerra');
    assert.deepEqual(b.rf.e,b.p);
    close(b.h,10.26,id);
    close(b.surveyRidge,13.1,id);
    close(b.h+b.rise,13.1,id);
    pitched++;
  } else if(id===2435){
    // J. Fábryho 4. The measured gable replaces the old level ridge deck.
    assert.ok(b.centreRoof58,id);
    assert.equal(b.rf.m,'gable');
    assert.deepEqual(b.rf.e,b.p);
    close(b.surveyRidge,10.92,id);
    close(b.h+b.rise,10.92,id);
    pitched++;
  } else if(id===1664){
    assert.ok(b.manor65);
    assert.equal(b.rf.m,'hip');
    close(b.surveyRidge,22.84,id);
    close(b.h+b.rise,22.84,id);
    pitched++;
  } else if(id===2527){
    assert.ok(b.skolska55,id);
    assert.equal(b.rf.m,'hip');
    close(b.surveyRidge,section.crest,id);
    close(b.h+b.rise,section.crest,id);
    pitched++;
  } else if(profiles54[id]){
    assert.ok(b.roof54,id);
    close(b.surveyRidge,profiles54[id],id);
    close(b.h+b.rise,profiles54[id],id);
    pitched++;
  } else if(id===6){
    assert.ok(b.civicRoof53,id);
    close(b.surveyRidge,11.37,id);
    close(b.h+b.rise,11.37,id);
    pitched++;
  } else if(id===5069){
    assert.ok(b.roof53,id);
    close(b.surveyRidge,18.79,id);
    close(b.h+b.rise,18.79,id);
    pitched++;
  } else if(oblique[id]){
    assert.ok(b.roof52,id);
    close(b.surveyRidge,oblique[id][1],id);
    close(b.h+b.rise,oblique[id][1],id);
    pitched++;
  } else if(id===1617){
    assert.ok(b.publicRoof52,id);
    close(b.surveyRidge,8.02,id);
    close(b.h+b.rise,8.02,id);
    pitched++;
  } else if(id===2156){
    assert.ok(b.centreRoof48);
    assert.equal(b.surveyRidge,7.44);
    pitched++;
  } else if(id===2811){
    assert.ok(b.services49,id);
    close(b.surveyRidge,12.42,id);
    close(b.h+b.rise,12.42,id);
    assert.equal(b.rf.m,'hip');
    pitched++;
  } else if(id===4120){
    assert.ok(b.northHall49);
    close(b.surveyRidge,12.79,id);
    close(b.h+b.rise,12.79,id);
    pitched++;
  } else if(measured){
    assert.ok(serviceProfiles[id]?b.services48:id===4165?b.retail47:gables[id]?b.bartok46:b.publicRoof46,id);
    close(b.surveyRidge,measured,id);
    close(b.h+b.rise,measured,id);
    pitched++;
  } else if(id===2909){
    // Historical estimate retained in the source dataset.
    close(section.h,7.08,id);
    close(section.crest,11.1,id);
    assert.equal(b.rf.m,'hip');
    assert.equal(b.bottova2909.mesh.wings.length,9);
    close(b.surveyRidge,10.3532,id);
    close(b.h+b.rise,10.3532,id);
    pitched++;
  } else if(id===4657){
    assert.equal(b.rf.m,'gable');
    assert.equal(b.office4657.outer.length,7);
    close(b.office4657.top,19.06,id);
    close(b.surveyRidge,section.crest,id);
    close(b.h+b.rise,section.crest,id);
    pitched++;
  } else if (section.crest) {
    close(b.h+b.rise,section.crest,id);
    assert.deepEqual(b.rf.k.map(([deck])=>deck),section.rings,id);
    pitched++;
  } else assert.equal(b.rf.m,'flat',id);
  let maxY=-Infinity,covered=0;
  let lowerArea=0,upperArea=0;
  const canopy=[];
  // The steep cheeks of the vestibule and the small high return on
  // Dom osvety are plaster. Count only those triangles that also occur
  // in the clipped roof, without admitting any other masonry.
  const cheeks=new Set(),signature=(p,q,r)=>[p,q,r].flat().map(x=>x.toFixed(7)).join(',');
  if(id===4733){
    renderPublicRoof51(b,{addQuad(){},addTri(k,p,q,r){
      if(k==='plasterClean')cheeks.add(signature(p,q,r));
    }},b.yg+.14+b.h,b.r);
    assert.ok(cheeks.size>0);
  }
  if(id===2909){
    // Include the steep cheeks of the six small roof openings and
    // verify the complete projected area, including every crease.
    roof2909(b,{addQuad(){},addTri(k,p,q,r){
      if(k==='plasterClean')cheeks.add(signature(p,q,r));
    }},b.yg+.14+b.h,b.r);
    assert.ok(cheeks.size>=24);
  }
  // Validate the actual generated game roof including all sloped skirts,
  // with no missing or doubled triangle area on a multi-wing footprint.
  buildLoD3Buildings([{...b,s:null}],dem,mats,{
    addPanel(){},
    addQuad(key,p,q,r,s,u,v,w,z,n){
      if(id===4657&&key==='plasterClean'&&n[1]>.8&&p[1]-b.yg-.14>4.8){
        const surface=area([p,q,r,s].map(([x,,z])=>[x,z]));
        if(surface>10)canopy.push(surface);
      }
    },
    addTri(key,p,q,r,u,v,w){
      const cheek=key==='plasterClean' && cheeks.size>0 && cheeks.delete(signature(p,q,r));
      if(!cheek&&(!key.toLowerCase().includes('roof') || key==='roofSoffit'))return;
      assert.ok([p,q,r,u,v,w].flat().every(Number.isFinite),id);
      const footprint=area([p,q,r].map(([x,,z])=>[x,z]));
      covered+=footprint;
      if(id===2362){
        close(p[1],q[1],id);
        close(p[1],r[1],id);
        if(Math.abs(p[1]-b.yg-.14-4.30)<.00001)lowerArea+=footprint;
        else{
          close(p[1]-b.yg-.14,5.90,id);
          upperArea+=footprint;
        }
      }else if(id===3108){
        close(p[1],q[1],id);
        close(p[1],r[1],id);
        if(Math.abs(p[1]-b.yg-.14-6.26)<.00001)lowerArea+=footprint;
        else{
          close(p[1]-b.yg-.14,7.64,id);
          upperArea+=footprint;
        }
      }
      maxY=Math.max(maxY,p[1],q[1],r[1]);
      triangles++;
    }
  },grid,null);
  if(id===2362){
    close(lowerArea,439.04561596,id);
    close(upperArea,140.59938404,id);
  }else if(id===3108){
    close(lowerArea,1223.749956,id);
    close(upperArea,275.045044,id);
  }
  close(maxY-b.yg-.14,cloud ? Math.max(...cloud.v.map(q=>q[2])) : id===2561?13.1:id===1664?22.84:id===2362?5.90:id===3108?7.64:workshop[id]?.[2]??profiles54[id]??(id===2435?10.92:id===5069?18.79:id===1617?8.02:id===4120?12.79:id===2811?12.42:id===2909?10.35315068:b.centreRoof48?.top??oblique[id]?.[1]??measured??section.crest??b.h+.08),id);
  assert.equal(cheeks.size,0,id+' missing roof transition');
  if(id===4657){
    // Stair apron excluded from the high roof. The lower awning
    // also overhangs the long return and both landings.
    const [x,z]=b.p[3],[a,c]=b.p[4],f=22.78/Math.hypot(a-x,c-z);
    const apron=area([[x+f*(a-x),z+f*(c-z)],...b.p.slice(4,9)]);
    close(apron,25.83106367,id);
    close(covered,648.01393633,id);
    close(covered+apron,area(b.p),id);
    assert.equal(canopy.length,3);
    for(const [j,n] of [72.2304,18.5176,21.0456].entries())close(canopy[j],n,id);
  }else if(id===4731){
    const landing=area([...b.p.slice(12,15),b.roof52.v[b.roof52.steps86.cut].slice(0,2)]);
    close(landing,16.78906708,id);
    close(covered+landing,area(b.p),id);
  }else close(covered,area(b.p),id);
}
for (const id of [1278,1280,2795,2972,2924,5138])assert.ok(!sections[id]);
assert.equal(sections[2527].h,15.12);
const protectedRows=[{c:'house'},{c:'commercial',zbgis:true},{c:'historic',square:true}]
  .map(row=>({...row,i:2527,h:4,rf:{m:'flat'}}));
const saved=structuredClone(protectedRows);
prepareCommercialRoofs(protectedRows);
assert.deepEqual(protectedRows,saved);
console.log({reviewed:reviewed.length,pitched,triangles});
