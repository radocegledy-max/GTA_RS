import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {blockInfo,apartmentLayout,blockEntrance} from '../src/engine/blockLayout.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareEstateEntrances} from '../src/engine/estateEntrances.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const mats=new Proxy({},{get:(_,name)=>({name})});
const counts={2229:2,2230:2,2231:2,2232:3,2233:2,2381:4,2384:4,1276:3};
const selected=models.filter(b=>b.i in counts);

test('All 22 entries line up with the actual door geometry across sloping terrain',()=>{
  assert.equal(selected.length,Object.keys(counts).length);
  const old=structuredClone(selected);
  prepareEstateEntrances(selected);
  assert.deepEqual(selected,old);
  for(const b of selected){
    const base=b.yg+.14, terrain=(x,z)=>dem.surfaceAt(x,z)-base;
    const info=blockInfo(b);
    const {positions}=blockEntrance(b,null,terrain);
    assert.equal(positions.length,counts[b.i],b.i);
    const mesh=buildLoD3Buildings([b],dem,mats,{
      addPanel(){},addTri(){},addQuad(key,...args){
        for(const v of args.slice(0,4))assert.ok(v.every(Number.isFinite));
      }
    },{addPolygon(){}},atlas);
    const doors=mesh.children.find(o=>o.material?.name==='shopDoorArch');
    assert.equal(doors.count,positions.length,b.i);
    for(const {edge,x} of positions){
      const {tx,tz,party}=info.edges[edge],[a,c]=b.p[edge];
      assert.ok(!party);
      const wx=a+tx*x,wz=c+tz*x;
      const transforms=doors.instanceMatrix.array;
      const match=Array.from({length:doors.count},(_,i)=>i*16).some(k=>
        Math.hypot(transforms[k+12]-wx+.055*tz,transforms[k+14]-wz-.055*tx)<.001);
      assert.ok(match,b.i+'_'+edge);
      const cells=apartmentLayout(b,edge,u=>terrain(a+tx*u,c+tz*u));
      for(const q of cells)if(q.l<x&&q.r>x){
        assert.ok(!q.balcony);
        assert.ok(q.kind==='entrance'||q.b>terrain(wx,wz)+2.4);
      }
    }
  }
});

test('2230_2 photo matches the ten stacks and two landings on every floor',()=>{
  assert.ok(atlas.photoKeys.includes('2230_2'));
  const b=selected.find(q=>q.i===2230),cells=apartmentLayout(b,2,()=>0);
  assert.equal(cells.length,60);
  for(let row=0;row<6;row++){
    const axes=cells.filter(c=>c.row===row);
    assert.equal(axes.length,10);
    assert.ok(axes.every(c=>!c.balcony));
    assert.deepEqual(axes.filter(c=>c.kind==='entrance').map(c=>c.axis),row===0?[2,7]:[]);
  }
});
