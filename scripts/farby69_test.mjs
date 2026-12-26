import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {mark69,paint69,frame69,frames69,material69,step69,family69,tint69,linear69,house69} from '../src/engine/wallColors69.js';

const fix=JSON.parse(readFileSync('src/data/wall-colors69.json'));
const buildings=new Map(JSON.parse(readFileSync('public/data/rs-buildings-3d.json')).map(b=>[b.i,b]));
const photo=JSON.parse(readFileSync('public/data/rs-photo-walls.json'));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lab=c=>{
  const [r,g,b]=c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
  const x=f((.4124*r+.3576*g+.1805*b)/.95047),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
};
const dE=(a,b)=>Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i]));

const hand=new Set([4050,4801,1635,4270,1,6082]);
for(const f of ['facades53','facades63','hand-models56']){
  const d=JSON.parse(readFileSync(`src/data/${f}.json`));
  for(const part of ['paint','brick','topBrick','boards','models'])for(const k of Object.keys(d[part]??{}))hand.add(+String(k).split('_')[0]);
}
const pictured=new Set(Object.keys(photo.walls).map(k=>house69(+k.split('_')[0])));

test('every paint is a reading or a measurement of that building',()=>{
  const walls=Object.entries(fix.walls);
  assert.ok(walls.length>=300);
  assert.equal(walls.length,fix.counts.walls);
  for(const [id,q] of walls){
    // Plans, bodies added from the air and small structures of other layers share the wall code.
    assert.match(id,/^\d+$/);
    for(const was of q.also??[])assert.ok(was.length===3&&!family69(was,q.was),id);
    assert.match(q.c,/^#[0-9a-f]{6}$/,id);
    assert.equal(q.was.length,3,id);
    assert.ok(['citanie71','nalezy66','meranie69'].includes(q.src)||(q.src==='majiteľ'&&id==='2869'),id); // 2869: the owner's report, no view of ours
    if(q.src!=='meranie69')assert.ok(q.q===1||q.q===2,id);
    // A second paint names the faces it replaces, and they are another paint than the main one.
    assert.equal('c2' in q,'was2' in q,id);
    if(q.c2){
      assert.match(q.c2,/^#[0-9a-f]{6}$/,id);
      assert.ok(!family69(q.was2,q.was),id);
    }
    // Whites are read as 235-250, never burnt out.
    assert.ok(Math.max(...rgb(q.c))<=252,id);
  }
});

test('hand-made houses and photographed walls keep their walls, plinths and material',()=>{
  for(const id of [...Object.keys(fix.walls),...Object.keys(fix.plinth),...fix.sheet]){
    assert.ok(!pictured.has(+id),id);
    assert.ok(!hand.has(+id),id);
  }
  for(const [id,f] of Object.entries(fix.frames)){
    assert.ok(!hand.has(+id),id);
    assert.ok(['biele','hnedé','tmavé'].includes(f),id);
  }
  for(const [id,c] of Object.entries(fix.plinth))assert.match(c,/^#[0-9a-f]{6}$/,id);
  assert.equal(Object.keys(fix.plinth).length,fix.counts.plinth);
  assert.equal(Object.keys(fix.frames).length,fix.counts.frames);
});

test('the paint replaces the plaster of its building only and keeps drawn steps',()=>{
  const col=[],bucket={col,pos:col,nrm:[]},other={col:[.1,.2,.3],pos:[0,0,0]};
  const builder={buckets:new Map([['plasterClean',bucket],['roofTerra',other]])};
  const push=(c,n=3)=>{for(let i=0;i<n;i++)col.push(...c);};
  const was=[.6,.5,.4];
  mark69(builder,7);push([.9,.9,.9]);
  mark69(builder,1000842);push(was);push(was.map(v=>v*.59));push(was.map(v=>v*1.1));push(was.map(v=>v*.1));
  push([.57,.04,.027]);   // a red band on the same house is its second paint
  mark69(builder,9);push([.2,.3,.4]);
  const n=paint69(builder,null,{walls:{8:{c:'#c08040',was,c2:'#204060',was2:[.57,.04,.027]}}});
  assert.equal(n,1);
  const t=tint69('#c08040'),at=i=>col.slice(i*9,i*9+3);
  const near=(a,b)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-9));
  near(at(0),[.9,.9,.9]);
  near(at(1),t);
  near(at(2),t.map(v=>v*.59));
  near(at(3),t);
  near(at(4),t.map(v=>v*.3));
  near(at(5),tint69('#204060'));
  near(at(6),[.2,.3,.4]);
  assert.deepEqual(other.col,[.1,.2,.3]);
  // The marks are used once.
  assert.equal(paint69(builder,null,{walls:{8:{c:'#000000',was}}}),0);
});

test('paint, tint and step',()=>{
  assert.ok(family69([.6,.5,.4],[.6,.5,.4])&&family69([.3,.25,.2],[.6,.5,.4])&&family69([.62,.6,.6],[.74,.6,.57]));
  assert.ok(!family69([.57,.04,.027],[.6,.5,.4])&&!family69([.25,.24,.09],[.61,.49,.35])&&!family69([0,0,0],[.6,.5,.4]));
  assert.equal(step69(.5,.5),1);
  assert.equal(step69(.45,.5),1);
  assert.ok(Math.abs(step69(.3,.5)-.6)<1e-9);
  assert.equal(step69(.01,.5),.3);
  assert.equal(step69(2,.5),1.3);
  const t=tint69('#ffffff');
  assert.ok(t[0]>1.13&&t[2]>1.25&&t[2]<1.26);
  assert.deepEqual(linear69('#000000'),[0,0,0]);
  assert.equal(house69(1000842),8);
  assert.equal(house69(4050),4050);
});

test('the plinth of a building leaves the stone bucket for its own colour',()=>{
  const made=[];
  const stone={pos:[],nrm:[],uv:[],col:[]};
  const builder={buckets:new Map([['plinthArch',stone]]),addTri(key,a,b,c,ua,ub,uc,n,rgb){made.push({key,a,b,c,rgb});this.buckets.set(key,{pos:[]});}};
  const tri=(x)=>{stone.pos.push(x,0,0,x+1,0,0,x,1,0);stone.nrm.push(0,0,1,0,0,1,0,0,1);stone.uv.push(0,0,1,0,0,1);};
  mark69(builder,5);tri(0);
  mark69(builder,6);tri(10);
  const mats={plinthArch:{clone(){return {color:{set(v){this.v=v;}},vertexColors:false};}}};
  paint69(builder,mats,{plinth:{6:'#404040'}});
  assert.equal(made.length,1);
  assert.equal(made[0].key,'plinth69');
  assert.deepEqual(made[0].b,[11,0,0]);
  assert.ok(made[0].rgb.every(v=>v>.1&&v<.3));
  // The face of building 6 has no area left in the shared bucket, that of building 5 is whole.
  assert.deepEqual(stone.pos.slice(9),[10,0,0,10,0,0,10,0,0]);
  assert.deepEqual(stone.pos.slice(0,9),[0,0,0,1,0,0,0,1,0]);
  assert.equal(mats.plinth69.vertexColors,true);
});

test('frames and sheet walls go by the building',()=>{
  class Pool{constructor(){this.transforms=[];}buildMesh(){return {brown:true};}}
  const white=new Pool(),dark=new Pool();
  globalThis.__data69={frames:{11:'hnedé',12:'tmavé',13:'biele'},sheet:[20]};
  try{
    assert.equal(frame69(10,white,white,dark),white);
    assert.equal(frame69(12,white,white,dark),dark);
    assert.equal(frame69(13,dark,white,dark),white);
    const brown=frame69(11,white,white,dark);
    assert.ok(brown!==white&&brown!==dark&&brown instanceof Pool);
    assert.equal(frame69(1001100,dark,white,dark),brown);
    assert.equal(material69(20),'sheet53');
    assert.equal(material69(21),undefined);
    brown.transforms.push(0,0,0,1,1,1,0);
    const added=[],mats={winFrameDark:{clone(){return {color:{set(){}}};}}};
    assert.ok(frames69({add:m=>added.push(m)},{},mats));
    assert.equal(added.length,1);
    assert.ok(mats.winFrameBrown69);
  }finally{delete globalThis.__data69;}
});

test('the building loop marks every building and paints once at its end',()=>{
  const s=readFileSync('src/engine/buildings3d.js','utf8');
  assert.equal(s.match(/mark69\(bldBuilder,part\.i\);/g)?.length,1);
  assert.equal(s.match(/paint69\(bldBuilder,mats\);/g)?.length,1);
  assert.ok(s.indexOf('mark69(bldBuilder,part.i);')<s.indexOf('paint69(bldBuilder,mats);'));
  assert.ok(s.indexOf('paint69(bldBuilder,mats);')<s.indexOf('renderAerialStructures(bldBuilder'));
  assert.equal(s.match(/frame69\(/g)?.length,4);
  assert.equal(s.match(/frames69\(root,unitBox,mats\);/g)?.length,1);
  assert.equal(s.match(/material69\(idx\)/g)?.length,1);
});
