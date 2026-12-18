import {prepareSkolska55,renderSkolska55} from '../src/engine/skolska55.js';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades'),bu=read('rs-bu');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2527),before=structuredClone(b);
prepareSkolska55([b]);
assert.deepEqual(b,before);
assert.equal(b.skolska55,true);
for(const reject of [{square:true},{zbgis:true},{c:'house'},{airborneRoof:true},{p:b.p.slice(0,76)}]){
  const altered={...b,h:8,...reject};
  prepareSkolska55([altered]);
  assert.equal(altered.h,8);
}
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const close=(a,c,id)=>assert.ok(Math.abs(a-c)<.00001,id+' '+a+' vs '+c);
const row=([x,,z])=>b.p.findIndex(([X,Z])=>x===X&&z===Z);
assert.equal(renderSkolska55({...b,p:b.p.slice(0,76)}),false);
assert.equal(renderSkolska55({...b,i:2526}),false);
for(const shift of [0,.45]){
  const panels=new Map(),plates=new Map(),rings=[];
  let glass=0,doors=0,top=-Infinity,covered=0,edge=-1;
  let antenna=false,tip=-Infinity;
  const point=([x,h,z])=>{
    assert.ok(Number.isFinite(x+h+z));
    if(antenna)tip=Math.max(tip,h-b.yg-.14);
    else top=Math.max(top,h-b.yg-.14);
  };
  const collector={
    antennaPass(active){assert.notEqual(active,antenna);antenna=active;},
    addTri(k,a,c,d,...uv){
      [a,c,d].forEach(point);
      assert.ok(uv.slice(0,3).flat().every(Number.isFinite));
      if(k==='roofTerra'||k==='roofBitumen')covered+=area([a,c,d].map(([x,,z])=>[x,z]));
    },
    addQuad(k,a,c,d,e,l,r,f,g,n){
      [a,c,d,e].forEach(point);
      glass+=+(k==='winGlassModern');
      doors+=+(k==='shopGlass');
      if(k!=='plasterClean'||n[1]<.9||edge<0)return;
      const height=+(a[1]-b.yg-.14).toFixed(2);
      if(![5.06,8.24,11.42].includes(height))return;
      if(!plates.has(edge))plates.set(edge,[]);
      plates.get(edge).push([height,+Math.hypot(a[0]-c[0],a[2]-c[2]).toFixed(2)]);
    },
    addPanel(k,p,uv,index){
      p.forEach(point);
      edge=row(p[0]);
      if(edge===57&&row(p[1])===60)edge=77;
      assert.ok(edge>=0&&!panels.has(edge),edge);
      panels.set(edge,(p.length-4)/4);
      const tri=([x,h,z],[a,t,c],[u,y,v])=>Math.hypot(
        (a-x)*(y-h)-(u-x)*(t-h),(c-z)*(y-h)-(v-z)*(t-h))/2;
      let solid=0,actual=0;
      for(let j=0;j<p.length;j+=4){
        const q=tri(p[j],p[j+1],p[j+2])+tri(p[j+2],p[j+3],p[j]);
        assert.ok(q>0,edge);
        solid+=j?-q:q;
      }
      for(let j=0;j<index.length;j+=3)actual+=tri(p[index[j]],p[index[j+1]],p[index[j+2]]);
      close(actual,solid,edge);
    }
  };
  buildLoD3Buildings([{...b,h:b.h+shift}],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
  console.log({glass,doors,top,covered,footprint:area(b.p),plates:[...plates].map(([k,v])=>[k,v.length]),panels:panels.size});
  close(covered,area(b.p),'net roof');
  close(top,20.82+shift,'crest');
  assert.equal(antenna,false);
  close(tip,25.20+shift,'mast');
  assert.deepEqual(rings,[b.p]);
  assert.equal(panels.size,b.p.length+1);
  assert.deepEqual([...plates.get(70)],[[5.06,4.89],[8.24,4.89],[11.42,4.89]]);
  assert.equal([...plates.values()].flat().length,42);
  assert.equal(doors,1);
  assert.equal(glass,434);
}
// Confirm that the entry detailing is reached in the production builder.
for(const [id,index,count,expectedDepth,y] of [
  [4503,3,1,2.22,1.31],[4801,91,2,3.22,3.18],[5579,1,4,1.31,3.17],[3111,1,1,.13,6.79],
  [3111,36,1,.13,6.79],[3111,38,1,.13,6.79]
]){
  const m=models.find(q=>q.i===id),[x,z]=m.p[index],[a,c]=m.p[(index+1)%m.p.length];
  const L=Math.hypot(a-x,c-z);
  const local=([u,h,v])=>[((u-x)*(a-x)+(v-z)*(c-z))/L,h-m.yg-.14,
    ((v-z)*(a-x)-(u-x)*(c-z))/L];
  let reached=false,entrances=0;
  const rings=[];
  buildLoD3Buildings([m],dem,mats,{
    addPanel(){},addTri(){},addQuad(key,...args){
      const ps=args.slice(0,4).map(local);
      if(ps.some(([u])=>u<-.001||u>L+.001))return;
      if(key==='plasterClean'&&ps.every(([,height])=>Math.abs(height-y)<1e-5)
        &&Math.abs(Math.max(...ps.map(q=>q[2]))-expectedDepth)<1e-5)reached=true;
      if(id===4503&&key==='shopGlass'&&ps.every(([,,d])=>Math.abs(d+.24)<.00001)){
        close(Math.min(...ps.map(q=>q[1])),1.31,id);
        entrances++;
      }
    }
  },{addPolygon(p){rings.push(p);}},survey);
  assert.ok(reached,id);
  if(id===4503)assert.equal(entrances,2);
  assert.equal(rings.length,count+1,id);
  for(const p of rings)assert.ok(area(p)>.01,id);
}
