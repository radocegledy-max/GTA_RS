import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// CP 852422_2461.C has one residential BU. Its street end and the
// rough OSM rectangle align, but the latter stops halfway up the roof.
// Projected from GKÚ BU 9D64D103-B9CB-41DB-B9EE-7010552F921A, CC BY 4.0.
// Two adjoining vertices match the garage on 5921 to the nearest 0.1 mm.
const key='9D64D103-B9CB-41DB-B9EE-7010552F921A';
const plan=[[-728.2616,-289.096],[-722.3303,-295.3094],[-733.157,-305.7203],
  [-736.7332,-301.9831],[-738.0943,-300.5629],[-735.1774,-297.7577],[-736.1812,-296.7012]];
const old=[[-723.4,-293],[-730.2,-299.5],[-734.3,-295.3],[-727.5,-288.7]];
const datum=-2.81;
export function prepareCukrovarska59(models,raw,dem){
  const b=models.find(q=>q.i===4189);
  if(!b||b.c!=='house'||b.zbgis||b.cukrovarska59||b.ho?.length||b.p.length!==4||
     !b.p.every(([x,z],i)=>Math.hypot(x-old[i][0],z-old[i][1])<.001))return;
  const p=plan.map(q=>q.slice());
  const levels=p.map(([x,z])=>dem.heightAt(x,z));
  const yg=levels.reduce((a,t)=>a+t,0)/levels.length;
  const h=4.65+datum-yg-.14;
  Object.assign(b,{p,f:[2,0,1,0,0,0,0],y0:Math.min(...levels),yg,h,
    surveyRidge:h+3.28,rise:3.28,estimate:{source:'scan',h},calibrated:false,
    rf:{m:'hip',e:p},r:'roofTerra',x:'#f1e7a9',buFootprint:b.p,zbgis:key,cukrovarska59:true});
  if(raw[4189])raw[4189]={...raw[4189],p,h,zbgis:key,
    buFootprint:raw[4189].buFootprint??raw[4189].p};
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('ede8bd'),sun=paint('e7ce60'),white=paint('f1eee8'),trim=paint('e1d9bf');
const timber=paint('60382a'),stone=paint('978573'),steel=paint('796a65');
function window(f,l,r,s,t){
  f.face(l,r,s,t,-.18,undefined,'winGlassModern');
  f.side(l,s,t,-.18,0,1,trim);f.side(r,s,t,-.18,0,-1,trim);
  f.slab(l,r,s,-.18,.076,[0,1,0],trim);f.slab(l,r,t,-.18,0,[0,-1,0],trim);
  for(const a of [l,(l+r)*.5,r])f.box(a-.031,a+.031,s,t,-.18,-.086,timber);
  for(const a of [s,t])f.box(l,r,a-.036,a+.036,-.18,-.085,timber);
  f.box(l-.07,r+.07,s-.063,s+.022,-.18,.106,white);
}

function street(f){
  // The lower two pairs and two attic windows are distinct in the
  // coloured point cloud. Preserve the solid part of the end wall.
  const openings=[[1.58,2.95,2.68,3.83],[5.60,6.97,2.68,3.83],
    [4.21,5.08,5.45,6.42],[5.58,6.44,5.45,6.42]];
  const xy=[0,-2.5,f.L,-2.5,f.L,5.05,5.33,7.93,1.81,5.03,0,4.65],holes=[];
  for(const [l,r,s,t] of openings){
    holes.push(xy.length/2);
    xy.push(l,s,l,t,r,t,r,s);
  }
  const pos=[],uv=[];
  for(let k=0;k<xy.length;k+=2){
    pos.push(f.p(xy[k],xy[k+1],0));
    uv.push([xy[k]/4.2,xy[k+1]/4.2]);
  }
  const faces=earcut(xy,holes);
  if(f.builder.addPanel)f.builder.addPanel('plasterClean',pos,uv,faces,f.n,pale);
  else for(let j=0;j<faces.length;j+=3){
    const tri=faces.slice(j,j+3);
    f.builder.addTri('plasterClean',...tri.map(k=>pos[k]),...tri.map(k=>uv[k]),f.n,pale);
  }
  for(const q of openings)window(f,...q);
  f.face(0,f.L,-2.5,1.69,.008,stone);
  f.face(0,f.L,1.69,2.48,.008,sun);
  f.box(0,f.L,2.48,2.56,.002,.078,white);
  f.box(0,f.L,3.92,4.02,.002,.065,white);
  f.face(1.89,6.98,4.02,4.21,.008,sun);
  f.box(3.88,6.75,5.12,5.21,.002,.065,white);
}

export function renderCukrovarska59(b,builder,base,roofKey,rgb){
  if(!b.cukrovarska59||b.i!==4189||b.c!=='house')return false;
  const y=base+b.h-4.65;
  const f=localFacade47(b,0,builder,y);
  street(f);
  // All positions use the start of the corrected street facade.
  // U runs along it, depth is positive towards the shared garage wall.
  // The lower reverse pitch and the rear termination are interpolated.
  const v=b.p.map(([x,z],i)=>[x,y+[4.65,5.05,5.05,6.35,4.75,4.75,4.65][i],z]);
  const pt=(s,d,t)=>f.p(s,t,-d);
  const end=b.p[2],next=b.p[3],a=.655;
  v.push([end[0]+(next[0]-end[0])*a,y+7.85,end[1]+(next[1]-end[1])*a], // 7
    pt(1.81,0,5.03),pt(5.33,0,7.93),pt(5.28,4,7.85),pt(5.25,7.94,7.85), // 8–11
    pt(5.25,10.97,7.85),pt(1.49,7.94,7.85),pt(1.49,5.75,6.86), // 12–14
    pt(1.49,10.2,6.86),pt(1.49,5.75,5.75),pt(1.49,10.2,5.75)); // 15–17
  const up=[0,1,0];
  const uv=([x,,z])=>[x/2.5,z/2.5];
  for(const face of [[9,1,10],[10,1,11],[11,1,12],[12,1,2],[12,2,7],
      [12,7,3],[12,3,4],[12,4,5],[0,8,16],[8,9,10],[8,10,16],
      [10,14,11],[14,11,13],[11,12,15],[11,15,13],[12,17,5],
      [0,16,6],[16,17,6],[17,5,6]]){
    const p=face.map(k=>v[k]);
    builder.addTri(roofKey,...p,...p.map(uv),up,rgb,true);
  }
  // Close the projecting gable, including the two short cheeks.
  const cheek=(i,j,k,n)=>builder.addTri('plasterClean',v[i],v[j],v[k],[0,0],[1,0],[.5,.4],n,pale);
  cheek(10,14,16,f.n);cheek(12,15,17,f.n.map(t=>-t));
  const out=[-f.a,0,-f.c];
  cheek(16,14,13,out);cheek(16,13,17,out);cheek(17,13,15,out);
  const down=p=>[p[0],y-2.5,p[2]];
  const wall=(i,j)=>{
    const x=v[j][0]-v[i][0],z=v[j][2]-v[i][2],L=Math.hypot(x,z);
    builder.addQuad('plasterClean',down(v[i]),down(v[j]),v[j],v[i],
      [0,0],[L/4,0],[L/4,(v[j][1]-y+2.5)/4],[0,(v[i][1]-y+2.5)/4],[-z/L,0,x/L],pale);
  };
  for(const [i,j] of [[1,2],[2,7],[7,3],[3,4],[4,5],[5,6],[6,0]])wall(i,j);
  for(const [i,j] of [[0,8],[8,9],[9,1]]){
    const p=v[i],q=v[j];
    const off=(r,h)=>[r[0]+f.n[0]*.07,r[1]+h,r[2]+f.n[2]*.07];
    builder.addQuad('plasterClean',off(p,-.14),off(q,-.14),off(q,0),off(p,0),
      [0,0],[1,0],[1,1],[0,1],f.n,timber);
    builder.addQuad(roofKey,p,q,off(q,0),off(p,0),uv(p),uv(q),uv(off(q,0)),uv(off(p,0)),up,rgb);
  }
  const room={x:f.x,z:f.z,dx:f.a,dz:f.c};
  for(const [s,d] of [[3.82,3.43],[5.28,10.18]]){
    roofBox(builder,room,s,-d,y+6.46,y+8.54,.48,.42,'plasterClean',trim);
    roofBox(builder,room,s,-d,y+8.54,y+8.65,.58,.52,'anthraciteMetal',steel);
  }
  builder.antennaPass?.(true);
  roofBox(builder,room,3.21,-10.39,y+6.56,y+10.73,.074,.074,'anthraciteMetal');
  builder.antennaPass?.(false);
  return true;
}
