// Orthophoto check for the three sections and the full-length ridge.
// Run with node scripts/sobotka_6064_test.mjs (Python 3 and Pillow).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {addSobotka} from '../src/engine/sobotka.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import survey from '../public/data/rs-bu.json' with {type:'json'};
import {renderSobotkaHome} from '../src/engine/sobotkaHomes.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d');
addSobotka(models,read('rimavska-sobota-osm').buildings,new DemField(read('rimavska-sobota-dem')));
useMeasuredHeights(models,survey,{});
const b=models.find(b=>b.i===6064);
const [[x,z],[a,c]]=b.rf.e.slice(2,4);
const length=Math.hypot(a-x,c-z), tx=(a-x)/length,tz=(c-z)/length;
const station=([u,,v])=>(u-x)*tx+(v-z)*tz;
const colors=new Map(), tips=[], gables=[];
const peak=survey[b.i].h+b.y0+.14;

assert.ok(renderSobotkaHome(b,b.yg+.14+b.h,{
  addQuad(){},
  addTri(key,p,q,r,u,v,w,n,rgb){
    if(key==='plasterClean')return gables.push(r);
    const id=rgb.join(',');
    if(!colors.has(id))colors.set(id,[]);
    for(const pt of [p,q,r]){
      colors.get(id).push(station(pt));
      assert.ok(pt[1]<=peak+.01);
      if(Math.abs(pt[1]-peak)<.01)tips.push(station(pt));
    }
  }
},'roofTerra',[]));
assert.equal(gables.length,2);
assert.ok(gables.every(p=>Math.abs(p[1]-peak)<.01));
assert.ok(Math.min(...tips)<.1 && Math.max(...tips)>length-.1);
const intervals=Array.from(colors.values(),s=>[Math.min(...s),Math.max(...s)]).sort((a,b)=>a[0]-b[0]);
assert.equal(intervals.length,3);
for(const i of [1,2])assert.ok(Math.abs(intervals[i][0]-intervals[i-1][1])<.001);

// Independent lower-resolution imagery shipped with the terrain. Check
// the red cast and the light/dark slope separation at the two ends.
const image=fileURLToPath(new URL('../public/textures/RS_Sobotka_Ortho.jpg',import.meta.url));
const samples=JSON.parse(execFileSync('python3',['-c',`
import json,sys,statistics
from PIL import Image
im=Image.open(sys.argv[1])
x,z,tx,tz,spans=json.loads(sys.argv[2])
def pixel(s,d):
    u=x+tx*s+tz*d
    v=z+tz*s-tx*d
    return im.getpixel((int((u+3276)*im.width/1260),int((v+2016)*im.height/4032)))
def sample(span):
    lo,hi=span
    pix=[pixel(i/2,d) for i in range(round(2*lo)+3,round(2*hi)-3) for d in range(2,9)]
    return statistics.median(r-g for r,g,b in pix)
def contrast(s):
    return statistics.median((sum(pixel(s,d))-sum(pixel(s,d+4)))/3 for d in [3,3.5,4])
print(json.dumps([[sample(span) for span in spans],[contrast(s) for s in [1.5,41.5]]]))
`,image,JSON.stringify([x,z,tx,tz,intervals])],{encoding:'utf8'}));
const [[south,middle,north],slopes]=samples;
assert.ok(south>middle+20 && north>middle+40);
assert.ok(slopes.every(n=>n>15));
console.log({intervals,samples,peak});
