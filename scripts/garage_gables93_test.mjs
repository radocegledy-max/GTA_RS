import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Vector3,Color} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareGarageGables93,renderGarageGables93} from '../src/engine/garageGables93.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import views from '../src/data/wall-blends.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const originals=new Map(models.filter(b=>[5760,5665].includes(b.i)).map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const report={};
for(const [id,edge,crest,width] of [[5760,2,3.49,72],[5665,3,3.87,80]]){
  const b=models.find(q=>q.i===id),source=originals.get(id),base=b.yg+.14;
  const stale=structuredClone(source);
  stale.p[0][1]+=.11;
  prepareGarageGables93([stale]);
  assert.ok(!stale.garageGable93);
  assert.equal(renderGarageGables93({...b,p:stale.p},{},{}),false);
  assert.deepEqual(b.p,source.p);
  assert.equal(b.zbgis,source.zbgis);
  assert.equal(b.surveyRidge,crest);
  const {camera}=wallCamera(source,edge,views[id+'_'+edge]);
  const pixel=p=>{
    const v=new Vector3(...p).project(camera);
    return [(1+v.x)*width/2,(1-v.y)*29];
  };
  const emit=q=>{
    const rings=[],roof=[],panels=[];
    const builder={
      addTri(k,a,c,d,s,t,u,n,col,roofFace){
        assert.ok([a,c,d].flat().every(Number.isFinite));
        if(roofFace)roof.push([a,c,d]);
      },
      addQuad(k,a,c,d,e,s,t,u,v,n,col){
        assert.ok([a,c,d,e].flat().every(Number.isFinite));
        if(col&&new Vector3(...n).dot(camera.getWorldDirection(new Vector3()))<-.95)panels.push({hex:new Color(...col).getHex(),a:pixel(a),d:pixel(d)});
      }
    };
    buildLoD3Buildings([q],dem,mats,builder,{addPolygon(p){rings.push(p);}},atlas);
    assert.equal(rings.length,1);
    assert.equal(rings[0].length,4);
    assert.equal(roof.length,id===5760?142:4);
    return {p:rings[0],base,roof,panels,top:Math.max(...roof.flat().map(p=>p[1]))-base};
  };
  const {p,roof,panels,top}=emit(b);
  assert.ok(Math.abs(top-crest)<1e-6);
  const raised=emit({...b,h:b.h+.51});
  assert.ok(Math.abs(raised.top-crest-.51)<1e-6);
  assert.deepEqual(p,raised.p);
  if(id===5760){
    const rails=panels.filter(q=>q.hex===0x655954&&q.d[0]-q.a[0]>55);
    assert.equal(rails.length,3);
    rails.forEach(({a,d},i)=>assert.ok(Math.abs((a[1]+d[1])/2-[54,38,19][i])<1.1));
    const {camera:side}=wallCamera(source,3,views['5760_3']);
    const line=roof.flat().filter(q=>q[1]-base<2.2);
    for(const q of line)assert.ok(Math.abs((1-new Vector3(...q).project(side).y)*29-15)<1);
  }else{
    const panel=panels.find(q=>q.hex===0x737b92&&q.d[0]-q.a[0]>50);
    assert.ok(panel&&Math.abs(panel.d[0]-64)<1.5&&Math.abs(panel.d[1]-14)<1.5);
  }
  report[id]={p,roof,base};
}
console.log(process.argv.includes('--report')?JSON.stringify(report):
  '5760 and 5665: measured gables, matched three reference crops, collision and height edits OK');
