import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Color,RepeatWrapping} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {paired98} from '../src/engine/paired98.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const reports={};
for(const [id,i,count,cross] of [[4652,2,3,2],[4652,4,2,1],[4655,0,3,1],[4655,2,3,2]]){
  const b=models.find(q=>q.i===id),key=id+'_'+i;
  assert.ok(atlas.photoKeys.includes(key));
  assert.equal(paired98({...b,h:7.6},i,{}),false);
  assert.equal(paired98({...b,p:b.p.slice().reverse()},i,{}),false);
  assert.equal(paired98(b,i+1,{}),false);
  const base=b.yg+.14,[x,z]=b.p[i],[a,d]=b.p[i+1],L=Math.hypot(a-x,d-z),tx=(a-x)/L,tz=(d-z)/L;
  const local=([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz];
  const rings=[],cuts=[],glass=[],bars=[],panels=[];
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p,uv,index,n,col){
      const ps=p.map(local);
      if(!ps.every(([u,,v])=>Math.abs(v)<.001&&u>-.001&&u<L+.001))return;
      panels.push(k);
      assert.ok(uv.flat().every(Number.isFinite));
      assert.ok(index.every(j=>j<p.length));
      for(let j=4;j<ps.length;j+=4)cuts.push(ps.slice(j,j+4));
    },
    addQuad(k,a,c,d,e,s,t,u,v,n,col){
      const p=[a,c,d,e].map(local);
      if(!p.every(([u,,v])=>u>0&&u<L&&v>-.41&&v<-.03))return;
      if(k==='winGlassModern')glass.push(p);
      if(col&&new Color(...col).getHexString()==='39252a'&&p.every(q=>q[1]>1)&&
         p.every(q=>Math.abs(q[2]-p[0][2])<.001)&&p[0][2]-.03>glass[0]?.[0][2])bars.push(p);
    },
    addTri(){}
  },{addPolygon(p){rings.push(p);}},atlas);
  assert.deepEqual(rings,[b.p]);
  assert.deepEqual(panels,['plasterClean','pairedStucco98']);
  assert.equal(cuts.length,count);
  assert.equal(glass.length,1);
  assert.equal(bars.length,cross);
  reports[key]={base,cuts,glass:glass[0],bars};
}
const map=mats.pairedStucco98.map;
assert.ok(map.isDataTexture);
assert.equal(map.wrapS,RepeatWrapping);
assert.equal(map.wrapT,RepeatWrapping);
console.log('4652, 4655: four surveyed fronts, four inset panes and seven basement openings checked.');
if(process.argv.includes('--report'))console.log(JSON.stringify({reports,pixels:[...map.image.data]}));
