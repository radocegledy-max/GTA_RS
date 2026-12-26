// v85: loggias of family houses, roof heights of flat houses, foot of the wall (src/engine/loggias85.js, bases80.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder} from '../src/engine/city.js';
import {wall85,loggia85,useLoggias85} from '../src/engine/loggias85.js';
import {PLINTH80,TRIM80,finish80} from '../src/engine/bases80.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const {walls,lift}=read('../src/data/loggias85.json'),plans=new Map(read('../public/data/rs-buildings-3d.json').map(b=>[b.i,{...b,loggia85:true}]));
const ads=read('../public/data/rs-ad-surfaces90.json');
const own=k=>k.split('_').map(Number);
const edge=(b,i)=>{const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z);return {x,z,L,t:[(a-x)/L,(c-z)/L]};};
const pool=()=>({n:0,pushBox(){this.n++;}});
const draw=k=>{
  const [id,i]=own(k),b={...plans.get(id)},B=new BucketBuilder(),p={glass:pool(),trim:pool(),dark:pool(),iron:pool()};
  if(lift[id])b.h=lift[id];
  const whole=loggia85(b,i,{builder:B,yStreet:0,dem:{surfaceAt:()=>-.3},addDoor(){},...p});
  return {b,i,B,p,whole};
};

test('every wall is found on the plan by its corner and length',()=>{
  for(const [k,w] of Object.entries(walls)){
    const [id,i]=own(k);
    assert.deepEqual(wall85(plans.get(id),i),w,k);
    assert.ok(w.src,k+' without a source');
  }
});
test('openings keep inside the loggia, slabs and railings inside its opening',()=>{
  for(const [k,w] of Object.entries(walls)){
    assert.ok(w.F-w.K>.4,k+' depth');
    for(const [l,b,r,t] of w.holes)assert.ok(r-l>1&&t-(b??0)>1.8&&(!w.box||l>w.box[0]&&r<w.box[1]&&t<w.box[3]),k);
    for(const q of w.back??[])assert.ok(w.holes.some(h=>q[1]>h[0]-.05&&q[3]<h[2]+.05&&q[4]<h[3]+.02),k+' '+q);
    for(const q of w.rails??[])assert.ok(w.holes.some(h=>q[0]>=h[0]-.01&&q[1]<=h[2]+.01&&q[2]+1<h[3]),k+' rail');
  }
});
test('the body stands in front of the wall as measured and the loggia has a back wall',()=>{
  for(const [k,w] of Object.entries(walls)){
    const {b,i,B,p,whole}=draw(k),{x,z,t}=edge(b,i),{pos}=B.buckets.get('plasterClean');
    let far=-9;
    for(let j=0;j<pos.length;j+=3){assert.ok(pos.slice(j,j+3).every(Number.isFinite),k);far=Math.max(far,(pos[j]-x)*-t[1]+(pos[j+2]-z)*t[0]);}
    assert.ok(far>w.F-.01&&far<w.F+.1,k+' '+far);
    assert.equal(whole,!!w.base,k);
    assert.ok(p.glass.n>0,k);
  }
});
test('the frame meets the roof: no body stands more than 0.9 m above the wall head',()=>{
  for(const [k,w] of Object.entries(walls)){
    const h=lift[own(k)[0]];
    if(h&&w.box)assert.ok(w.box[3]<h+.35&&w.box[3]>h-1.7,k+' '+w.box[3]+' '+h);
  }
});
test('roofs are lifted once and only on flat houses within reach of the scan',()=>{
  const m=(o={})=>({i:5080,h:4.84,rf:{m:'flat'},p:[],...o});
  const b=m();
  assert.deepEqual(useLoggias85([b]),[5080]);
  assert.equal(b.h,lift[5080]);
  assert.deepEqual(useLoggias85([b,m({h:3}),m({rf:{m:'hip'}}),m({partOf:7}),m({i:1})]),[]);
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(main.indexOf('useLoggias85(buildings3d)')<main.indexOf('useFinish80(buildings3d)')&&main.includes('useLoggias85(buildings3d)'));
});
test('no body stands in front of an advertising surface',()=>{
  for(const [k,w] of Object.entries(walls)){
    const [id,i]=own(k),{x,z,L,t}=edge(plans.get(id),i);
    for(const a of ads){
      const u=(a.x-x)*t[0]+(a.z-z)*t[1],o=Math.abs((a.x-x)*t[1]-(a.z-z)*t[0]);
      assert.ok(o>2||u<-a.w/2-.5||u>L+a.w/2+.5,k+' '+a.id);
    }
  }
});
test('the foot takes the paint of the wall also where the walls are panels with shared corners',()=>{
  const B=new BucketBuilder(),uv=[[0,0],[1,0],[1,1],[0,1]],q=[[0,0,0],[1,0,0],[1,3,0],[0,3,0]];
  const wall=(s,c)=>B.addPanel('plasterClean',[[0,0,0],[s,0,0],[s,3,0],[0,3,0]],uv,[0,1,2,0,2,3],[0,0,1],c);
  wall(50,[.1,.1,.9]); // the building before
  const from=B.buckets.get('plasterClean').pos.length;
  wall(10,[.8,.4,.2]);wall(1,[.1,.9,.1]);wall(1.1,[.1,.9,.1]);
  const to=B.buckets.get('plasterClean').pos.length;
  wall(60,[.9,.1,.1]); // the building after
  B.addQuad(PLINTH80,...q,...uv,[0,0,1]);
  finish80(B,[from,to],[0,18],[0,0]);
  B.buckets.get(PLINTH80).col.slice(0,3).forEach((v,j)=>assert.ok(Math.abs(v-[.56,.28,.14][j])<1e-6));
});
test('doors and railings are kept out of the paint of the walls',()=>{
  const {B}=draw('5085_1');
  assert.ok(B.buckets.get(TRIM80)?.pos.length>0);
});
test('dark boards drawn with the plaster do not blacken the foot, a dark house keeps its own',()=>{
  const uv=[[0,0],[1,0],[1,1],[0,1]],q=[[0,0,0],[1,0,0],[1,3,0],[0,3,0]];
  const foot=parts=>{
    const B=new BucketBuilder();
    for(const [w,c] of parts)B.addPanel('plasterClean',[[0,0,0],[w,0,0],[w,3,0],[0,3,0]],uv,[0,1,2,0,2,3],[0,0,1],c);
    B.addQuad(PLINTH80,...q,...uv,[0,0,1]);
    finish80(B,[0,B.buckets.get('plasterClean').pos.length],[0,18],[0,0]);
    return B.buckets.get(PLINTH80).col[0]/.7;
  };
  const dark=[.05,.05,.05];
  assert.ok(Math.abs(foot([[10,dark],[8,[.8,.7,.6]],[7,[.75,.7,.6]]])-.8)<1e-6);
  assert.ok(Math.abs(foot([[20,dark],[8,[.8,.7,.6]]])-.05)<1e-6);
});
test('a bare model keeps the walls of the older surveys',()=>{
  const b={...plans.get(5080),loggia85:undefined};
  assert.equal(wall85(b,2),null);
  assert.equal(loggia85(b,2,{}),false);
  useLoggias85([b]);
  assert.ok(wall85(b,2));
});
