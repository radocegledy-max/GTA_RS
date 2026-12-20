import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,MeshStandardMaterial,Color} from 'three';
import {DemField} from '../src/engine/dem.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {garageSide53} from '../src/engine/garageDetails53.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import views from '../src/data/wall-blends.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem')),models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addSobotka(models,read('rimavska-sobota-osm').buildings,dem);
const b=models.find(q=>q.i===6124),source=structuredClone(b);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const {camera}=wallCamera(source,1,views['6124_1']);
const pixel=p=>{const q=new Vector3(...p).project(camera);return [(1+q.x)*63,(1-q.y)*28];};
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const plates=[],rings=[];
let painted=0;
const builder={
  addTri(){},
  addPanel(k,p,s,t,n,col){if(k==='plasterClean'&&col&&new Color(...col).getHex()===0xe0c7c8)painted++;},
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if(k!=='plasterClean'||!col)return;
    const hex=new Color(...col).getHex();
    if(hex===0xe0c7c8)painted++;
    if(hex===0xd9c6cd)plates.push([...pixel(a),...pixel(d)]);
  }
};
const stale=structuredClone(b);
stale.p[2][0]+=.23;
garageSide53(stale,1,builder,b.yg+.14);
garageSide53(b,2,builder,b.yg+.14);
assert.equal(plates.length,0);
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){rings.push(p);}},atlas);
assert.deepEqual(rings,[source.p]);
assert.equal(b.garageEntry,2);
assert.equal(painted,1);
assert.equal(plates.length,2);
for(const [j,target] of [[76,30,82,18],[114,30,121,18]].entries()){
  target.forEach((v,k)=>assert.ok(Math.abs(plates[j][k]-v)<1.2,plates[j]));
}
console.log('6124_1: two measured access covers on the exposed side, unchanged BU ring and gate.');
