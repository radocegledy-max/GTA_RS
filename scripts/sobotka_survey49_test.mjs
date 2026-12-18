import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareSobotkaSurvey49,renderSobotkaSurvey49} from '../src/engine/sobotkaSurvey49.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const atlas=read('rs-scan-facades');
addSobotka(models,[],dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const find=i=>models.find(b=>b.i===i);
const area=p=>Math.abs(p.reduce((a,[x,,z],i)=>{
  const [u,,v]=p[(i+1)%p.length]; return a+x*v-z*u;
},0))*.5;

function capture(){
  const faces=[];
  const keep=(key,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    faces.push({key,p,height:Math.max(...p.map(v=>v[1])),area:area(p)});
  };
  return {faces,addPanel(){},addTri(k,a,b,c){keep(k,[a,b,c]);},addQuad(k,a,b,c,d){keep(k,[a,b,c,d]);}};
}

test('Two middle halls, the folded mill and the twin rooftop rooms follow their measured profiles',()=>{
  const selected=[6333,6353,6364,6437].map(find),before=structuredClone(selected);
  prepareSobotkaSurvey49(selected);
  assert.deepEqual(selected,before);
  for(const [id,crest,top] of [[6333,9.82,9.82],[6353,5.82,5.82],[6364,11.75,16.79],[6437,12.61,15.45]]){
    const b={...find(id)};
    for(const dy of [0,1.12]){
      b.h+=dy;
      const base=b.yg+.14,builder=capture();
      const replaced=renderSobotkaSurvey49(b,builder,base+b.h);
      assert.equal(replaced,true);
      const surfaces=builder.faces;
      const height=Math.max(...surfaces.map(f=>f.height))-base;
      assert.ok(Math.abs(height-dy-top)<.001,id);
      if(id===6364){
        const rooms=surfaces.filter(f=>f.key==='roofSlate'&&f.height>base+dy+crest+.001);
        assert.equal(rooms.length,4);
        for(const [j,h] of [15.25,15.47].entries())assert.ok(Math.abs(rooms[j*2].height-base-dy-h)<.001);
      }
      {
        const projected=surfaces.filter(f=>f.key.toLowerCase().includes('roof')&&f.height<=base+dy+crest+.001);
        const plan=b.p.map(([x,z])=>[x,0,z]);
        assert.ok(Math.abs(area(plan)-projected.reduce((n,f)=>n+f.area,0))<.001,id);
      }
    }
  }
});

test('All six roofs reach the actual renderer, preserving collision rings and primary eaves',()=>{
  const mats=new Proxy({},{get:(_,name)=>({name})});
  for(const [i,y] of [[6185,8.29],[6333,9.82],[6353,5.82],[6364,16.79],[6385,7.40],[6437,15.45]]){
    const b=find(i),captureAll=capture();
    let hits=0;
    buildLoD3Buildings([b],dem,mats,captureAll,{addPolygon(p){hits++;assert.deepEqual(p,b.p);}},atlas);
    assert.equal(hits,1,i);
    const top=Math.max(...captureAll.faces.map(f=>f.height))-b.yg-.14;
    if(i===6385){
      const roof=Math.max(...captureAll.faces.filter(f=>f.key==='roofTerra').map(f=>f.height))-b.yg-.14;
      assert.ok(Math.abs(roof-y)<.01,i+' roof '+roof);
      assert.ok(Math.abs(top-y-.44)<.01,i+' chimney '+top);
    }else assert.ok(Math.abs(top-y)<.01,i+' '+top);
    if(i===6385)assert.equal(captureAll.faces.filter(f=>f.key==='roofTerra'&&f.p.length===4).length,4);
  }
});
