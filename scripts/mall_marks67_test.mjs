import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Triangle,Vector3} from 'three';
import {DemField} from '../src/engine/dem.js';
import {renderCentreMall} from '../src/engine/centreMall.js';

const read=f=>readFileSync(new URL('../public/'+f,import.meta.url));
const json=f=>JSON.parse(read(f));
const dem=new DemField(json('data/rimavska-sobota-dem.json'));
const b=json('data/rs-buildings-3d.json').find(q=>q.i===2132);
b.h=15.71;
const units=[];
let antenna=false,top=-Infinity;
const builder={
  antennaPass(on){antenna=on;},
  addQuad(key,...args){
    const p=args.slice(0,4).map(q=>new Vector3(...q));
    if(!antenna){top=Math.max(top,...p.map(q=>q.y));return;}
    units.push(new Triangle(p[0],p[1],p[2]),new Triangle(p[0],p[2],p[3]));
  }
};
assert.ok(renderCentreMall(b,builder,dem));
assert.equal(units.length,8*5*2);
assert.ok(Math.abs(top-b.yg-.14-16.92)<.001);
// Every inside point over the actual structural top goes through this
// test, including isolated echoes. Keep the existing audit independent.
function interior(x,z){
  for(let i=0;i<4;i++){
    const [u,v]=b.p[i],[a,c]=b.p[(i+1)%4];
    if(((z-v)*(a-u)-(x-u)*(c-v))/Math.hypot(a-u,c-v)>=-.6)return false;
  }
  return true;
}
const [bx,bz]=json('data/rs-wall-alignment.json').registration.bias;
const point=new Vector3(),target=new Vector3(),distances=[],cells=new Map();
for(const tile of json('scan-tiles/index.json').tiles){
  if(Math.abs(tile.cx+254)>89||Math.abs(tile.cz-36)>89)continue;
  const data=gunzipSync(read('scan-tiles/'+tile.file));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const n=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+4*j),step=data.readFloatLE(20+4*j)/65535;
    let v=0;
    return k=>lo+((v=(v+data.readUInt16LE(36+2*(j*n+k)))&65535)*step);
  });
  for(let k=0;k<n;k++){
    const x=X(k)-bx,y=Y(k),z=Z(k)-bz;
    if(y<=top+1.5||x<-286||x>-223||z<4||z>69||!interior(x,z))continue;
    point.set(x,y,z);
    distances.push(Math.min(...units.map(t=>t.closestPointToPoint(point,target).distanceTo(point))));
    const key=Math.floor(x)*65536+Math.floor(z);
    cells.set(key,(cells.get(key)||0)+1);
  }
}
distances.sort((a,b)=>a-b);
const n=distances.length,median=distances[n>>1],p95=distances[Math.floor(.95*n)],max=distances.at(-1);
const groups=[...cells.values()].filter(q=>q>=2).length;
console.log('Centre mall SRF1 echoes over roof, distance to supports',{groups,n,median,p95,max});
assert.equal(groups,7);
assert.equal(n,47);
assert.ok(median<.05&&p95<.085&&max<.14);
