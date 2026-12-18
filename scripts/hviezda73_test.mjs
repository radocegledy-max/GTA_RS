import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,MeshStandardMaterial,Vector3} from 'three';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHviezda73,hviezdaRoof73} from '../src/engine/hviezda73.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem')),grid=new SpatialCollisionGrid(),scan=get('rs-scan-facades');
const survey=get('rs-bu'),estimates=get('rs-height-estimates');
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const mats=new Proxy({},{get:(t,k)=>t[k]??=new MeshStandardMaterial({name:k})});
for(const [id,h,r] of [[4381,13,'roofTerra'],[4349,5,'roofBitumen'],[4391,5,'roofBitumen']]){
  const b=all.find(q=>q.i===id),old=structuredClone(b);
  prepareHviezda73([b],{[id]:{...survey[id],ref:'other'}});assert.deepEqual(b,old);
  const prepare=()=>useMeasuredHeights([b],survey,scan.facades,estimates);
  prepare();const saved=structuredClone(b);prepare();assert.deepEqual(saved,b);
  for(const k of ['i','p','f','yg','y0','x'])assert.deepEqual(b[k],old[k]);
  assert.equal(b.use,id===4381?'publicServices':'industrial');assert.equal(b.c,id===4381?'civic':'industrial');
  assert.equal(b.r,r);assert.equal(b.estimate.source,'partial');
  assert.equal(b.estimate.ref,survey[id].ref);
  for(const delta of [{i:0},{p:b.p.slice(1)},{square:true},{h:12},{zbgis:true},{ho:[b.p]},{rf:{m:'shed'}}])
    assert.equal(hviezdaRoof73({...b,...delta}),false);
  const base=b.yg+.14;
  const edges=new Map();
  function record(p){
    for(let i=0;i<3;i++){
      const a=p[i],c=p[(i+1)%3];
      if(Math.max(a[1],c[1])-base<=b.h+1e-5)continue;
      const key=[a,c].map(q=>q.map(v=>v.toFixed(5)).join('/')).sort().join(' ');
      edges.set(key,1+(edges.get(key)??0));
    }
  }
  let top=-Infinity,total=0,flat=0,ridge=0,openings=0;
  function face(k,p){
    assert.ok(p.flat().every(Number.isFinite));
    top=Math.max(top,...p.map(q=>q[1]-base));
    if(p.length===3&&k==='plasterClean')record(p);
    if(k===r||k==='rs_'+r||k==='roofFlatWhite'){
      record(p);
      const [a,c,d]=p.map(q=>new Vector3(...q));
      assert.ok(c.sub(a).cross(d.sub(a)).length()>1e-8,'degenerate '+k);
      const A=area(p.map(([x,,z])=>[x,z]));
      total+=A;
      if(p.every(q=>Math.abs(q[1]-base-b.h)<1e-6))flat+=A;
      if(p.filter(q=>Math.abs(q[1]-base-b.surveyRidge)<1e-6).length===2)ridge++;
    }
  }
  const root=buildLoD3Buildings([b],dem,mats,{
    addTri(k,a,c,d){face(k,[a,c,d]);},
    addQuad(k,a,c,d,e){face(k,[a,c,d,e]);},
    addPanel(k,p,uv,ix){openings+=p.length/4-1;for(let j=0;j<ix.length;j+=3)face(k,ix.slice(j,j+3).map(t=>p[t]));}
  },grid,scan);
  console.log({id,top,total,flat,ridge,openings});
  close(top,b.surveyRidge);close(top+b.yg-b.y0,h);close(total,area(b.p));
  assert.equal(ridge,2);
  assert.ok(edges.size>0);
  for(const [key,n] of edges)assert.equal(n,2,id+' open edge '+key);
  if(id===4381){assert.ok(flat>45&&flat<60);assert.ok(openings>3);}else {
    close(flat,0);
    const gate=root.children.find(q=>q.material===mats.garageWall);
    assert.equal(gate?.count,1);
    const matrix=new Matrix4();gate.getMatrixAt(0,matrix);
    const loc=new Vector3().setFromMatrixPosition(matrix);
    const [x,z]=b.p[3],[u,v]=b.p[0];
    close(Math.hypot((x+u)/2-loc.x,(z+v)/2-loc.z),.045);
  }
}
assert.ok(grid.contains(-274,-352)&&grid.contains(-424,-771)&&grid.contains(-554,-795));
