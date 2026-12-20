import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const scan=fitFronts(models,survey,()=>{}),V=THREE.Vector3;
import {prepareSolidWalls113} from '../src/engine/houseFronts50.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {houseEntry} from '../src/engine/houseSurvey.js';
import solid from '../src/data/house-solid113.json' with {type:'json'};

const report=[],ids=new Set();
let total=0,probes=0,other=0;
for(const [key,wall]of Object.entries(solid)){
  const [id,i]=key.split('_').map(Number),b=models.find(q=>q.i===id);
  const base=b.yg+.14,p=structuredClone(b.p);
  ids.add(id);
  assert.deepEqual(b.sectionWindows?.[i],wall,key);
  const [x,z]=p[i],[u,v]=p[(i+1)%p.length];
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
  const ground=t=>dem.surfaceAt(x+t*dx,z+t*dz)-base;
  assert.deepEqual(wall,[b.h,[],null,'SRF1',[x,z,u,v]],key);
  assert.ok(!isShop(b,true,i)&&!b.homeDoors?.[i],key);
  assert.equal(houseEntry(b,i),null,key);
  assert.deepEqual(layout(b,i,len,ground,true,false),[],key);
  const before=structuredClone(b);
  delete before.sectionWindows[i];
  const bays=layout(before,i,len,ground,true,false);
  assert.ok(bays.length&&bays.every(a=>a.kind==='window'&&a.source==='model'),key);
  for(const change of [m=>m.p[i][1]+=.15,m=>m.h+=.5,m=>m.west=true,m=>m.zbgis=true]){
    const stale=structuredClone(before);
    change(stale);
    prepareSolidWalls113([stale]);
    assert.equal(stale.sectionWindows[i],undefined,key);
  }
  const manual=structuredClone(before);
  const existing=[b.h,[[.5,.9,1.4,1.9]],null,'edit'];
  manual.sectionWindows[i]=existing;
  prepareSolidWalls113([manual]);
  assert.equal(manual.sectionWindows[i],existing,key);
  const rings=[];
  function render(model){
    const builder=new BucketBuilder(),panels=[];
    const add=builder.addPanel.bind(builder);
    builder.addPanel=(material,pts,...args)=>{
      if(material==='plasterClean'&&pts.length>4)panels.push(pts);
      return add(material,pts,...args);
    };
    const instances=buildLoD3Buildings([model],dem,mats,builder,{addPolygon(q){rings.push(q);},addCircle(){}},scan);
    const scene=builder.buildMeshes(mats);
    scene.add(instances);
    scene.updateMatrixWorld(true);
    return {scene,panels};
  }
  const previous=render(before),current=render(b);
  assert.deepEqual(p,b.p);
  assert.deepEqual(rings,[p,p],key);
  const here=pts=>Math.hypot(pts[0][0]-x,pts[0][2]-z)<.0001;
  const panel=previous.panels.find(here);
  assert.equal(panel?.length,4+4*bays.length,key);
  const others=previous.panels.filter(q=>!here(q));
  assert.deepEqual(current.panels,others,key);
  other+=others.reduce((sum,q)=>sum+q.length/4-1,0);
  for(const [j,q]of bays.entries()){
    const hole=panel.slice(4+4*j,8+4*j);
    for(const [k,[a,h,c]]of hole.entries()){
      assert.ok(Math.abs((a-x)*dx+(c-z)*dz-(k<2?q.l:q.r))<.001,key);
      assert.ok(Math.abs(h-base-([0,3].includes(k)?q.b:q.t))<.001,key);
    }
    for(const fx of [.24,.49,.76])for(const fy of [.24,.49,.76]){
      const s=q.l+fx*(q.r-q.l),h=q.b+fy*(q.t-q.b);
      const start=new V(x+dx*s-dz*.72,base+h,z+dz*s+dx*.72);
      const hits=new THREE.Raycaster(start,new V(dz,0,-dx)).intersectObject(current.scene,true);
      assert.ok(hits.some(hit=>hit.object.material.name==='plasterClean'&&Math.abs(hit.distance-.72)<.001),key);
      probes++;
    }
    total++;
  }
  report.push({id,key,p,e:i,h:b.h,base,bays});
}
assert.deepEqual([ids.size,report.length,total,probes],[20,21,41,369]);
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
else console.log({houses:ids.size,walls:report.length,total,probes,other});
