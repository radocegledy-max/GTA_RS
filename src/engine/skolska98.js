import {Vector3} from 'three';
import {roofBox} from './rimava.js';
import {rod} from './mastRod91.js';

// Reference frame along the street, shared with the span to Bottova 2.
// Dimensions in metres. Only the support centres, stack sizes and
// surveyed slopes are resolved. Sections of flashings and cable estimated.
const dx=.809016994375,dz=.587785252292;
const street={x:214.72,z:298.06,dx,dz};
const market={x:115.9,z:225.883333333,dx,dz};
const metal='anthraciteMetal',iron=[.143,.127,.122],flue=[.76,.705,.629];
const world=(u,v,h)=>[street.x+u*dx-v*dz,h,street.z+u*dz+v*dx];
const local=([x,z])=>[(x-street.x)*dx+(z-street.z)*dz,(z-street.z)*dx-(x-street.x)*dz];
const plan=[[223.4,300.7],[217.8,308.1],[217.6,308.5],[230.9,318.2],[236.6,310.3]];
function matches(b){
  return b?.i===2985&&b.c==='cinziak'&&b.surveyRidge===14.38&&b.rf?.m==='hip'&&
    !b.airborneRoof&&b.p?.length===5&&b.p.every(([x,z],k)=>x===plan[k][0]&&z===plan[k][1]);
}
function stack(builder,frame,Y,u,v,w,d,lo,hi){
  roofBox(builder,frame,u,v,Y+lo,Y+hi-.09,w,d,'plasterClean',flue);
  roofBox(builder,frame,u,v,Y+hi-.09,Y+hi,w+.075,d+.075,metal,iron);
}

// Školská 3. SRF1 returns across the entire west end of the attic and
// photo 2985_0 support a gable. The east side slopes down to a hip.
// Four broad light stacks are also visible in the GKÚ/NLC orthophoto.
export function skolskaRoof98(b,builder,top,pitch){
  if(!matches(b))return false;
  const Y=top-10.61,crest=Y+14.38,ridge=1.83,H=top+.11;
  const west=8.10,start=21.10,east=start+(crest-H)/.937;
  const back=ridge-(crest-H)/.654,front=ridge+(crest-H)/.658;
  const outline=[[west,back,H],[west,ridge,crest],[west,front,H],[east,front,H],[east,back,H],[start,ridge,crest]];
  const v=outline.map(p=>world(...p)),under=v.map(([x,y,z])=>[x,y-.11,z]);
  const pale=[.77,.564,.557],dark=[.319,.246,.21];
  const quad=(key,a,b,c,d,n,rgb)=>builder.addQuad(key,a,b,c,d,[0,0],[1,0],[1,1],[0,1],n,rgb);
  const tri=(a,b,c,n,rgb)=>builder.addTri('plasterClean',a,b,c,[0,0],[1,0],[1,1],n,rgb);
  for(const [a,c,d]of [[0,1,5],[0,5,4],[1,2,3],[1,3,5],[5,3,4]]){
    pitch(v[a],v[c],v[d]);
    tri(under[a],under[d],under[c],[0,-1,0],dark);
  }
  for(let i=0;i<5;i++){
    const j=(i+1)%5;
    const [x,,z]=v[i],[s,,t]=v[j],k=1/Math.hypot(s-x,t-z);
    quad(metal,under[i],under[j],v[j],v[i],[(z-t)*k,0,(s-x)*k],iron);
  }
  // Close the gable up to the underside. The roof has an overhang,
  // so the pitch already rises above the plate at the wall corners.
  const breaks=[[0,.654],[0,-.658],[-.937,0]];
  for(const [j,[x,z]]of b.p.entries()){
    const [a,c]=b.p[(j+1)%5],k=1/Math.hypot(a-x,c-z);
    const n=[(z-c)*k,0,(a-x)*k];
    const heights=(point)=>{
      const [u,v]=local(point);
      return breaks.map(([l,m])=>l*(u-start)+m*(v-ridge));
    };
    const f=heights([x,z]),g=heights([a,c]),cuts=[0,1];
    for(let i=0;i<3;i++)for(let q=i+1;q<3;q++){
      const d=f[i]-f[q],e=g[i]-g[q];
      if(d*e<0)cuts.push(d/(d-e));
    }
    cuts.sort((l,r)=>l-r);
    const p=(s,high)=>[x+s*(a-x),high?crest-.11+Math.min(...f.map((h,i)=>h+s*(g[i]-h))):top,z+s*(c-z)];
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i];
      if(r-l>1e-6)quad('plasterClean',p(l,false),p(r,false),p(r,true),p(l,true),n,pale);
    }
  }
  for(const u of [11.77,21.94])stack(builder,street,Y,u,-.58,.63,1.42,12.02,14.48);
  for(const u of [13.32,20.07])stack(builder,street,Y,u,1.86,1.35,.59,13.63,14.83);
  return true;
}

// The span occurs independently in drives 15, 16, 26 and 45. Low
// point near the middle of the span, with a higher east anchor.
// Positions are relative to Školská 1, ground at -2.18 in the DEM.
export function skolskaWire98(u){
  return world(u,.0243*u+1.128,-2.18+11.19+.1215*u+.0049*u*u);
}
function span(builder,models){
  const west=models.find(q=>q.i===2141),east=models.find(q=>q.i===2985);
  if(!matches(east)||east.h!==10.61||west?.h!==5.35||west.surveyRidge!==9.98||
      west.p?.[0]?.[0]!==194.9||west.p[0][1]!==275.2)return;
  const start=-20.42,end=8.53;
  const p=new Vector3(...skolskaWire98(start));
  rod(builder,p.clone().setY(-2.18+9.62),p.clone().add(new Vector3(0,.085,0)),.089,iron);
  for(let i=1;i<=24;i++){
    const q=new Vector3(...skolskaWire98(start+(end-start)*i/24));
    rod(builder,p,q,.028,iron);
    p.copy(q);
  }
}

export function skolskaStacks98(b,builder,top,models){
  const s=b.roof46;
  if(!s||b.c!=='house'||b.airborneRoof||b.rf?.m!=='hip'||b.sectionEave!==s.h||
      !b.p?.every(([x,z])=>s.v.some(([u,v])=>x===u&&z===v)))return false;
  const Y=top-s.h;
  if(b.i===2990&&s.crest===8.972&&b.p.length===10){
    stack(builder,street,Y,-5.12,.86,.61,.53,7.77,9.65);
    stack(builder,street,Y,-1.56,.90,1.13,.53,7.77,9.77);
    if(b.h===s.h&&models)span(builder,models);
    return true;
  }
  if(b.i===2806&&s.crest===11.5417&&b.p.length===6){
    stack(builder,market,Y,3.70,1.60,1.04,.45,9.37,10.81);
    roofBox(builder,market,3.73,1.57,Y+10.78,Y+11.28,.21,.21,metal,iron);
    builder.antennaPass?.(true);
    roofBox(builder,market,-5.57,3.63,Y+10.72,Y+12.68,.125,.125,metal,iron);
    builder.antennaPass?.(false);
    return true;
  }
  return false;
}
