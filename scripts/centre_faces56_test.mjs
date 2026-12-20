import {board1949} from '../src/engine/premisesBoards67.js';
import {roof1949} from '../src/engine/dobsinskeho1949.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCentreFaces56,renderCentreFace56} from '../src/engine/centreFaces56.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=structuredClone(models);
prepareCentreFaces56(models);
assert.deepEqual(models,before);
const cases=[
  [2115,3.78,[[4,9]]],
  [4502,5.26,[[1,4],[5,3]]],
  [2570,5.82,[[3,7],[4,1],[6,4]]],
  // Edge 2 now spans the recessed porch and the former edge 6.
  // The three gable polygons and their openings are checked in mill64_test.
  [2799,8.83,[[1,8],[2,7],[7,9]]],
  [2362,4.22,[[0,0],[11,0],[13,8],[15,0]]],
  [2382,9.26,[[0,10],[1,13],[3,6]]],
  [2396,7.24,[[1,6]]],
  [2397,7.36,[[0,6],[6,2],[7,14]]],
  [2485,8.21,[[2,7]]],
  [4736,10.58,[[4,3]]],
  [5069,11.41,[[1,6]]],
  [5361,12.16,[[1,27],[2,3],[4,3]]],
];
const area=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
for(const [id,h,walls] of cases){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  if(id===4736){
    assert.deepEqual(b.source4736,old.p);
    assert.deepEqual(b.p.slice(0,4),old.p.slice(0,4));
    const [x,z]=b.p[4],[a,c]=b.p[0];
    for(const [u,v] of b.p.slice(5))assert.ok(Math.abs((u-x)*(c-z)-(v-z)*(a-x))<.001);
  }else if(id===2397){
    assert.deepEqual(b.source630,old.p);
    for(const i of [0,1,6,7])assert.deepEqual(b.p[i],old.p[i]);
    const [x,z]=b.p[1],[a,c]=b.p[6];
    for(const [u,v] of b.p.slice(2,6))assert.ok(Math.abs((u-x)*(c-z)-(v-z)*(a-x))<.001);
  }else assert.deepEqual(b.p,old.p);
  assert.equal(b.h,h);
  const base=b.yg+.14;
  let collision=0,panels=0,high=0,glass=0,pv=0;
  const collect=pts=>{
    assert.ok(pts.flat().every(Number.isFinite));
    for(const [,y] of pts)high=Math.max(high,y-base);
  };
  let holes=0,exterior=0,facade=true;
  const builder={
    addPanel(key,p,uv,ix){
      collect(p);
      let total=0,expected=area(p[0],p[1],p[2])*2;
      for(let j=4;j<p.length;j+=4){
        expected-=area(p[j],p[j+1],p[j+2])*2;
        assert.ok(p[j][1]>p[0][1] && p[j+1][1]<p[2][1] && p[j+1][1]>p[j][1],id);
        holes++;
      }
      for(let j=0;j<ix.length;j+=3)total+=area(p[ix[j]],p[ix[j+1]],p[ix[j+2]]);
      assert.ok(Math.abs(total-expected)<.00001,id);
      exterior+=area(p[0],p[1],p[2])*2;
      panels++;
    },
    addTri(key,a,c,d){collect([a,c,d]);},
    addQuad(key,a,c,d,e){
      const ps=[a,c,d,e]; collect(ps);
      if(facade)assert.ok(area(a,c,d)>1e-8 && area(a,d,e)>1e-8,id);
      if(key==='winGlassModern')glass++;
      if(id===2485 && ps.every(p=>Math.abs(p[1]-base-8.33)<.0001))pv++;
    },
  };
  for(const [i,count] of walls){
    holes=0;exterior=0;
    assert.equal(renderCentreFace56(b,i,builder,base,dem),true,[id,i].join('_'));
    assert.equal(count,holes);
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length];
    const raised=id===2362&&i===13?1.60*Math.hypot(u-x,v-z):id===2570&&i===3?(7.78-2.45)*(7.62-5.82):0;
    if(id===4736){
      const [a,c]=b.p[0];
      assert.ok(Math.abs(exterior-Math.hypot(a-x,c-z)*(b.h+3))<1e-5);
    }else if(id===2799){
      const [a,c]=b.p[i===2?7:(i+1)%b.p.length];
      assert.ok(Math.abs(exterior-Math.hypot(a-x,c-z)*11.02)<1e-5);
    }else assert.ok(Math.abs(exterior-Math.hypot(u-x,v-z)*(b.h+3)-raised)<1e-5);
    for(const change of [{h:h+.8},{square:true},{zbgis:true},{p:[...b.p.slice(1),b.p[0]]}]){
      assert.equal(renderCentreFace56({...b,...change},i,builder,base,dem),false);
    }
  }
  const expected=glass;
  high=0;glass=0;facade=false;
  buildLoD3Buildings([b],dem,mats,{
    ...builder,addPanel(key,p){collect(p);},
  },{addPolygon(outline){
    if(id===5069){
      const {corners,v}=b.roof53;
      assert.deepEqual(outline,[...b.p.slice(0,11),...['P','O','N'].map(k=>v[corners[k]].slice(0,2))]);
    }
    else if(collision===0 || (id!==2396 && id!==2570 && id!==4736 && id!==2799))assert.deepEqual(outline,b.p);
    else assert.equal(outline.length,4);
    collision++;
  }});
  console.log({id,high,panels,glass,expected,pv});
  assert.equal(collision,id===2396?11:id===2570?4:id===4736?9:id===2799?3:1);
  assert.ok(glass>=expected);
  if(id===2362)assert.ok(Math.abs(high-6.40)<.001);
  if(id===2397)assert.ok(Math.abs(high-11.11)<.001);
  if(id===2485)assert.equal(pv,277);
  if(id===4736)assert.ok(Math.abs(high-14.08)<.01);
  if(id===2382)assert.ok(Math.abs(high-9.68)<.01);
}

// Súp. č. 630. The new lower and upper sheets replace five short faces.
const service=models.find(b=>b.i===2397);
const [[x,z],[a,c]]=[service.p[1],service.p[6]],L=Math.hypot(a-x,c-z);
const panels=[];
buildLoD3Buildings([service],dem,mats,{
  addPanel(key,p){
    const along=([X,,Z])=>((X-x)*(a-x)+(Z-z)*(c-z))/L;
    if(Math.abs(along(p[2])-along(p[0])-L)>.001)return;
    const offsets=[];
    for(let i=4;i<p.length;i+=4)offsets.push(Math.round(50*(along(p[i])+along(p[i+2]))));
    panels.push(offsets);
  },
  addTri(){},addQuad(){}
},{addPolygon:p=>assert.deepEqual(p,service.p)});
assert.equal(panels.length,2);
assert.equal(panels[0].length,6);
assert.deepEqual(panels[1],[749,1144,1347,1741,1943,2338,2539,2937]);
assert.ok(panels.every(row=>row.every(u=>u>650)));

// Atlas 2396_1 is a red four-pane infill. The neighbouring bay is clear.
// Compare the coloured panes and upper lights in wall coordinates.
const corner=models.find(b=>b.i===2396),levels=[];
const [[ox,oz],[ex,ez]]=corner.p.slice(1,3),length=Math.hypot(ex-ox,ez-oz);
const redPanes=[];
const faceBuilder={addPanel(){},addQuad(key,p,q,r,s,uv,v,w,t,n,colour){
  const u=((p[0]-ox)*(ex-ox)+(p[2]-oz)*(ez-oz))/length;
  const depth=((p[2]-oz)*(ex-ox)-(p[0]-ox)*(ez-oz))/length;
  if(colour&&new THREE.Color().fromArray(colour).getHexString()==='e52129')redPanes.push([u,depth]);
  if(key==='winGlassModern'&&p[1]-corner.yg-.14>4.5)levels.push(depth);
}};
assert.ok(renderCentreFace56(corner,1,faceBuilder,corner.yg+.14,dem));
assert.equal(redPanes.length,8);
assert.ok(redPanes.every(([u,d])=>u>2.61&&u<7.18&&Math.abs(d-.05)<.001));
assert.equal(levels.length,7);
assert.ok(levels.every(d=>Math.abs(d-.32)<.001));

// A wider final recess must not turn into a second storey of shopfronts.
const wing=models.find(b=>b.i===2362),observed=[];
const [[sx,sz],[tx,tz]]=wing.p.slice(13,15),span=Math.hypot(tx-sx,tz-sz);
const profile={addPanel(){},addQuad(key,p,q){
  if(key!=='winGlassModern')return;
  const x=(p[0]+q[0])/2-sx,z=(p[2]+q[2])/2-sz;
  observed.push([Math.round(100*(x*(tx-sx)+z*(tz-sz))/span),
    Math.round(100*(x*(tz-sz)-z*(tx-sx))/span)]);
}};
assert.ok(renderCentreFace56(wing,13,profile,wing.yg+.14,dem));
assert.deepEqual(observed,[[255,28],[412,24],[565,31],[719,30],[876,32],[1029,36],[1185,44],[1341,44]]);

// The step behind the glazed wing divides the roof without losing
// any of the cadastral footprint or covering it twice.
let deck=0;
const levels1949=new Set(),base1949=wing.yg+.14;
assert.ok(roof1949(wing,{addQuad(){}},base1949,(a,b,c)=>{
  assert.equal(a[1],b[1]);assert.equal(b[1],c[1]);
  levels1949.add(Math.round(100*(a[1]-base1949)));
  deck+=area(a,b,c);
}));
assert.deepEqual([...levels1949],[430,590]);
assert.ok(Math.abs(deck-Math.abs(THREE.ShapeUtils.area(wing.p.map(q=>new THREE.Vector2(...q)))))<.001);
assert.ok(Math.abs(dem.heightAt(board1949.x,board1949.z)+board1949.yOff-base1949-5.52)<.001);
assert.equal(board1949.title,'');assert.equal(board1949.imageData,'');
for(const change of [{h:7.45},{p:[...wing.p.slice(1),wing.p[0]]},{square:true}]){
  assert.equal(roof1949({...wing,...change}),false);
}
