import {Color} from 'three';
import halls from '../data/outer-halls.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {drawSection} from './industrialRoofs.js';

// BU / measured height of the highest part above the lowest ground.
// GKÚ Bratislava, NLC orthomosaic: roof outlines, ridge direction and
// median tones on unoccluded slopes. SRF1 does not cover these facades.
// The eave drops (including the rise of the barrel vault) are estimates.
// Do not generate doors, shopfronts, windows or other unseen details.
export function addOuterHalls(models,raw,dem){
  if(raw.length<halls[0].i||halls.some(q=>raw[q.i]))return;
  const ids=new Set(models.map(b=>b.i)),refs=new Set(models.map(b=>b.zbgis));
  if(halls.some(q=>ids.has(q.i)||refs.has(q.ref)))return;
  for(const record of halls){
    const {i,height,rise,ref}=record;
    const p=record.p.map(q=>q.slice()),g=p.map(q=>dem.heightAt(...q));
    const yg=g.reduce((s,n)=>s+n,0)/p.length,y0=Math.min(...g);
    const top=height-(yg-y0);
    models.push({i,p,yg,y0,h:top-rise,rise,surveyRidge:top,calibrated:true,
      zbgis:ref,outerHall:record,c:'industrial',f:record.f.slice(),l:0,
      rf:rise?{m:'hip',e:p}:{m:'flat'},w:'industrialWall',r:'roofSoffit',x:'#ced1d2'});
    raw[i]={p,t:'industrial',n:'',h:height,zbgis:ref};
  }
}

const paint=s=>new Color(s).toArray();
const wall=paint('#ced1d2');
function section(b){
  const {p,outerHall:{ends,arch},rise,h}=b;
  if(!rise)return {angle:0,points:[[0,h],[200,h]]};
  // Two pairs of surveyed corners locate the ends of the ridge. Retain
  // all concave BU corners in plan, even when not on this section.
  const centre=(a,c)=>p[a].map((x,i)=>(x+p[c][i])/2);
  const a=centre(ends[0],ends[1]),c=centre(ends[2],ends[3]);
  const theta=Math.atan2(a[0]-c[0],c[1]-a[1]);
  const tx=Math.cos(theta),tz=Math.sin(theta);
  const project=([x,z])=>x*tx+z*tz,dist=p.map(project);
  const lo=Math.min(...dist),width=Math.max(...dist)-lo,mid=project(a)-lo;
  const points=arch?Array.from({length:17},(_,j)=>{
    const t=j*Math.PI/16;
    return [(1-Math.cos(t))*width/2,h+rise*Math.sin(t)];
  }):[[0,h],[mid,h+rise],[width,h]];
  return {angle:theta*180/Math.PI,points,
    side:([x,,z])=>x*tx+z*tz-lo-(arch?width/2:mid)};
}

export function drawOuterHall(b,builder){
  const base=b.yg+.14;
  for(let i=0;i<b.p.length;i++){
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,b.y0-base-.5,b.h,0,wall);
  }
  const profile=section(b),tones=b.outerHall.tones.map(paint);
  const roof={
    addTri(k,a,c,d,u,v,w,n,_rgb,geometric){
      const second=profile.side && profile.side(a)+profile.side(c)+profile.side(d)>0;
      const color=n[1]===0?wall:tones[second?1:0];
      builder.addTri(k,a,c,d,u,v,w,n,color,geometric);
    }
  };
  drawSection(b,roof,base+b.h,b.r,tones[0],profile);
}
