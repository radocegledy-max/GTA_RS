import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderHouseFront62} from '../src/engine/houseFronts62.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const report=[];
for(const [id,index,original] of [[2160,7,4],[2653,0,3],[2706,1,6]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  const [x,z]=b.p[index],[r,t]=b.p[(index+1)%b.p.length],L=Math.hypot(r-x,t-z);
  const a=(r-x)/L,c=(t-z)/L;
  const loc=([X,Y,Z])=>[(X-x)*a+(Z-z)*c,Y-base,(Z-z)*a-(X-x)*c];
  const walls=[],Q=[],R=[],rings=[],gates=[],covers=[];
  const builder={addQuad(k,...p){
    const pts=p.slice(0,4).map(loc);
    assert.ok(pts.flat().every(Number.isFinite));
    Q.push({k,p:pts});
  },addTri(k,...p){
    const pts=p.slice(0,3).map(loc);
    assert.ok(pts.flat().every(Number.isFinite));
    if(/^(rs_)?roof/.test(k))R.push(pts);
  },addPanel(){}};
  const grid={addPolygon:p=>rings.push(p),addOrientedBox:(...p)=>gates.push(p),
    addCeiling:(p,h)=>covers.push([p,h-base])};
  for(const edited of [{h:b.h+.05},{p:b.p.map(([x,z])=>[x,z+.1])},
    {c:'garage'},{sectionWindows:{[index]:[b.h,[],null]}},{f:{[index]:1}}])
    assert.equal(renderHouseFront62({...b,...edited},index,builder,base,walls,grid),false);
  assert.equal(Q.length+R.length,0);
  buildLoD3Buildings([b],dem,mats,builder,grid,atlas);
  assert.deepEqual(rings[0],b.p);
  assert.equal(rings.length,id===2653?2:1);
  const glazing=Q.filter(q=>q.k==='winGlassModern');
  assert.equal(glazing.filter(q=>q.p.every(([u,h,d])=>u>.12&&u<L-.12&&
    h<b.h+.1&&Math.abs(d)<.2)).length,0,id+' blank side');
  const at=(u,d)=>{
    const ray=new Ray(new Vector3(u,20,d),new Vector3(0,-1,0));
    return R.map(q=>ray.intersectTriangle(...q.map(p=>new Vector3(...p)),false,new Vector3()))
      .filter(Boolean).map(p=>p.y);
  };
  if(id===2160){
    assert.equal(gates.length,1);
    const [[X,Z,w,h,ang]]=gates,[u,,d]=loc([X,0,Z]);
    assert.ok(Math.abs(u-.625)<.001&&Math.abs(d-2.97)<.001);
    assert.ok(w===.125&&h===2.97&&Math.abs(Math.cos(ang)-a)<1e-6);
    assert.equal(covers.length,1);
    assert.ok(Math.abs(covers[0][1]-2.32)<.001&&area(covers[0][0])>26);
    assert.equal(Q.filter(q=>q.p.every(p=>Math.abs(p[0]-.587)<1e-6)).length,21);
  }
  if(id===2653){
    const wing=rings[1];
    assert.ok(Math.abs(area(wing)-40.994)<.002);
    assert.equal(R.length,b.roof46.t.length+13);
    const total=R.reduce((a,pts)=>a+area(pts.map(([u,,d])=>[u,d])),0);
    assert.ok(Math.abs(total-area(wing)-area(b.p))<.002);
    for(const [u,d,h] of [[5.24,-3.96,8.54],[12.97,-4.21,8.38],[15.96,-4.19,7.90]]){
      const cut=at(u,d);
      assert.equal(cut.length,1,'roof below stack '+u);
      assert.ok(cut[0]>6.32&&cut[0]<h);
      assert.ok(Q.some(q=>q.p.every(p=>Math.abs(p[1]-h)<1e-6&&Math.abs(p[0]-u)<.58)));
    }
    assert.equal(at(16,-1).length,0,'keep the detached garage clear');
    assert.equal(at(16,-6.02).length,1,'back pitch');
  }
  if(id===2706){
    const lights=glazing.filter(q=>q.p.every(([,h])=>h>5.6));
    assert.equal(lights.length,3);
    for(const q of lights)for(const [u,h,d] of q.p){
      const cut=at(u,d);assert.equal(cut.length,1);
      assert.ok(h>cut[0]&&h-cut[0]<.23,'roof light rests on front pitch');
    }
    assert.equal(Q.filter(q=>q.p.every(p=>Math.abs(p[2]-.083)<.0001)&&
      Math.abs(q.p[0][1]-3.22)<.0001).length,4);
    assert.ok(Q.some(q=>q.p.every(p=>Math.abs(p[1]-10.30)<1e-6)));
    assert.ok(Q.some(q=>q.p.every(p=>Math.abs(p[1]-11.26)<1e-6)));
  }
  report.push({id,edge:index,formerSideWindows:original,roofTriangles:R.length,colliders:rings.length+gates.length});
}
console.log(report);
