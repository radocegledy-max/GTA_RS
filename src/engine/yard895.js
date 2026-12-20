import {Color,Vector3} from 'three';

// Rimavská Sobota, súp. č. 3351 and the adjacent open yard. The two
// industrial BU records share one edge (895/23 and 895/3). On the
// GKÚ/NLC orthophoto the light sheet and green L are separate roofs.
const id=6539,ref='351580F8-5080-45AC-9368-4C40ED69A4D1';
const shedRef='8B7902D6-70E4-469B-AA40-5C9F1776A9B6';
const yard=[[-739.2627,1321.8723],[-734.0623,1319.0155],[-742.0699,1304.4039],
  [-746.6704,1306.9418],[-750.2564,1308.914],[-757.2056,1312.7441],
  [-754.0882,1318.4357],[-748.2212,1315.2057],[-744.1423,1312.9616]];
// In the local frame of the BU west end, registered vertical sections
// lie at U=16.81..16.98, V=15.74. The legal contour extends appreciably
// farther, through the edge of a tree. Keep the two outlines distinct.
const measuredEnd=[[-739.6898,1321.0967],[-734.7519,1318.3921],[-742.4815,1304.6338]];
const shed=[[-760.4387,1307.2805],yard[5],yard[4],[-753.04,1303.6026]];
const copy=p=>p.map(q=>q.slice());
const eave=2.23,high=3.22;
export function addYard895(models,raw,dem){
  if(raw.length<id || raw[id] && raw[id].zbgis!==ref ||
     models.some(b=>b.i===id || b.zbgis===ref))return;
  const b=models.find(q=>q.i===60);
  if(!b || b.c!=='house' || b.zbgis || b.p.length!==4 ||
     b.p[0][0]!==-761.2 || b.p[0][1]!==1306.9)return;
  const q=copy(shed),g=q.map(point=>dem.heightAt(...point));
  Object.assign(b,{p:q,buFootprint:b.p,zbgis:shedRef,c:'industrial',
    y0:Math.min(...g),yg:g.reduce((s,n)=>s+n,0)/4,f:[2,0,0,0],
    h:eave,rise:high-eave,surveyRidge:high,rf:{m:'shed'},r:'roofFlatWhite',
    w:'plasterClean',x:'#878b8f',estimate:{source:'scan',h:eave},yard895:true});
  raw[60]={...raw[60],p:q,buFootprint:raw[60].p,zbgis:shedRef,t:'industrial',h:2};
  const p=copy([...measuredEnd,...yard.slice(3)]),buFootprint=copy(yard);
  const y0=Math.min(...p.map(point=>dem.heightAt(...point)));
  // Inner eaves are ~2.96 m above the yard floor, adjusted to DEM.
  // Canopy heights in this engine are relative to the lowest sample.
  const h=dem.heightAt(...p[8])+.14-y0+2.96;
  raw[id]={p,buFootprint,t:'canopy',h:2,zbgis:ref,n:''};
  models.push({i:id,p,buFootprint,zbgis:ref,c:'canopy',y0,yg:y0,
    h,canopyDepth:.98,l:0,f:[0,0,0,0,0,2,0,0,0],rf:{m:'shed'},r:'roofStanding85',
    w:'plasterClean',x:'#878b8f',estimate:{source:'scan',h},yard895:true});
}

const color=s=>new Color(s).toArray();
const pale=color('#e4e6e5'),green=color('#526e70'),steel=color('#878b8f');
const inner=color('#646869'),rim=color('#575e64');
export function renderYard895(b,builder,grid){
  const open=b.i===id,p=b.p,base=open?b.y0:b.yg+.14;
  const highEdges=open?[0,6,7,8]:[0,3];
  const cap=base+b.h+(open?0:b.rise);
  const low=open?cap-.84:base+b.h;
  const top=p.map(([x,z],i)=>[x,highEdges.includes(i)?cap:low,z]);
  const bottom=top.map(([x,y,z])=>[x,y-.14,z]);
  // The courtyard has two single-pitch planes meeting at a diagonal
  // fold. Split that fold explicitly to keep the middle of the L open.
  const facets=open?[[0,1,8],[1,2,8],[2,3,8],[3,4,8],[4,5,7],[4,7,8],[5,6,7]]:[[0,1,2],[0,2,3]];
  const uv=([x,,z])=>[(x-p[0][0])/3,(z-p[0][1])/3];
  for(const [a,c,d]of facets){
    for(const [ring,j,k]of [[top,c,d],[bottom,d,c]]){
      const A=ring[a],B=ring[j],C=ring[k];
      const v=new Vector3(...A),r=new Vector3(...B).sub(v),s=new Vector3(...C).sub(v);
      const n=r.cross(s).normalize().toArray();
      builder.addTri('roofSoffit',A,B,C,uv(A),uv(B),uv(C),n,ring===top?(open?green:pale):inner);
    }
    if(open)grid.addCeiling?.([p[a],p[c],p[d]],Math.min(bottom[a][1],bottom[c][1],bottom[d][1]));
  }
  if(!open)grid.addPolygon(p);
  for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length,dx=p[j][0]-p[i][0],dz=p[j][1]-p[i][1],L=Math.hypot(dx,dz);
    const n=[-dz/L,0,dx/L],t=[dx/L,0,dz/L];
    const quad=(a,c,d,e,N,C)=>builder.addQuad('plasterClean',a,c,d,e,
      [0,0],[L/3,0],[L/3,1],[0,1],N,C);
    quad(bottom[i],bottom[j],top[j],top[i],n,rim);
    // Vertical SRF1 returns run along the outside only. No invented
    // doors or window rows, no solid collision across the inner court.
    if(open && (i===4 || i>=6))continue;
    const ground=([x,,z])=>[x,base-1,z];
    const A=bottom[i],B=bottom[j],a=ground(A),c=ground(B);
    quad(a,c,B,A,n,steel);
    if(!open)continue;
    const inside=([x,y,z])=>[x-n[0]*.13,y,z-n[2]*.13];
    const D=inside(B),E=inside(A),d=ground(D),e=ground(E);
    quad(d,e,E,D,n.map(v=>-v),inner);
    quad(e,a,A,E,t.map(v=>-v),rim);
    quad(c,d,D,B,t,rim);
    grid.addPolygon([a,c,d,e].map(([x,,z])=>[x,z]));
  }
}
