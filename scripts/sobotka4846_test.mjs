import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {sobotka4846} from '../src/engine/sobotka4846.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6092),base=b.yg+.14;
for(const i of [1,2]){
  assert.equal(sobotka4846({...b,h:6.4},i),false);
  assert.equal(sobotka4846({...b,p:b.p.slice().reverse()},i),false);
}
for(const i of [0,3])assert.equal(sobotka4846(b,i),false);
const local=i=>{
  const [x,z]=b.p[i],[a,d]=b.p[i+1],L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
  return ([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
};
const rings=[],cuts={1:[],2:[]},posts=[],roof=[],panes=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(k,p,uv,index,n,col){
    for(const i of [1,2]){
      const ps=p.map(local(i));
      if(!ps.every(([,,v])=>Math.abs(v)<.001))continue;
      assert.ok(uv.flat().every(Number.isFinite));
      assert.ok(index.every(j=>j<p.length));
      for(let j=4;j<ps.length;j+=4)cuts[i].push(ps.slice(j,j+4));
    }
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    const p=[a,c,d,e].map(local(2));
    if(k==='winGlassModern'&&[1,2].some(i=>[a,c,d,e].map(local(i))
      .every(([u,,v])=>u>0&&v<-.17&&v>-.3)))panes.push(p);
    if(col&&new Color(...col).getHexString()==='767685'&&
       p.every(q=>Math.abs(q[2]+.157)<.001))posts.push((p[0][0]+p[1][0])*.5);
  },
  addTri(k,a,c,d){
    if(/^(rs_)?roof/.test(k))roof.push(a,c,d);
  }
},{addPolygon(p){rings.push(p);}});
assert.deepEqual(rings,[b.p]);
assert.equal(cuts[1].length,4);
assert.ok(cuts[1].every(c=>Math.abs(c[0][0]-17.4)>2));
assert.equal(cuts[2].length,2);
assert.equal(panes.length,6);
assert.equal(posts.length,2);
assert.ok(Math.abs(Math.max(...roof.map(p=>p[1]))-base-8.18)<.001);
console.log('Sobôtka 4846: four separate windows, two gable openings, two posts, original roof and collision ring checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({base,p:b.p,cuts,posts}));
