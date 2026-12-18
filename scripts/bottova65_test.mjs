import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {bottova65,renderBottova65} from '../src/engine/bottova65.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {layout} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const b=models.find(q=>q.i===2812),base=b.yg+.14,p=structuredClone(b.p);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
assert.ok(bottova65(b));
assert.deepEqual(p,b.p);
for(const edits of [{i:2141},{h:5.09},{p:p.map(([x,z])=>[x-.3,z])},{rf:{}},{roof46:{}},{sectionWindows:null}]){
  assert.equal(renderBottova65({...b,...edits}),false);
}
for(const [i,count] of [[0,1],[4,0],[9,2]]){
  const [x,z]=p[i],[a,c]=p[(i+1)%p.length];
  const cells=layout(b,i,Math.hypot(a-x,c-z),()=>0,true,false);
  assert.equal(cells.filter(q=>q.kind==='window').length,count);
}
const local=(i,[X,Y,Z])=>{
  const [x,z]=p[i],[a,c]=p[(i+1)%p.length],L=Math.hypot(a-x,c-z);
  return [((X-x)*(a-x)+(Z-z)*(c-z))/L,((Z-z)*(a-x)-(X-x)*(c-z))/L,Y-base];
};
const rings=[],glass=[],tiles=[],caps=[];
let mast=false,top=0,structure=0;
const record=(k,pts)=>{
  assert.ok(pts.flat().every(Number.isFinite));
  const xy=pts.map(q=>local(9,q));
  const h=Math.max(...xy.map(q=>q[2]));
  top=Math.max(h,top);
  if(!mast)structure=Math.max(structure,h);
  if(k==='winGlassModern')glass.push(pts);
  if(k.endsWith('roofTerra'))tiles.push(xy);
  if(k==='plasterClean'&&xy.every(q=>Math.abs(q[2]-h)<1e-5)&&h>9.3)caps.push(+h.toFixed(2));
};
const builder={
  addPanel(){},
  antennaPass(v){mast=v;},
  addTri(k,a,c,d){record(k,[a,c,d]);},
  addQuad(k,a,c,d,e){record(k,[a,c,d,e]);}
};
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}});
assert.deepEqual(rings,[p]);
assert.equal(mast,false);
assert.ok(Math.abs(top-11.2)<1e-5&&Math.abs(structure-10.17)<1e-5);
assert.ok(caps.includes(9.42)&&caps.includes(10.17));
assert.equal(tiles.length,18);
assert.equal(glass.length,8);
const pair=glass.filter(pts=>local(9,pts[0])[1]<-1);
assert.equal(pair.length,2);
for(const pt of pair.flat()){
  const [s,d,y]=local(4,pt);
  assert.ok(2.6<s&&s<4.5&&Math.abs(d-.061)<1e-6&&4.84<y&&y<6.14);
}
const coverage=(x,z)=>{
  let max=0;
  for(const [[a,b,h],[c,d,i],[e,f,j]] of tiles){
    const den=(c-a)*(f-b)-(e-a)*(d-b);
    if(Math.abs(den)<1e-6)continue;
    const r=((x-a)*(f-b)-(z-b)*(e-a))/den;
    const s=((z-b)*(c-a)-(x-a)*(d-b))/den;
    if(r>=-1e-5&&s>=-1e-5&&r+s<=1.00001)max=Math.max(max,h+r*(i-h)+s*(j-h));
  }
  return max;
};
for(let i=0;i<p.length;i++){
  const [x,z]=p[i],[a,c]=p[(i+1)%p.length];
  for(let j=0;j<=32;j++){
    const [u,d]=local(9,[x+(a-x)*j/32,base,z+(c-z)*j/32]);
    assert.ok(coverage(u,d)>=b.h);
  }
}
assert.ok(Math.abs(coverage(-2.20,-6)-6.56)<.12);
assert.ok(Math.abs(coverage(4.77,-4.95)-9.25)<.01);
console.log({tiles:tiles.length,lights:glass.length,side:pair.length,structure,top});
