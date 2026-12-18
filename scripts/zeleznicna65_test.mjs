import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderZeleznicna65} from "../src/engine/zeleznicna65.js";

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const report=[];
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' != '+b);
for(const [id,i,total,centres,gate]of [
  [4936,6,9,[5.05,7.28,10.23,12.52],2.36],
  [4929,0,14,[1.99,4.48,7,9.59],12.11]
]){
  const b=models.find(q=>q.i===id),base=b.yg+.14;
  const [x,z]=b.p[i],[a,c]=b.p[i+1],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const local=([u,y,v])=>[(u-x)*dx+(v-z)*dz,y-base,(v-z)*dx-(u-x)*dz];
  const front=p=>p.every(([u,,v])=>u>-.01&&u<L+.01&&Math.abs(v)<1.6);
  const cuts=[],windows=[],roof=[],faces=[];
  const tri=(key,q)=>{
    const pts=q.map(local);
    if(!front(pts))return;
    if(key==='sashPane')windows.push(pts);
    for(let i=1;i<q.length-1;i++){
      const vs=[pts[0],pts[i],pts[i+1]].map(p=>new THREE.Vector3(...p));
      faces.push({key,vs});
    }
  };
  const builder={addQuad(key,a,b,c,d){tri(key,[a,b,c,d]);},
    addTri(key,a,b,c){
      tri(key,[a,b,c]);
      if(/^(rs_)?roof/.test(key))roof.push([a,b,c].map(local));
    },
    addPanel(key,p,uv,index){
      if(front(p.map(local))&&p.length===4+4*total){
        for(let j=4;j<p.length;j+=4){
          const [l,s]=local(p[j]),[r,t]=local(p[j+2]);
          assert.ok(l>=0&&r<=L&&l<r&&s<t);
          cuts.push([l,r,s,t]);
        }
      }
      for(let j=0;j<index.length;j+=3)tri(key,[p[index[j]],p[index[j+1]],p[index[j+2]]]);
    }};
  const outlines=[];
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){outlines.push(p);}},scan);
  assert.deepEqual(outlines,[b.p]);
  assert.equal(cuts.length,total);
  assert.equal(windows.length,id===4936?4:9);
  const entry=cuts.find(([l,r])=>Math.abs((l+r)/2-gate)<.01);
  assert.ok(entry);
  assert.ok(Math.abs(dem.surfaceAt(x+gate*dx,z+gate*dz)-base-entry[2])<.03);
  for(const u of centres){
    const window=windows.find(p=>Math.abs((p[0][0]+p[1][0])/2-u)<.005);
    assert.ok(window);
    const [l,bottom,d]=window[0],[r,head]=window[2];
    assert.ok(d<-.17&&head-bottom>1.91);
    if(id===4936){
      close(bottom,2.38);close(head,4.39);
      // Shoot through the former opaque band over the 3.46 m courtyard
      // eave. There must be a clear line of sight to the inset glass.
      const ray=new THREE.Ray(new THREE.Vector3(l+.27,3.98,.8),new THREE.Vector3(0,0,-1));
      const hits=[];
      for(const {key,vs}of faces){
        const p=ray.intersectTriangle(...vs,false,new THREE.Vector3());
        if(p)hits.push([p.z,key]);
      }
      hits.sort((a,b)=>b[0]-a[0]);
      assert.equal(hits[0]?.[1],'sashPane');
      close(hits[0][0],d);
    }
  }
  if(id===4936){
    for(const test of [{...b,f:{6:1}},{...b,p:b.p.map(([x,z])=>[x+1,z])},{...b,c:'garage'}])
      assert.equal(renderZeleznicna65(test,i,builder,base,dem,[]),false);
    const eave=roof.flat().filter(([,,v])=>Math.abs(v)<.001);
    for(const [u,y]of eave)close(y,6.6711-.01387*u);
    assert.ok(eave.length>=4);
  }
  console.log(id,cuts.length,'openings',windows.length,'glazed spans');
  report.push({id,i,base,x,z,L,dx,dz,roof,cuts,entry});
}
if(process.argv.includes('--report'))console.log(JSON.stringify(report));
