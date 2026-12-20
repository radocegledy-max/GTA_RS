import {loadingCanopy} from './loadingCanopy.js';
import {Color} from 'three';
import halls from '../data/outer-halls.json' with {type:'json'};
import revised from '../data/hall-revisions.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {drawSection} from './industrialRoofs.js';

// BU / measured height of the highest part above the lowest ground.
// GKÚ Bratislava, NLC orthomosaic: roof outlines, ridge direction and
// median tones on unoccluded slopes. Among the newly added enclosed halls, only
// 6564_2 has useful SRF1 support. The 450 observations of this wall bound
// the top within 0.02 m. Plan offsets vary along it, so retain the BU edge.
// Apart from the two measured gables, eave drops are estimates.
// C 944/2: only the northern half remains visible. Keep the 145.6 m²
// existing outline. The 5 m register height refers to the original hall.
// On C 2903/124, align one corner to #4157 to avoid a 1.15 m² overlap.
// C 3778/9 and /10 share a single light roof, with no courtyard notch.
// Do not generate doors, shopfronts, windows or other unseen details.
export function addOuterHalls(models,raw,dem){
  if(raw.length<halls[0].i||halls.some(q=>raw[q.i]))return;
  const ids=new Set(models.map(b=>b.i)),refs=new Set(models.map(b=>b.zbgis));
  if(halls.some(q=>ids.has(q.i)||refs.has(q.ref)))return;
  for(const record of [...halls,...revised]){
    const old=record.sourceStart!=null ? models.find(b=>b.i===record.i) : null;
    if(record.sourceStart!=null && (!old||old.p[0][0]!==record.sourceStart||!raw[record.i]))continue;
    const {i,height,rise,ref}=record;
    const p=record.p.map(q=>q.slice()),g=p.map(q=>dem.heightAt(...q));
    const yg=g.reduce((s,n)=>s+n,0)/p.length,y0=Math.min(...g);
    if(record.canopy){
      const parent=models.find(b=>b.i===record.canopy);
      models.push(loadingCanopy(record,p,y0,yg,parent));
      raw[i]={p,t:'canopy',n:'',h:height,zbgis:ref};
      continue;
    }
    // Existing 4413 and 5142: a registered end-wall section resolves
    // the eave lines and crest, which disagree with the cadastral top.
    // Measured ordinates are relative to the lowest ground, before
    // application of the game's 14 cm street offset. Keep BU unaltered.
    const top=record.measured ? record.measured[1]-(yg+.14-y0) : height-(yg-y0);
    const patch={i,p,yg,y0,h:top-rise,rise,surveyRidge:top,calibrated:true,
      zbgis:ref,outerHall:record,c:'industrial',f:record.f.slice(),l:0,
      rf:rise?{m:'hip',e:p}:{m:'flat'},w:'industrialWall',r:'roofSoffit',x:'#ced1d2'};
    if(record.measured)patch.estimate={source:'scan',h:patch.h};
    if(old)Object.assign(old,patch,{buFootprint:old.p});
    else models.push(patch);
    raw[i]={...raw[i],...(old?{buFootprint:raw[i].p}:{}),
      p,t:'industrial',n:raw[i]?.n??'',h:height,zbgis:ref};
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
  const lo=Math.min(...dist),width=Math.max(...dist)-lo;
  const measured=b.outerHall.measured;
  if(measured){
    const [left,peak,right,u]=measured;
    const base=b.yg+.14-b.y0;
    return {angle:theta*180/Math.PI,points:[[0,left-base],[u,peak-base],[width,right-base]],
      side:([x,,z])=>x*tx+z*tz-lo-u};
  }
  const mid=project(a)-lo;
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
    const sample=(b.i===6564&&i===2)||b.outerHall.face===i?paint(b.outerHall.wall):wall;
    f.face(0,f.L,b.y0-base-.5,b.h,0,sample);
  }
  const {p,outerHall:record}=b;
  if(b.i===6560){
    // C 3713/4. The orange annex terminates at the step in the BU
    // perimeter. End the pitched silo roof here, keeping the outer
    // corners intact. The roof edge and the cap use the same vertex.
    const [a,c,k]=record.split;
    const dx=p[c][0]-p[a][0],dz=p[c][1]-p[a][1];
    const f=((p[k][0]-p[a][0])*dx+(p[k][1]-p[a][1])*dz)/(dx*dx+dz*dz);
    const q=[p[a][0]+f*dx,p[a][1]+f*dz];
    const main=[p[a],q,...p.slice(k)];
    roofPart({...b,p:main,outerHall:{...record,ends:[0,5,1,3]}},builder,base);
    roofPart({...b,p:[q,...p.slice(c,k+1)],rise:0,outerHall:{tones:record.annex}},builder,base);
  }else if(b.i===6563){
    // C 3803/27. Preserve the light and dark roofs as distinct surfaces.
    const [a,c]=record.split;
    roofPart({...b,p:p.slice(a,c+1)},builder,base);
    roofPart({...b,p:[...p.slice(c),...p.slice(0,a+1)],outerHall:{tones:record.annex}},builder,base);
  }else roofPart(b,builder,base);
}

function roofPart(b,builder,base){
  const profile=section(b),tones=b.outerHall.tones.map(paint);
  const roof={
    addTri(k,a,c,d,u,v,w,n,_rgb,geometric){
      const second=profile.side && profile.side(a)+profile.side(c)+profile.side(d)>0;
      let color=n[1]===0?wall:tones[second?1:0];
      if(n[1]===0 && b.outerHall.measured){
        const i=b.outerHall.face,l=b.p[i],r=b.p[(i+1)%b.p.length];
        if(n[0]*(l[1]-r[1])+n[2]*(r[0]-l[0])>1)color=paint(b.outerHall.wall);
      }
      builder.addTri(k,a,c,d,u,v,w,n,color,geometric);
    }
  };
  drawSection(b,roof,base+b.h,b.r,tones[0],profile);
}
