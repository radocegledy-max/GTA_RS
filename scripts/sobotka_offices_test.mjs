// node scripts/sobotka_offices_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderSobotkaOffice} from '../src/engine/sobotkaOffices.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=[];
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),{});
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} ≠ ${y}`);
const mats=new Proxy({},{get:(cache,name)=>cache[name]??=new MeshStandardMaterial({name})});
let count=0;
for(const b of models)for(let i=0;i<b.p.length;i++){
  const ribbon=b.i===6219&&i===0,gable=b.i===6258&&i===2;
  if(!ribbon&&!gable){
    assert.equal(renderSobotkaOffice(b,i,null,dem),false);
    continue;
  }
  count++;
  const [x,z]=b.p[i],[x1,z1]=b.p[i+1],L=Math.hypot(x1-x,z1-z);
  const local=([a,h,c])=>[((a-x)*(x1-x)+(c-z)*(z1-z))/L,h-b.yg-.14,((c-z)*(x1-x)-(a-x)*(z1-z))/L];
  for(const delta of [0,.5]){
    const panels=[],lights=[],points=[],doorLights=[];
    const h=b.h+delta;
    function record(key,positions){
      const ps=positions.map(local);
      assert.ok(ps.flat().every(Number.isFinite));
      points.push(...ps);
      if(key==='sashPane')lights.push(ps);
      else if(key==='shopDoorArch')doorLights.push(ps);
      else assert.equal(key,'plasterClean');
      if(ps.length===3)panels.push(ps);
    }
    const builder={
      addTri:(key,a,b,c)=>record(key,[a,b,c]),
      addQuad:(key,a,b,c,d)=>record(key,[a,b,c,d]),
    };
    assert.equal(renderSobotkaOffice({...b,h},i,builder,dem),true);
    near(Math.max(...points.map(p=>p[1])),h+(gable?b.rise:0));
    near(Math.max(...points.map(p=>p[2])),gable?1.87:.28);
    assert.ok(points.every(([u])=>u>=-1e-7&&u<=L+1e-7));
    assert.equal(lights.length,ribbon?21:5);
    assert.equal(doorLights.length,ribbon?2:0);
    assert.equal(lights.filter(p=>p[0][1]<h/2).length,ribbon?10:2);
    assert.ok(lights.every(ps=>ps.every(p=>p[2]<-.09)));
    const windows=lights.reduce((sum,[a,b,c])=>sum+(b[0]-a[0])*(c[1]-b[1]),0);
    const outer=L*(h+b.yg+.14-b.y0+2.5+(gable?b.rise/2:0));
    const masonry=panels.reduce((sum,[a,b,c])=>sum+
      Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2,0);
    // Every sash and exactly one door are real cuts in the masonry.
    const doorWidth=ribbon?L/11-.148:2.61;
    near(outer-masonry-windows,doorWidth*((ribbon?2.52/7.1:2.37/5.1)*h-.025));
    if(delta===0){
      // The general roof builder must not also cap the punched gable.
      let panes=0,peak=-Infinity,wallTriangles=0,mast=false,tip=-Infinity;
      function collect(key,...positions){
        const ps=positions.map(local);
        if(mast)tip=Math.max(tip,...ps.map(p=>p[1]));
        else peak=Math.max(peak,...ps.map(p=>p[1]));
        if(key==='sashPane')panes++;
        if(key==='plasterClean'&&ps.length===3&&ps.every(p=>Math.abs(p[2])<1e-6))wallTriangles++;
      }
      buildLoD3Buildings([b],dem,mats,{
        antennaPass:value=>mast=value,
        addQuad:(key,a,b,c,d)=>collect(key,a,b,c,d),
        addTri:(key,a,b,c)=>collect(key,a,b,c),
      },{addPolygon(){}});
      near(peak,h+b.rise);
      if(gable)near(tip,9.74);
      assert.equal(panes,lights.length);
      assert.equal(wallTriangles,panels.length);
    }
  }
}
assert.equal(count,2);
console.log('Sobôtka 6219/0 and 6258/2 – 26 recessed windows, 2 doors, continuous gable, landing and canopy OK');
