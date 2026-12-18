import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {garageGate53,garageSide53} from '../src/engine/garageDetails53.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const reviews=JSON.parse(readFileSync(new URL('../src/data/wall-reviews.json',import.meta.url)));
const photos=new Set([...read('rs-scan-facades').photoKeys,...Object.keys(reviews)]);
for(const key of ['2057_0','2057_5'])assert.equal(reviews[key].eye.length,3);
const models=read('rs-buildings-3d').filter(b=>b.c==='garage');
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
let origin=0;
let overhead=0,panels=0,glazing=0,plaques=0;
for(const b of models)for(let i=0;i<b.p.length;i++){
  const key=b.i+'_'+i;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const calls=[];
  const builder={addQuad(mat,...args){
    const pts=args.slice(0,4);
    assert.ok(pts.flat().every(Number.isFinite),key);
    for(const [X,Y,Z] of pts){
      const u=((X-x)*(a-x)+(Z-z)*(c-z))/len;
      assert.ok(u>=0 && u<=len && Y>=origin-1e-6 && Y<=origin+b.h+.001,key+' panel extent');
    }
    calls.push(mat);
  }};
  origin=0;
  garageSide53(b,i,builder,0);
  if(calls.length){
    assert.ok(photos.has(key),key);
    if(key==='4874_3')glazing+=calls.filter(k=>k==='winGlassModern').length;
    if(b.i===3937)plaques++;
  }
  calls.length=0;
  const span=b.photoGateSpans?.[i]?.[0];
  const [u,w]=span??[len/2,len-.34];
  origin=b.yg+.14;
  const special=garageGate53(b,i,builder,b.yg+.14,u,w,Math.min(2.42,b.h-.18),b.photoGates?.[i]?.[0]);
  if(calls.length){
    assert.ok(photos.has(key)&&!(b.f[i]&1),key);
    if(special){
      assert.ok(span);
      if(b.i>=1913&&b.i<=1932){
        assert.equal(w,2.44);
        assert.ok(Math.abs(u-len/2)<.01);
      }
      overhead++;
    }else panels++;
  }
}
assert.deepEqual({overhead,panels,glazing,plaques},{overhead:19,panels:10,glazing:2,plaques:2});
