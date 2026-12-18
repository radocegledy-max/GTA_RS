import {Color} from 'three';
import {localFacade47} from './retail47.js';

// #3079, parcel 852422_860/2.C. There is no separate BU footprint.
// Three measured walls are visible from survey runs 16, 20 and 26.
// At .6–3.6 m above the local datum, median wall residuals in the
// observation box fall from 116 / 110 / 122 cm to 9 / 6 / 5 cm.
// The rear closure is inferred from the ends of the long walls.
// Keep the original legal outline available to the parcel inspector.
const original=[[-8.2,168.4],[-10,176.1],[-3,176.4],[-1.3,169]];
const outline=[[-6.5564,167.0138],[-7.8889,172.5455],[-3.4654,173.6111],[-2.1329,168.0793]];
const same=(p,r)=>p?.length===r.length&&p.every(([x,z],i)=>Math.hypot(x-r[i][0],z-r[i][1])<.0001);
const h=3.74,crest=4.07;
export function prepareYard64(models,raw,dem){
  const b=models.find(m=>m.i===3079);
  if(!b||b.c!=='house'||b.zbgis||b.ho?.length||b.h!==3.8||b.sectionEave||
     b.roof46||b.west||b.square||!same(b.p,original))return;
  const p=outline.map(q=>q.slice());
  const levels=p.map(([x,z])=>dem.heightAt(x,z));
  const src=b.p;
  Object.assign(b,{p,buFootprint:src,yard64:true,h,y0:Math.min(...levels),
    r:'roofBitumen',rf:{m:'flat',e:p},estimate:{h,source:'scan'},
    surveyRidge:crest,calibrated:false});
  if(raw?.[b.i])raw[b.i]={...raw[b.i],p,h,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
}

const paint=h=>new Color('#'+h).toArray();
const ochre=paint('b19774'),basecoat=paint('897d7b'),plinth=paint('61574f');
const dark=paint('544f4a'),cap=paint('67635e'),panel=paint('726f78');
function inset(f){
  // The right wall steps back .08–.15 m over a dark lower panel.
  // The view does not resolve a door, window or any text on it.
  const l=1.46,r=3.63,d=-.112,s=.43,t=2.92;
  f.face(0,l,s,t,0,basecoat);
  f.face(r,f.L,s,t,0,basecoat);
  f.side(l,s,t,d,0,1,dark);
  f.side(r,s,t,d,0,-1,dark);
  f.slab(l,r,s,d,0,[0,1,0],dark);
  f.slab(l,r,t,d,0,[0,-1,0],dark);
  f.face(l,r,s,t,d,panel);
}

export function renderYard64(b,builder,base,grid){
  if(b.i!==3079||!b.yard64||b.c!=='house'||b.h!==h||b.r!=='roofBitumen'||
    b.rf?.m!=='flat'||!same(b.p,outline))return false;
  grid.addPolygon(b.p);
  // A tree obscures most of the roof. Only the two edge levels are
  // resolved. Interpolate the shallow fall and use a neutral dark cap.
  const v=b.p.map(([x,z],i)=>[x,base+[crest,3.89,3.89,crest][i],z]);
  for(let i=0;i<4;i++){
    const f=localFacade47(b,i,builder,base),{face,L}=f;
    face(0,L,-3,.43,0,plinth);
    if(i===2)inset(f);
    else face(0,L,.43,2.92,0,basecoat);
    face(0,L,2.92,h,0,ochre);
    const a=v[i],c=v[(i+1)%4],bottom=([x,,z])=>[x,base+h,z];
    const lip=([x,y,z])=>[x,y-.105,z];
    builder.addQuad('plasterClean',bottom(a),bottom(c),lip(c),lip(a),
      [0,0],[1,0],[1,1],[0,1],f.n,ochre);
    builder.addQuad('plasterClean',lip(a),lip(c),c,a,
      [0,0],[1,0],[1,1],[0,1],f.n,cap);
  }
  for(const [a,c,d] of [[0,1,2],[0,2,3]]){
    const uv=i=>[v[i][0]/3.2,v[i][2]/3.2];
    builder.addTri(b.r,v[a],v[c],v[d],uv(a),uv(c),uv(d),[0,1,0],undefined,true);
  }
  return true;
}
