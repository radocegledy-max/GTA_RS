import {Color} from 'three';
import sections from '../data/mladeze131.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const [main,yard,garage,small]=sections;
const copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const pale=rgb('f6c68b'),plinth=rgb('946352'),rim=rgb('cf8056');
const oak=rgb('663e31'),iron=rgb('393338'),white=rgb('ece9e6'),grey=rgb('bcb9b6'),dark=rgb('50433d');

// Mládeže 944/30. Keep the four official BU contours separate
// from the roof overhangs and the walls on the four C parcels.
// Building.1269086 has a plan but no surveyed BU height or use.
export function addMladeze131(models,raw,dem){
  if(!dem||raw.length!==garage.i||!raw[garage.i-1]||
      models.some(q=>q.i===garage.i||q.i===small.i||sections.some(r=>q.zbgis===r.ref)))return;
  const a=models.find(q=>q.i===main.i),b=models.find(q=>q.i===yard.i);
  for(const [obj,r,h] of [[a,main,7.2],[b,yard,7.35]]){
    if(!obj||obj.c!=='house'||obj.zbgis||obj.square||obj.west||obj.ho?.length||
      obj.roof46||obj.h!==h||!same(obj.p,r.old)||!same(raw?.[obj.i]?.p,r.raw))return;
  }
  for(const [obj,r] of [[a,main],[b,yard],[{},garage],[{},small]]){
    const p=copy(r.p),s=r.section,added=r.old===null;
    const c=r===main?'house':'ancillary';
    Object.assign(obj,{i:r.i,p,c,f:p.map(()=>0),buFootprint:copy(r.official),mladeze131:r,
      rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:r.ref,
      surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
      yg:a.yg,x:r===small?'#50433d':'#f6c68b',w:'svHouse',l:0,
      r:r===main||r===yard?'roofBrownTile':'roofSlate'});
    if(r.use)obj.use=r.use;
    if(added){
      obj.y0=Math.min(...p.map(a=>dem.heightAt(...a)));
      models.push(obj);
    }
    raw[r.i]={...(raw[r.i]??{n:''}),p,zbgis:r.ref,h:r.height??s.crest,t:r.use||c};
  }
}
export function ground131(b){
  const r=b.mladeze131;
  if(r&&r.i===b.i&&b.zbgis===r.ref&&b.h===r.section.h&&same(b.p,r.p))return r.ground;
}

// Metres along the measured wall. The two lower openings and the
// rear of the balcony use the re-registered front elevation 2724_0.
// 1776946338.574565 and 1776946332.978048 cover the three roof
// levels, yard window, door, garage lights and small sloping shed.
const holes={
  '2724_0':[
    [1.25,1.58,3.09,3.08,.29,'trim'],[5.84,1.58,7.73,3.08,.29,'trim'],
    [2.41,3.86,6.60,6.27,1.23,'loggia']
  ],
  '2724_5':[[.98,1.81,3.67,3.18,.40,'triple']],
  '2724_6':[[2.96,5.08,4.01,6.21,.14],[4.54,5.08,5.57,6.21,.14]],
  '2724_7':[[.28,2.52,.80,3.14,.14],[1.56,2.52,2.10,3.14,.14],[7.56,2.33,8.12,3.15,.14]],
  '2732_1':[[.71,.62,2.32,2.08,.14,'triple'],[3.00,.10,5.44,2.14,.09,'gate'],[6.04,1.03,7.12,2.12,.13]],
  '6576_0':[[.26,.14,2.61,2.47,.21,'section'],[2.95,.14,5.31,2.47,.20,'section']],
  '6576_1':[[1.31,1.68,2.19,2.29,.12,'trim'],[3.23,1.68,4.10,2.29,.12,'trim']]
};
function panes(f,l,b,r,t,d,n=1){
  f.face(l,r,b,t,d-.007,oak);
  f.face(l+.052,r-.052,b+.058,t-.055,d,undefined,'winGlassModern');
  for(let k=1;k<n;k++){
    const u=l+(r-l)*k/n;
    f.box(u-.03,u+.03,b,t,d,d+.041,oak);
  }
}
function opening(f,[l,b,r,t,depth,kind]){
  const d=-depth;
  f.side(l,b,t,d,0,1,rim);f.side(r,b,t,d,0,-1,rim);
  f.slab(l,r,b,d,.05,[0,1,0],grey);f.slab(l,r,t,d,0,[0,-1,0],rim);
  if(kind==='loggia'){
    f.face(l,r,b,t,d,pale);
    panes(f,2.87,4.66,4.22,5.91,d+.012);
    panes(f,4.30,3.90,5.11,5.91,d+.012);
    panes(f,5.18,4.66,6.40,5.91,d+.012);
    for(let i=0;i<30;i++){
      const u=l+.05+(r-l-.10)*i/29;
      f.box(u-.011,u+.011,b,b+.94,-.16,-.135,iron);
    }
    f.box(l,r,b+.92,b+.97,-.16,-.114,iron);
    f.box(l,r,b+.05,b+.09,-.16,-.126,iron);
    f.box(l-.07,r+.07,t,t+.095,0,.15,rim);
  }else if(kind==='section'||kind==='gate'){
    f.face(l,r,b,t,d,kind==='section'?white:oak);
    if(kind==='section'){
      // 1776945982.696100. Four pressed fields per course. Keep
      // the depth of the measured door face between the shallow rims.
      const rise=(t-b)/5,width=(r-l)/4;
      for(let row=0;row<5;row++){
        const y=b+row*rise;
        if(row)f.face(l,r,y,y+.012,d+.006,grey);
        for(let col=0;col<4;col++){
          const a=l+(col+.15)*width,c=a+.70*width;
          f.face(a,c,y+.11,y+.128,d+.006,grey);
          f.face(a,c,y+rise-.128,y+rise-.11,d+.006,grey);
        }
      }
      // A circular diffuser centred above each bay. Mounting depth
      // is estimated, the frame does not establish a lit state.
      const u=(l+r)/2,y=2.74;
      f.box(u-.045,u+.045,y-.045,y+.045,0,.089,iron);
      const center=f.p(u,y,.13),nv=12;
      const at=(j,z)=>f.p(u+.082*Math.cos(2*Math.PI*j/nv),y+.082*Math.sin(2*Math.PI*j/nv),z);
      for(let j=0;j<nv;j++){
        const a=at(j,.13),c=at(j+1,.13),theta=(j+.5)*Math.PI*2/nv;
        f.builder.addTri('plasterClean',center,a,c,[.5,.5],[1,0],[1,1],f.n,white);
        f.builder.addQuad('plasterClean',a,at(j,.075),at(j+1,.075),c,[0,0],[1,0],[1,1],[0,1],
          [f.a*Math.cos(theta),Math.sin(theta),f.c*Math.cos(theta)],grey);
      }
    }else f.box((l+r)/2-.02,(l+r)/2+.02,b,t,d,d+.03,iron);
  }else{
    panes(f,l,b,r,t,d,kind==='triple'?3:1);
    f.box(l-.04,r+.04,b-.04,b,-.06,.08,grey);
    if(kind==='trim'){
      f.box(l-.095,l,b-.05,t+.10,0,.052,rim);
      f.box(r,r+.095,b-.05,t+.10,0,.052,rim);
      f.box(l,r,t,t+.10,0,.052,rim);
    }
  }
}

function satellite(f){
  // The white reflector sits against the break in the low roof.
  f.box(6.23,6.28,2.47,4.43,-4.95,-4.89,iron);
  const c=f.p(6.25,4.46,-4.92);
  const edge=a=>f.p(6.25+.34*Math.cos(a)+.11*Math.sin(a),4.46+.41*Math.sin(a),-4.92-.22*Math.sin(a));
  for(let i=0;i<16;i++){
    const l=edge(i*Math.PI/8),r=edge((i+1)*Math.PI/8);
    f.builder.addTri('plasterClean',c,l,r,[0,0],[1,0],[0,1],f.n,white);
    f.builder.addTri('plasterClean',c,r,l,[0,0],[1,0],[0,1],f.n.map(a=>-a),grey);
  }
}
export function renderMladeze131(b,builder,baseY,key,roofTint){
  if(!ground131(b))return false;
  const rec=b.mladeze131;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],holes[b.i+'_'+e]??[],rec===small?dark:pale,opening);
    if(rec===main){
      f.face(0,f.L,-3,.81,.008,plinth);
      if(e===5){
        f.box(.21,.81,7.56,9.33,-5.68,-4.56,oak);
        f.box(.16,.86,9.33,9.43,-5.73,-4.51,iron);
      }
    }
    if(rec===yard&&e===1){
      f.box(2.64,3.06,3.78,5.11,-4.66,-4.11,rim);
      f.box(2.59,3.11,5.11,5.22,-4.71,-4.06,oak);
    }
    if(rec===garage&&e===0){
      // The darker base runs up to the jambs, without covering a gate.
      for(const [a,c] of [[0,.26],[2.61,2.95],[5.31,f.L]])f.face(a,c,-2,.74,.01,plinth);
    }
    if(rec===garage&&e===1)satellite(f);
  }
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}
