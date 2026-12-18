import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareServices49} from '../src/engine/services49.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.services49).length,4);
for(const [id,peak,windows,entries] of [[2360,8.83,28,1],[2364,8.96,49,1],[2811,13.06,11,2]]){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  prepareServices49([b]);
  assert.deepEqual(b,before);
  let glass=0,doors=0,high=-Infinity,caps=0;
  const rings=[],panels=[],panes=[],tips=[],fascia=[];
  let mast=false,tip=-Infinity;
  const rails=[];
  const [a,c,d,e]=(id===2360?[14,15,20,1]:[4,5,14,15]).map(k=>b.p[k]);
  function local([x,z],[ax,az],coords){
    const len=Math.hypot(ax-x,az-z),dx=(ax-x)/len,dz=(az-z)/len;
    return coords.map(([X,Y,Z])=>[(X-x)*dx+(Z-z)*dz,Y-b.yg-.14,(Z-z)*dx-(X-x)*dz]);
  }
  const round=x=>Math.round(x*1000)/1000;
  const point=([x,y,z])=>{assert.ok(Number.isFinite(x+y+z));if(mast)tip=Math.max(tip,y-b.yg-.14);else high=Math.max(high,y-b.yg-.14);};
  buildLoD3Buildings([b],dem,mats,{
    antennaPass(active){assert.notEqual(mast,active);mast=active;},
    addPanel(k,p){p.forEach(point);},
    addQuad(k,a,c,d,e,u,v,w,l,n,color){
      [a,c,d,e].forEach(point);
      if(k==='winGlassModern')panes.push([a,c,d,e]);
      if(id===2360&&k==='plasterClean'&&color&&new THREE.Color().fromArray(color).getHexString()==='c4c6cf')
        fascia.push([a,c,d,e]);
      if(mast&&n[1]===1&&a[1]>b.yg+.14+9.1)tips.push([a,c,d,e]);
      glass+=+(k==='winGlassModern');doors+=+(k==='shopGlass');caps+=+(k==='roofFlatWhite');
      if(id===2811&&k==='trimWhite'){
        const strip=local(b.p[7],b.p[0],[a,c,d,e]);
        if(round(strip[0][1])===4.896&&round(strip[2][1])===4.956)
          rails.push(round((strip[0][0]+strip[1][0])/2));
      }
      if(id===2811 && k==='plasterClean' && color){
        const [x,z]=b.p[7],[r,s]=b.p[0],len=Math.hypot(r-x,s-z),dx=(r-x)/len,dz=(s-z)/len;
        if(n[0]*(-dz)+n[2]*dx>.999){
          const local=[a,c,d,e].map(([X,Y,Z])=>[(X-x)*dx+(Z-z)*dz,Y-b.yg-.14,(Z-z)*dx-(X-x)*dz]);
          const round=x=>Math.round(x*1000)/1000;
          panels.push([new THREE.Color().fromArray(color).getHexString(),
            round((local[0][0]+local[2][0])/2),round(Math.abs(local[2][0]-local[0][0])),
            round(local[0][2]),round(local[2][1])]);
        }
      }
    },
    addTri(k,a,c,d){[a,c,d].forEach(point);}
  },{addPolygon(p){rings.push(p);}},survey);
  assert.deepEqual(rings[0],id===2811?b.p:(id===2360?[14,15,20,1]:[4,5,14,15]).map(k=>b.p[k]));
  assert.equal(rings.length,1);
  assert.ok(Math.abs(high-peak)<.001);
  if(id===2811){
    assert.ok(survey.facades['2811_7']);
    assert.equal(doors,0);
    const timber=panels.filter(([hex])=>hex==='813b33'||hex==='503030');
    assert.deepEqual(timber,[['813b33',4.41,1.49,-.19,2.13],['503030',14.98,1.55,-.22,2.13]]);
    assert.equal(timber.length,entries);
    const slit=local(b.p[6],b.p[7],panes.at(-1));
    assert.deepEqual(slit.map(v=>v.map(round)),[
      [6.645,4.05,-.21],[7.355,4.05,-.21],[7.355,5.03,-.21],[6.645,5.03,-.21]]);
    assert.deepEqual(rails,[2.09,4.43,8.26,10.95,14.95,17.26]);
    assert.deepEqual(panels.filter(([hex,,,,y])=>hex==='d9c0b2'&&y===6.42).map(q=>q[1]).slice(0,3),
      [.705,6.43,12.895]);
    assert.deepEqual(panels.find(([hex])=>hex==='be7547'),['be7547',6.875,.49,.095,1.58]);
    assert.deepEqual([caps,glass],[0,windows]);
  }else{
    assert.deepEqual([caps,glass,doors],[1,windows,entries]);
    // The short ends have unequal rhythms, including the offset
    // stair openings and a single upper window on the 2041 return.
    const windowsAt=(a,c)=>panes.map(quad=>local(a,c,quad))
      .filter(q=>q.every(v=>v[2]<0&&v[2]>-.9)&&Math.abs(q[0][2]-q[1][2])<1e-5)
      .map(q=>[(q[0][0]+q[1][0])/2,q[0][1],q[2][1],q[0][2]].map(round))
      .sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    assert.deepEqual(windowsAt(a,c),id===2360?[
      [2.44,1.96,3.54,-.12],[4.27,1.96,3.54,-.12],[6.14,.81,3.53,-.65],
      [6.14,4.37,7.27,-.65],[8.21,5.79,7.26,-.15]
    ]:[[2.57,1.66,3.54,-.24],[5.86,.59,3.34,-.56],[5.86,4.15,7.16,-.56]]);
    assert.deepEqual(windowsAt(d,e),id===2360?[
      [8.7,2.45,3.62,-.21],[8.7,5.84,7.28,-.21]
    ]:[[8.55,2.33,3.75,-.32],[8.55,5.86,7.4,-.32]]);
    assert.equal(windowsAt(e,a).length,id===2360?0:24);
    assert.equal(mast,false);
    if(id===2364){
      assert.deepEqual(tips.map(q=>round(q[0][1]-b.yg-.14)),[10.4,10.24,9.76,9.76,9.76]);
      assert.equal(round(tip),10.4);
      assert.equal(windowsAt(c,d).filter(([u,y])=>u>2.5&&u<7&&y>5).length,1);
    }else{
      assert.equal(tips.length,0);
      assert.equal(fascia.length,6);
      const points=local(e,a,fascia.flat());
      assert.equal(round(Math.max(...points.map(q=>q[2]))),1.04);
      assert.equal(round(Math.min(...points.map(q=>q[1]))),2.4);
      assert.equal(round(Math.max(...points.map(q=>q[1]))),7.38);
    }
  }
  console.log({id,high,glass,entries});
}

// Retain the original shop and its collisions under the paired stacks.
function shop(enabled){
  const b={...models.find(q=>q.i===2312),services49:enabled};
  const caps=[],rings=[],walls=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k){walls.push(k);},
    addQuad(k,a,c,d,e){
      if(Math.min(a[1],c[1],d[1],e[1])<b.yg+b.h)walls.push(k);
      if(a[1]===c[1]&&c[1]===d[1]&&d[1]===e[1]&&a[1]>b.yg+b.h+2.49)
        caps.push(+(a[1]-b.yg-.14).toFixed(2));
    },
    addTri(){}
  },{addPolygon(p){rings.push(p);}},survey);
  return {rings,walls,caps};
}
const {rings,walls,caps}=shop(true),original=shop(false);
assert.deepEqual(rings,original.rings);
assert.deepEqual(walls,original.walls);
assert.equal(caps.filter(t=>t===6.45).length,2);
assert.equal(caps.filter(t=>t===6.2).length,2);
