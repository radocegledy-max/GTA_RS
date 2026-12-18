import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Hurbanova 4302/1A. GKÚ/NLC aerial image and SRF1 include the rear
// addition beyond the historical 6 m ancillary BU. Here all four outer
// walls follow C 1058/3, not the smaller BU or seven-corner OSM polygon.
// CP is a footprint guide only. Do not change the building register.
const ring=[[310.06,-158.46],[317.05,-167.78],[306.8,-174.83],[300.15,-165.66]];
const previous=[[308.1,-163],[306.6,-161.2],[309.9,-158.7],[311.2,-160.6],
  [316.6,-167.9],[310,-172.4],[305,-165.3]];
const datum=3.89,eave=5.75,crest=7.51;
export function prepareHurbanova60(models,raw,dem){
  const b=models.find(q=>q.i===5057);
  if(!b||b.c!=='garage'||b.hurban60||b.zbgis||b.west||b.ho?.length||
     b.p.length!==7||b.p.some(([x,z],i)=>Math.hypot(x-previous[i][0],z-previous[i][1])>.001))return;
  const p=ring.map(q=>q.slice()),levels=p.map(q=>dem.heightAt(...q));
  const yg=levels.reduce((a,t)=>a+t,0)/levels.length,h=datum+eave-yg-.14;
  Object.assign(b,{p,f:[0,2,2,2],y0:Math.min(...levels),yg,h,
    surveyRidge:h+crest-eave,rise:crest-eave,estimate:{source:'scan',h},
    calibrated:false,rf:{m:'hip',e:p},r:'roofTerra',x:'#cc949d',
    buFootprint:b.p,hurban60:true,garageEntry:3,gateCounts:{3:1}});
  if(raw[5057])raw[5057]={...raw[5057],p,h,buFootprint:raw[5057].buFootprint??raw[5057].p};
}

// applyGarageSurvey also contains a legacy section for the old polygon.
// Reapply only to this exact replacement, after all generic garage passes.
export function finishHurbanova60(models){
  const b=models.find(q=>q.hurban60);
  if(!b)return;
  b.h=datum+eave-b.yg-.14;
  b.surveyRidge=b.h+crest-eave;
  b.rise=crest-eave;
  b.rf={m:'hip',e:b.p};
  b.r='roofTerra';
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
}

const paint=hex=>new Color('#'+hex).toArray();
const rose=paint('cc949d'),trim=paint('ece3dc'),metal=paint('615f63');
const shade=paint('776e72'),gate=paint('4d515a'),slate=paint('737380');
const interp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function gateSide(f,dem,y){
  const a=f.L-3.68,b=f.L-.41;
  const bottom=Math.min(...[a,b,(a+b)/2].map(u=>dem.surfaceAt(...f.at(u,0))-y))-.05;
  f.face(0,a,-2,eave,0,rose);
  f.face(b,f.L,-2,eave,0,rose);
  f.face(a,b,-2,bottom,0,shade);
  f.face(a,b,3.18,eave,0,rose);
  f.face(a,b,bottom,3.18,-.16,gate);
  f.side(a,bottom,3.18,-.16,0,1,shade);
  f.side(b,bottom,3.18,-.16,0,-1,shade);
  f.slab(a,b,3.18,-.16,0,[0,-1,0],shade);
  f.slab(a,b,bottom,-.16,0,[0,1,0],shade);
  f.box(a-.09,b+.09,3.18,3.27,-.015,.09,trim);
  // A light horizontal band directly over the dark setback.
  f.face(a,b,3.87,4.68,.005,trim);
}
export function renderHurbanova60(b,builder,base,roofKey,roofRgb,dem){
  if(!b.hurban60)return false;
  const y=base+b.h-eave;
  const mix=(a,c,t)=>interp(b.p[a],b.p[c],t);
  const pts=[...b.p,mix(0,3,.7005),[305.964,-167.3829],mix(2,3,.5733),
    [309.8473,-165.0825],[308.2153,-166.2897],mix(2,3,.252),[308.1546,-170.3274]];
  const roof=[eave,eave,eave,3.87,eave,eave,eave,crest,crest,6.91,6.91];
  const pos=(i,h=roof[i])=>[pts[i][0],y+h,pts[i][1]];
  function wall(i,j,lo,h){
    const f=localFacade47({p:[pts[i],pts[j]]},0,builder,y);
    if(i===4&&j===0)gateSide(f,dem,y);
    else f.face(0,f.L,lo,h,0,h<4?shade:rose);
    if(i===2&&j===6)builder.addTri('plasterClean',pos(2),pos(6),pos(9),
      [0,0],[1,0],[.5,.4],f.n,rose);
    else f.box(0,f.L,h-.12,h,-.007,.065,metal);
  }
  for(const [i,j] of [[0,1],[1,2],[2,6],[4,0]])wall(i,j,-2,eave);
  for(const [i,j] of [[6,3],[3,4]])wall(i,j,-2,3.87);
  for(const [i,j] of [[6,5],[5,4]])wall(i,j,3.87,eave);
  const uv=i=>pts[i].map(v=>v/3.6);
  for(const [a,d,c] of [[0,1,7],[0,7,8],[0,8,4],[4,8,5],[5,8,10],[8,7,10],
    [7,1,10],[1,2,10],[2,9,10],[9,6,10],[6,5,10]])
    builder.addTri(roofKey,pos(a),pos(d),pos(c),uv(a),uv(d),uv(c),[0,1,0],roofRgb,true);
  for(const [a,d,c] of [[6,3,4],[6,4,5]])
    builder.addTri('roofBitumen',pos(a,3.87),pos(d,3.87),pos(c,3.87),
      uv(a),uv(d),uv(c),[0,1,0],slate,true);
  return true;
}
