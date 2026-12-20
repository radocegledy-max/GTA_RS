import {Color} from 'three';
import houses from '../data/okruzna123.json' with {type:'json'};
import finishes from '../data/house-roofs44.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const copy=p=>p.map(q=>q.slice());
const rgb=hex=>new Color('#'+hex).toArray();
const pale=rgb('e6ddd2'),yellow=rgb('d9b677'),pink=rgb('e0cab5'),stone=rgb('ad9881');
const plinth=rgb('978573'),plank=rgb('6c3a2a'),rail=rgb('4e3632'),post=rgb('403739');

// One installation for both neighbours. Changing only 1710 would put
// its roof 1.22 m² into the old hip of the red house on parcel 46/2.
// ZBGIS has no measured height for the latter. Keep the BU shape as
// metadata, use the actual SRF1 roof and C parcel at pavement level.
export function addOkruzna123(models,raw){
  const pair=houses.map(r=>models.find(b=>b.i===r.i));
  if(!pair.every((b,j)=>{
    const rec=houses[j];
    return b&&b.c==='house'&&!b.zbgis&&!b.square&&!b.west&&!b.ho?.length&&b.h===5.9&&
      !b.roof46&&same(b.p,rec.old)&&same(raw?.[b.i]?.p,rec.raw)&&
      !models.some(q=>q.i!==b.i&&q.zbgis===rec.ref);
  }))return;
  pair.forEach((b,j)=>{
    const rec=houses[j],p=copy(rec.p),s=rec.section;
    Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),okruzna123:rec,
      rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,
      surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
      x:j?'#e6ddd2':'#e0cab5'});
    if(j){
      b.roofFinish44=finishes[b.i].finish;
      b.r=b.roofFinish44.key;
      raw[b.i]={...raw[b.i],p};
    }else{
      b.zbgis=rec.ref;
      raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
    }
  });
}
function record(b){
  const r=b.okruzna123;
  return r&&r.i===b.i&&b.h===r.section.h&&same(b.p,r.p)?r:null;
}
export function ground123(b){
  return record(b)?.ground;
}

const openings={
  '1710_2':[[2.71,1.19,3.98,3.21,.12,'door'],[1.69,5.04,4.14,6.37,.17]],
  '1710_4':[[.95,1.94,3.29,3.37,.30],[.96,4.96,3.28,6.29,.29]],
  '1711_2':[[1.54,.12,2.77,2.11,.34,'door'],[4.47,.96,5.48,1.98,.37,'oak'],
    [.55,3.15,2.91,4.79,.31,'oak'],[4.19,3.13,6.48,4.76,.35,'oak']]
};
function balcony(f,l,r,h,d,t,n){
  f.box(l,r,h-.19,h,0,d,stone);
  for(const u of [l+.024,r-.024]){
    f.box(u-.023,u+.023,h,h+t,.02,d-.03,rail);
    f.box(u-.032,u+.032,h+t-.052,h+t,.01,d,post);
  }
  f.box(l,r,h+t-.057,h+t,d-.11,d-.01,post);
  f.box(l,r,h+.034,h+.083,d-.11,d-.01,post);
  const a=(r-l)/n;
  for(let k=0;k<n;k++){
    const u=l+k*a;
    f.box(u+.012,u+a-.012,h+.08,h+t-.05,d-.076,d-.056,k%2?plank:rail);
  }
}
function steps(f,dem,y0){
  // The concrete landing runs to C 41/3's shoulder. The remaining
  // 2.40 m leads down to the local terrain. The rail follows the run.
  const l=2.86,r=4.36,top=1.19,deck=1.56,end=3.96;
  const count=8,run=(end-deck)/(count-1);
  const rise=(top-(dem.surfaceAt(...f.at(3.61,end))-y0))/count;
  f.box(2.49,4.62,-1,top,0,deck,stone);
  for(let k=1;k<count;k++){
    const a=deck+(k-1)*run,h=top-k*rise;
    f.box(l,r,-1,h,a,a+run,stone);
    f.box(l-.02,r+.02,h-.052,h,a,a+run+.025,plinth);
  }
  for(const u of [l+.06,r-.06]){
    f.box(u-.025,u+.025,top+.866,top+.918,0,deck,post);
    for(const k of [0,3,7]){
      const a=deck+k*run-.05,h=top-k*rise;
      f.box(u-.022,u+.022,h-.02,h+.89,a-.022,a+.022,post);
    }
    const p=(s,d,y)=>f.p(u+s,y,d);
    for(const sign of [-1,1]){
      const a=top+.918,z=a-(count-1)*rise,s=sign*.025;
      f.builder.addQuad('plasterClean',p(s,deck,a),p(s,end,z),p(s,end,z-.052),p(s,deck,a-.052),
        [0,0],[1,0],[1,1],[0,1],[sign*f.a,0,sign*f.c],post);
      const h=a+(sign>0?0:-.052),k=z+(sign>0?0:-.052);
      f.builder.addQuad('plasterClean',p(-.025,deck,h),p(-.025,end,k),p(.025,end,k),p(.025,deck,h),
        [0,0],[1,0],[1,1],[0,1],[0,sign,0],post);
    }
  }
}

export function renderOkruzna123(b,builder,base,dem,key,tint){
  const r=record(b);
  if(!r)return false;
  const g={p:r.body},main=b.i===1710;
  for(let e=0;e<g.p.length;e++){
    const f=localFacade47(g,e,builder,base);
    const cells=openings[b.i+'_'+e]??[];
    surveyedWall122(f,r.profiles[e],cells,main?(e===2?yellow:pink):pale);
    f.face(0,f.L,-3,main ? .77 : .10,.009,plinth);
    for(const [l,y,j,t,d,k] of cells)if(k==='door'){
      f.box(l+.05,j-.05,y+.04,y+.57,-d,-d+.03,plank);
      f.box(j-.22,j-.083,y+.9,y+.967,-d+.032,-d+.11,post);
    }
    if(main&&e===2){
      steps(f,dem,base);
      balcony(f,.46,4.50,3.72,1.85,1.16,25);
    }
    if(!main&&e===2)balcony(f,.17,6.84,2.42,1.24,1.22,34);
  }
  return pitchedRoof122(b,builder,base,key,tint,r);
}
