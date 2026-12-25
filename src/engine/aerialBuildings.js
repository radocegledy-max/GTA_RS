// Corrections of roofs and heights against the state airborne scan
// (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0), cross-checked with the 2024
// orthophoto and the 2026 ground scan. Regenerate with
// scripts/aerial/. Nothing here is inferred: a plan is only
// changed where the scanned roof is fitted within 30 cm.
//   gone   structures absent from both the scan and the 2024 photo
//   ruins  roofless walls [height]
//   roofs  d: vertical shift of an otherwise matching roof
//          q: parts of the plan with their own eave and roof mesh
import data from '../data/aerial-buildings.json' with {type:'json'};
import {housePitch62} from './houseSections.js';
import {Color} from 'three';

const gone=new Set(data.gone);
// Everything keyed by the edge of the original plan.
const edgeKeys=['gateCounts','surveyGates','photoGates','photoGateSpans','sectionPaint','sectionWindows','homeDoors'];
const keep=['i','c','w','r','x','l','n','west','use','zbgis','y0','yg','roofFinish44','hallFinish53','orthoRoofRgb','sobotkaAccess','groundShift'];

function wing(b,part,k,entries){
  const o={};
  for(const key of keep)if(b[key]!==undefined)o[key]=b[key];
  o.partOf=b.i;
  // Parts split by height can have different roofing; colour from the photo.
  if(part.r){o.r=o.originalRoof=part.r;o.photoRoof=part.c.map(v=>v/1000);delete o.roofFinish44;delete o.hallFinish53;}
  if(k||part.e.some((e,j)=>e!==j)||part.p.length!==b.p.length)o.i=1e6+b.i*100+k;
  o.p=part.p;
  if(part.ho)o.ho=part.ho;
  o.edgeOf=part.e.map(e=>e<0?-1:e%1000);
  o.edgeFull=part.e.map(e=>e>=0&&e<1000?e:-1);
  // A cut between two parts is an internal wall. Only its share above the
  // lower roof is visible and no openings are known there.
  o.f=o.edgeOf.map(e=>e<0?1:b.f?.[e]??0);
  o.h=part.h;
  o.aerial=true;
  o.estimate={source:'aerial',h:part.h};
  if(part.t){
    o.rf={m:'hip',e:part.p};
    o.aerialRoof={h:part.h,v:part.v,t:part.t};
    o.sectionEave=part.h;
    o.surveyRidge=Math.max(...part.v.map(v=>v[2]));
    o.rise=o.surveyRidge-part.h;
  }else o.rf={m:'flat'};
  for(const key of edgeKeys){
    const value=b[key];
    if(!value||typeof value!=='object')continue;
    const mapped={};
    o.edgeFull.forEach((e,j)=>{if(e>=0&&value[e]!=null)mapped[j]=value[e]});
    if(Object.keys(mapped).length)o[key]=mapped;
  }
  const door=entries.map(e=>o.edgeOf.indexOf(e)).filter(j=>j>=0);
  if(b.garageEntries){if(door.length)o.garageEntries=door;}
  else if(door.length)o[b.c==='garage'?'garageEntry':'houseEntry']=door[0];
  o.length=part.p.reduce((s,[x,z],j)=>{
    const [a,c]=part.p[(j+1)%part.p.length];
    return s+(o.f[j]&2?Math.hypot(a-x,c-z):0);
  },0);
  return o;
}

// Divide a building into parts with their own ring, eave and roof.
// finish(part,q) may complete each part before the building is summed up.
export function splitAerial(b,q,finish){
  const known=b.garageEntries??[b.garageEntry??b.houseEntry].flat().filter(Number.isInteger);
  const parts=q.map((part,k)=>wing(b,part,k,known));
  if(finish)parts.forEach((part,k)=>finish(part,q[k]));
  // One building keeps one front door: on the part that holds the known
  // entrance, otherwise on the one with the longest street front.
  const hasDoor=parts.some(p=>p.garageEntries||p.garageEntry!=null||p.houseEntry!=null);
  const main=parts.reduce((a,p)=>p.length>a.length||(p.length===a.length&&p.h>a.h)?p:a);
  for(const p of parts){
    const own=p.garageEntries||p.garageEntry!=null||p.houseEntry!=null;
    if(hasDoor?!own:p!==main)p.noEntry=true;
    delete p.length;
  }
  for(const key of Object.keys(b))if(!keep.includes(key)&&!['p','f','ho','estimate'].includes(key))delete b[key];
  const top=Math.max(...parts.map(p=>p.surveyRidge??p.h));
  Object.assign(b,{h:main.h,surveyRidge:top,rise:Math.max(0,top-main.h),rf:main.rf,
    estimate:{source:'aerial',h:main.h},surveyWings:parts});
  return parts;
}

export function useAerialBuildings(models){
  for(let n=models.length-1;n>=0;n--){
    const b=models[n];
    if(gone.has(b.i)){models.splice(n,1);continue;}
    if(data.ruins[b.i]){b.openShell=b.h=data.ruins[b.i];b.rf={m:'flat'};continue;}
    const fix=data.roofs[b.i];
    if(!fix)continue;
    if(fix.d!=null){
      b.h=+(b.h+fix.d).toFixed(3);
      for(const key of ['surveyRidge','sectionEave','blockHeight'])if(Number.isFinite(b[key]))b[key]+=fix.d;
      for(const w of b.surveyWings??[]){
        w.h+=fix.d;
        for(const key of ['surveyRidge','sectionEave','blockHeight'])if(Number.isFinite(w[key]))w[key]+=fix.d;
      }
      b.aerialShift=fix.d;
      continue;
    }
    splitAerial(b,fix.q);
  }
  return models;
}

export function renderAerialRoof(b,yTop,builder,key,rgb,walls,ironPool,closeGables){
  const s=b.aerialRoof;
  if(!s)return false;
  const vertices=s.v.map(([x,z,y])=>[x,yTop+y-s.h,z]);
  for(const [a,d,c] of s.t)housePitch62(builder,key,rgb,vertices[a],vertices[d],vertices[c]);
  closeGables(b,yTop,builder,vertices,walls,ironPool);
  return true;
}

// Roofless walls, 40 cm thick, with open ground inside.
export function renderOpenShell(b,builder,yStreet,dem,colliderGrid){
  if(!b.openShell)return false;
  const p=b.p,n=p.length,rgb=new Color(b.x||'#b9b2a5').toArray(),top=yStreet+b.openShell,t=.4;
  let area=0;
  p.forEach(([x,z],i)=>{const [a,c]=p[(i+1)%n];area+=x*c-a*z});
  const s=area>0?1:-1;
  const inner=p.map(([x,z],i)=>{
    const [a,c]=p[(i+n-1)%n],[u,v]=p[(i+1)%n];
    const l=Math.hypot(x-a,z-c)||1,m=Math.hypot(u-x,v-z)||1;
    const n0=[-(z-c)/l*s,(x-a)/l*s],n1=[-(v-z)/m*s,(u-x)/m*s];
    const k=t/Math.max(.35,1+n0[0]*n1[0]+n0[1]*n1[1]);
    return [x+(n0[0]+n1[0])*k,z+(n0[1]+n1[1])*k];
  });
  colliderGrid.addPolygon(p);
  for(let i=0;i<n;i++){
    const a=p[i],c=p[(i+1)%n],d=inner[i],e=inner[(i+1)%n],len=Math.hypot(c[0]-a[0],c[1]-a[1]);
    if(len<.05)continue;
    const out=[(c[1]-a[1])/len*s,0,-(c[0]-a[0])/len*s],back=out.map(v=>-v);
    const low=(q)=>dem.heightAt(...q)-.4;
    const uv=[[0,0],[len/4,0],[len/4,b.openShell/4],[0,b.openShell/4]];
    builder.addQuad('plasterClean',[a[0],low(a),a[1]],[c[0],low(c),c[1]],[c[0],top,c[1]],[a[0],top,a[1]],...uv,out,rgb);
    builder.addQuad('plasterClean',[e[0],low(e),e[1]],[d[0],low(d),d[1]],[d[0],top,d[1]],[e[0],top,e[1]],...uv,back,rgb);
    builder.addQuad('plasterClean',[a[0],top,a[1]],[c[0],top,c[1]],[e[0],top,e[1]],[d[0],top,d[1]],...uv,[0,1,0],rgb);
  }
  return true;
}
