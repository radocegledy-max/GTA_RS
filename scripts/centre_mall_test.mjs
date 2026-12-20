import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderCentreMall} from '../src/engine/centreMall.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),scan=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2132);
assert.equal(b.h,15.71);
assert.equal(b.estimate.source,'airborne');
assert.equal(renderCentreMall({...b,i:2133},null,dem),false);
assert.equal(renderCentreMall({...b,p:b.p.slice(0,3)},null,dem),false);
const [ox,oz]=b.p[2],[dx,dz]=b.p[3],L=Math.hypot(dx-ox,dz-oz);
const depth=([x,z])=>((x-ox)*(dz-oz)-(z-oz)*(dx-ox))/L;
const rounded=v=>+v.toFixed(2);
const along=([x,z])=>((x-ox)*(dx-ox)+(z-oz)*(dz-oz))/L;
const info=JSON.parse(readFileSync(new URL('../public/airborne/index.json',import.meta.url)));
const buf=gunzipSync(readFileSync(new URL('../public/airborne/'+info.file,import.meta.url)));
const roof=[],air=[];
// Control rectangles in survey metres: centre fall and rear housing,
// raised duct in three segments, return bend and the second parallel
// run. Include every laser hit in each area, including low echoes.
const controls=[
  [17.90,21.5,1.3,32.6,2300],
  [17.50,21.5,33.65,36.3,235],
  [11.30,12.7,27.7,31.1,100],
  [11.46,12.47,31.4,33.45,47],
  [11.51,12.46,34,35.21,36],
  [8.64,9.69,33.23,35.28,45],
  [9.85,10.95,31.7,32.85,23]
];
function height(x,z,p){
  for(const [a,c,d] of [[p[0],p[1],p[2]],[p[0],p[2],p[3]]]){
    const cross=(a,b,c,d)=>a*d-b*c;
    const det=cross(c[0]-a[0],c[1]-a[1],d[0]-a[0],d[1]-a[1]);
    const t=cross(x-a[0],z-a[1],d[0]-a[0],d[1]-a[1])/det;
    const s=cross(c[0]-a[0],c[1]-a[1],x-a[0],z-a[1])/det;
    if(t>=0 && s>=0 && t+s<=1)return a[2]+t*(c[2]-a[2])+s*(d[2]-a[2]);
  }
  return -Infinity;
}
for(let i=0;i<buf.length;i+=info.stride){
  const [x,y,z]=info.origin.map((o,j)=>o+info.step*buf.readUInt16LE(i+j*2));
  if(x < -289 || x> -236 || z<1 || z>61)continue;
  const u=along([x,z]),v=depth([x,z]);
  if(u>8&&u<22&&v>0&&v<37)air.push([u,v,y-b.yg-.14]);
  if(u>.4&&u<5.08&&v>9.63&&v<13.24)roof.push([v,y-b.yg-.14]);
}
assert.ok(roof.length>200);
for(const factor of [1,.93,1.08]){
  const subject={...b,h:16.13*factor-.42};
  const saved=JSON.stringify(subject),heights=new Set(),solids=[],ceilings=[];
  let peak=0,decks=0,panes=0,lights=0,faces=0;
  let mast=false,wallTop=0;
  const slopes=[],middle=[],checkTops=[],tips=[],wings=[[],[]],sideGlass=[0,0];
  const builder={antennaPass(on){mast=on;},addQuad(key,...args){
    const xyz=args.slice(0,4), [a,c,d]=args.slice(4,7), normal=args[8];
    assert.ok(args.flat().every(Number.isFinite));
    assert.ok(Math.abs((c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]))>1e-7);
    assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-6);
    const y=rounded((xyz[0][1]-b.yg-.14)/factor);
    const local=xyz.map(([x,h,z])=>[along([x,z]),depth([x,z]),rounded((h-b.yg-.14)/factor)]);
    if(!mast)wallTop=Math.max(wallTop,...local.map(p=>p[2]));
    if(normal[1]>.99&&normal[1]<1){
      if(y>15)slopes.push(local);
      else middle.push(local);
    }
    if(normal[1]>.99)checkTops.push(xyz.map(([x,h,z])=>[along([x,z]),depth([x,z]),(h-b.yg-.14)/factor]));
    if(normal[1]===1){
      heights.add(y);
      peak=Math.max(peak,y);
      if(y===16.13){
        decks++;
        wings[+(local[0][0]>26)].push(local);
      }
      if(mast)tips.push(y);
    }
    if(key==='sashPane'){
      if(normal[1]===1)lights++;
      else{
        panes++;
        for(const [side,u] of [0,L].entries())if(local.every(p=>Math.abs(p[0]-u)<.1))sideGlass[side]++;
      }
    }
    faces++;
  }};
  const grid={addPolygon:p=>solids.push(p),addCeiling:(p,y)=>ceilings.push([p,y])};
  assert.ok(renderCentreMall(subject,builder,dem,grid));
  assert.equal(JSON.stringify(subject),saved);
  assert.equal(solids.length,1);assert.equal(ceilings.length,1);
  assert.equal(rounded(Math.min(...solids[0].map(depth))),-2.51);
  assert.equal(rounded(Math.min(...ceilings[0][0].map(depth))),-3.84);
  assert.equal(rounded((ceilings[0][1]-b.yg-.14)/factor),4.49);
  assert.ok(heights.has(9.1)&&heights.has(12.89));
  assert.deepEqual({peak,wallTop,decks,panes,lights},{peak:20.97,wallTop:16.92,decks:38,panes:109,lights:4});
  assert.equal(mast,false);
  assert.deepEqual(tips,[20.86,20.97,20.86,20.86,20.3,19.97,18.33,20.52]);
  assert.deepEqual(sideGlass,[30,20]);
  for(const [j,panels] of wings.entries()){
    assert.equal(panels.length,19);
    const edge=panels.flatMap(q=>q.slice(0,2));
    const inner=edge[j===0?edge.length-1:0];
    assert.ok(inner[1]>4.99 && inner[1]<5.42);
    assert.ok(Math.abs(Math.min(...edge.map(p=>p[1]))-(j===0?-.11:-.56))<.055);
    for(let i=1;i<panels.length;i++){
      assert.deepEqual(panels[i][0],panels[i-1][1]);
      assert.deepEqual(panels[i][3],panels[i-1][2]);
    }
  }
  assert.equal(slopes.length,2);
  assert.equal(middle.length,3);
  assert.ok(middle.every(([a],i)=>Math.abs(a[2]-[9.1,9.04,8.805][i])<.006));
  assert.ok(Math.abs(middle.at(-1)[2][2]-8.755)<.006);
  const overall=[];
  for(const [l,r,f,k,min] of controls){
    const hits=air.filter(([x,z])=>x>l&&x<r&&z>f&&z<k);
    assert.ok(hits.length>=min);
    const errors=hits.map(([x,z,h])=>Math.abs(h-Math.max(...checkTops.map(p=>height(x,z,p))))).sort((a,b)=>a-b);
    const p50=errors[errors.length>>1];
    const supported=errors.filter(e=>e<.105).length;
    if(factor===1)console.log('Laser strip',l,f,hits.length,p50,supported);
    assert.ok(p50<.049&&supported>=.56*hits.length);
    overall.push(...errors);
  }
  const support=overall.filter(e=>e<.105).length;
  assert.ok(support>.91*overall.length);
  if(factor===1)console.log({support,tested:overall.length});
  const [start,,end]=slopes[0];
  const errors=roof.map(([v,h])=>Math.abs(h-start[2]-(end[2]-start[2])*(v-start[1])/(end[1]-start[1]))).sort((a,b)=>a-b);
  assert.ok(errors[Math.floor(errors.length*.9)]<.076);
  if(factor===1)console.log('Roof points',roof.length,'P90',errors[Math.floor(errors.length*.9)]);
  if(factor===1){
    const originalFaces=faces;
    solids.length=ceilings.length=0;
    buildLoD3Buildings([subject],dem,{},builder,grid,null);
    assert.deepEqual(solids[0],b.p);
    assert.equal(solids.length,2);
    assert.equal(ceilings.length,1);
    assert.equal(faces,originalFaces*2);
    console.log({peak,decks:decks/2,panes:panes/2,lights:lights/2,faces:originalFaces});
  }
}
