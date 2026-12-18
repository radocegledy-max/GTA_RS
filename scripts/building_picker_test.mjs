import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Mesh, BoxGeometry, Raycaster, Vector3} from 'three';
import {buildingLinks,buildingQuery} from '../src/engine/buildingPicker.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const ray=(o,d,far=200)=>new Raycaster(new Vector3(...o),new Vector3(...d).normalize(),.19,far);
const square=(x,z,r)=>[[x-r,z-r],[x-r,z+r],[x+r,z+r],[x+r,z-r]];
const model={i:0,p:square(0,0,4),yg:0,y0:0,h:4,ho:[square(0,0,2)]};
const landmarks=new Group();
const church=new Mesh(new BoxGeometry(2,8,2));
church.name='Landmark_CatholicChurch';
church.position.set(0,4,-20);
landmarks.add(church);
const query=buildingQuery([{...model,i:27,p:square(0,-10,2),ho:[],h:8},model],landmarks);
assert.equal(query(ray([0,2,12],[0,0,-1])),0,'closest wall including ID zero');
assert.equal(query(ray([0,6,12],[0,0,-1])),27,'look over shorter wall');
assert.equal(query(ray([0,6,12],[0,0,-1],12)),null,'camera far clipping');
assert.equal(query(ray([0,12,12],[0,0,-1])),null,'sky');
assert.equal(query(ray([0,10,0],[0,-1,0])),null,'open courtyard');
assert.equal(query(ray([3,10,0],[0,-1,0])),0,'roof');
assert.equal(query(ray([0,2,0],[1,0,0])),0,'inner wall');
assert.equal(query(ray([0,4,-14],[0,0,-1])),2165,'standalone landmark');
assert.equal(query(ray([0,2,12],[0,-1,-1])),null,'ground');
const hill=buildingQuery([model],new Group(),{heightAt:(x,z)=>z>6&&z<10?5:0});
assert.equal(hill(ray([0,2,12],[0,0,-1])),null,'behind uphill terrain');
assert.deepEqual(buildingLinks(7,'https://example.test/?qa=1#debug'),{
  code:'RS_0007',editor:'https://example.test/?budovy=7',portal:'https://www.spravcovia.sk/pasport?id=RS_0007'
});

const read = name => JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
addOutbuildings(models,raw,new DemField(read('rimavska-sobota-dem')));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const city=buildingQuery(models,new Group());
for(const id of [2972,5783,5942,6098]) {
  const b=models.find(m=>m.i===id);
  const x=b.p.reduce((v,p)=>v+p[0],0)/b.p.length,z=b.p.reduce((v,p)=>v+p[1],0)/b.p.length;
  assert.equal(city(ray([x,b.yg+80,z],[0,-1,0])),id,'real model '+id);
}
console.log('Building picker OK:',models.length,'batched models plus landmark, inner walls, occlusion and private links');
