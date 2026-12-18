import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {roznavskaShell83} from '../src/engine/estateApproaches83.js';
import {prepareEstateSurvey48,renderEstateRoofs48} from '../src/engine/estateSurvey48.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(_,name)=>({name})});
const counts={607:3,854:5,2103:3,2202:2,2377:2,2383:1,3324:1,4605:3,4707:2,4711:3,4885:6};
const selected=models.filter(b=>b.i in counts);

test('31 surveyed approaches line up with the actual door geometry across sloping terrain',()=>{
  assert.equal(selected.length,Object.keys(counts).length);
  const old=structuredClone(selected);
  prepareEstateSurvey48(selected);
  assert.deepEqual(selected,old);
  for(const source of selected){
    const b=roznavskaShell83(source);
    const base=b.yg+.14, terrain=(x,z)=>dem.surfaceAt(x,z)-base;
    const info=blockInfo(b);
    const {positions}=blockEntrance(b,null,terrain);
    assert.equal(positions.length,counts[b.i],b.i);
    const mesh=buildLoD3Buildings([source],dem,mats,{
      addPanel(){},addTri(){},addQuad(key,...args){
        for(const v of args.slice(0,4))assert.ok(v.every(Number.isFinite));
      }
    },{addPolygon(){}},atlas);
    const doors=mesh.children.find(o=>o.material?.name==='shopDoorArch');
    assert.equal(doors.count,positions.length,b.i);
    for(const {edge,x,setback75=0,setback73=setback75} of positions){
      const {tx,tz,party}=info.edges[edge],[a,c]=b.p[edge];
      assert.ok(!party);
      const wx=a+tx*x+tz*setback73,wz=c+tz*x-tx*setback73;
      const transforms=doors.instanceMatrix.array;
      const match=Array.from({length:doors.count},(_,i)=>i*16).some(k=>
        Math.hypot(transforms[k+12]-wx+.055*tz,transforms[k+14]-wz-.055*tx)<.001);
      assert.ok(match,b.i+'_'+edge);
      const cells=apartmentLayout(b,edge,u=>terrain(a+tx*u,c+tz*u));
      for(const q of cells)if(q.l<x&&q.r>x){
        if(q.balcony&&q.kind!=='entrance')assert.ok([2202,4885].includes(b.i)&&q.row>0&&q.b>terrain(wx,wz)+2.4);
        assert.ok(q.kind==='entrance'||q.b>terrain(wx,wz)+2.4);
      }
    }
  }
});

test('The three-storey stair facade at Gorkého has fifteen axes and a hipped silhouette',()=>{
  const b=selected.find(m=>m.i===4711);
  assert.equal(blockInfo(b).floors,3);
  assert.equal(b.rf.m,'hip');
  const front=apartmentLayout(b,0,()=>0);
  assert.equal(front.length,45);
  assert.equal(front.filter(c=>c.kind==='entrance').length,3);
  assert.ok(Math.abs(b.h+b.rise-13.80)<1e-8);
  assert.equal(selected.find(m=>m.i===3324).rf.m,'flat');
});

test('Roof scans and mast extents remain separate after adjusting the building datum',()=>{
  for(const [id,maxStructure,maxAerial] of [[3324,33.80,36.11],[4711,14.24,17.41],[854,29.84,0],[4648,14.14,0]]){
    const b={...models.find(m=>m.i===id)};
    for(const dy of [0,.83]){
      b.h+=dy;
      const base=b.yg+.14;
      let height=0,aerial=0,mast=false;
      const face=points=>{
        for(const [x,y,z] of points){
          assert.ok(Number.isFinite(x+y+z));
          if(mast)aerial=Math.max(aerial,y-base);
          else height=Math.max(height,y-base);
        }
      };
      const handled=renderEstateRoofs48(b,{
        addTri(_,a,c,d){face([a,c,d]);},
        addQuad(_,a,c,d,e){face([a,c,d,e]);},
        antennaPass(on){mast=on;}
      },base);
      assert.equal(!!handled,id===854);
      assert.ok(!mast);
      assert.ok(Math.abs(height-dy-maxStructure)<1e-6,id);
      assert.ok(Math.abs(aerial-(maxAerial?maxAerial+dy:0))<1e-6,id);
    }
  }
});
