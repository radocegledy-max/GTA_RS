import {Color} from 'three';
import {band} from './sobotkaUtilities.js';
import {drawSection} from './industrialRoofs.js';
import {narcisovaApron} from './narcisovaApron.js';

// ZBGIS Building.2623216, C 3177/33, /44, /42. The first two corners
// use the matching wall of 5267. Keeping the original BU seam would
// duplicate 21.67 m² of the adjoining shed. BU gives no height here.
export const solarAnnexId=6578;
const reference='9F843D73-8E14-4DEA-A5F9-3EE79B1D2651';
const annex=[[495.3,-895.3],[482.5,-873.7],[505.6708,-860.4762],[508.8032,-858.6972],
  [509.8091,-858.1286],[510.5451,-858.837],[516.9721,-864.9899],[527.7818,-883.7475],
  [511.2811,-893.4122],[507.6316,-887.3139],[496.4053,-894.0606]];
const west=[[458.2,-917.3],[452.4,-907.6],[451.7,-908],[450.5,-906.1],[451.2,-905.6],
  [448.6,-901],[448.3,-901.3],[438.6,-884.6],[466.6,-868.2],[466.8,-868.6],
  [465.8,-869.2],[472,-880],[482.5,-873.7],[495.3,-895.3]];
const same=(b,p)=>!b.ho?.length&&p.length===b.p.length&&
  p.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);

function heights(b,low,peak){
  b.w=b.r='plasterClean';
  b.rf={m:'gable',e:b.p};
  b.h=+(low-b.yg-.14).toFixed(2);
  b.rise=+(peak-low).toFixed(2);
  b.surveyRidge=+(peak-b.yg-.14).toFixed(2);
  b.estimate={source:'scan',h:b.h};
  b.narcisovaSolar=b.h;
}

export function prepareNarcisovaSolar(b){
  if(b.i!==5267||b.west||b.zbgis||!same(b,west))return;
  heights(b,21.55,28.37);
  b.calibrated=false;
}

export function addNarcisovaSolar(models,raw,dem){
  const i=solarAnnexId;
  if(raw.length!==i||raw[i]||models.some(b=>b.i===i||b.zbgis===reference)||
    !models.some(b=>b.i===5267&&same(b,west)))return;
  const p=annex.map(v=>v.slice()),g=p.map(v=>dem.heightAt(...v));
  const b={i,p,yg:+(g.reduce((a,v)=>a+v,0)/p.length).toFixed(2),y0:+Math.min(...g).toFixed(2),
    c:'industrial',f:p.map(()=>0),l:0,zbgis:reference,x:'#d0cec6'};
  b.buFootprint=[...p.slice(2).reverse(),[481.6689,-874.1126],[492.3623,-892.0103],[494.3367,-895.3046]];
  heights(b,21.77,23.97);
  models.push(b);
  raw.push({p,t:b.c,n:'',h:b.surveyRidge,zbgis:reference});
}

// A single local frame keeps the two photovoltaic fields parallel
// across the BU joint. Distances are in the horizontal plane.
const L=Math.hypot(-5.8,9.7),dx=-5.8/L,dz=9.7/L;
const [x0,z0]=west[0];
const at=(u,v)=>[x0+u*dx+v*dz,z0+u*dz-v*dx];
const along=([x,z])=>(x-x0)*dx+(z-z0)*dz;
const across=([x,z])=>(x-x0)*dz-(z-z0)*dx;
function cut(a,b,coord,v){
  const t=(v-coord(a))/(coord(b)-coord(a));
  return a.map((q,i)=>q+(b[i]-q)*t);
}
const key='plasterClean',tint=h=>new Color(h).toArray();
const wall=tint(0xd0cec6),up=[0,1,0];
const photovoltaic=tint(0x465b63),strip=tint(0x44585a);
function shed(builder,p,axis,left,centre,peak,right,color){
  const d=p.map(axis),lo=Math.min(...d),hi=Math.max(...d),base=Math.min(left,right);
  const theta=axis===along?Math.atan2(dz,dx):Math.atan2(-dx,dz);
  // Only extend the exterior walls to the datum once. The stepped
  // returns rise from that datum inside the outline.
  if(base>21.55)band(builder,p,21.55,base,key,wall);
  drawSection({p},builder,base,key,tint(color),{angle:theta*180/Math.PI,
    points:[[0,left],[centre-lo,peak],[hi-lo,right]]});
  const height=d=>d<=centre?peak+(left-peak)*(centre-d)/(centre-lo):
    peak+(right-peak)*(d-centre)/(hi-centre);
  return (u,v)=>height(axis===along?u:v);
}

// GKÚ Bratislava and NLC, Ortofoto_hres. Module spacing is visible
// at about 1.05 by 2.17 m. Preserve the shortened last bank where
// the south-east corner is clipped. Mounting depth is an estimate.
function array(builder,y,u,v,nu,nv,du=1.03,dv=2.16,rgb=photovoltaic){
  const pt=(s,t)=>{
    const [x,z]=at(s,t);
    return [x,y(s,t)+.045,z];
  };
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const a=u+i*du,b=v+j*dv,c=a+du-.055,d=b+dv-.06;
    builder.addQuad(key,pt(a,b),pt(c,b),pt(c,d),pt(a,d),[0,0],[1,0],[1,1],[0,1],up,rgb,true);
  }
}

function blueHall(builder,p){
  // The main gable is seen at both ends in SRF1. At the back of
  // the building the crest of the lower roof is only partly visible.
  const a=cut(p[6],p[7],along,19.2),b=cut(p[7],p[8],across,27.4);
  const c=cut(p[13],p[0],across,27.4);
  const d=at(19.2,19.6),e=at(24.93,19.6),f=at(24.93,27.4);
  const main=[...p.slice(0,7),a,d,e,f,c];
  const high=shed(builder,main,across,24.41,13.8,28.37,24.63,0x4984c1);
  const g=at(24.93,12.15),h=at(19.2,12.15);
  const rear=[a,p[7],b,f,g,h];
  const low=shed(builder,rear,across,21.55,13.8,22.43,21.55,0xecfcfd);
  const recess=shed(builder,[h,g,e,d],across,22.06,15.9,22.43,22.06,0x497ba9);
  const link=[b,...p.slice(8,12),f];
  shed(builder,link,across,21.55,29.4,21.99,21.55,0xb7c9d1);
  const east=[c,f,p[11],p[12],p[13]];
  const y=shed(builder,east,along,22.21,11.8,23.97,22.21,0xe8f5f8);
  // Short rows of dark roof features on either side of the ridge.
  for(const u of [1.48,3.84,6.9,8.39,9.83])array(builder,high,u-.31,.7,1,1,.68,.95,strip);
  for(const u of [1.34,3.65,6.74,8.18,10.44,15.11,19.41]){
    array(builder,high,u-.31,23.24,1,1,.68,1.05,strip);
  }
  for(const u of [19.66,21.12,22.82])array(builder,recess,u-.22,12.19,1,1,.5,.5,strip);
  array(builder,low,29.7,18.75,6,3,1.04,2.25);
  array(builder,y,11.95,29.27,1,6,.83);
  for(const u of [14.37,17.67])array(builder,y,u,29.9,1,1,1.96,10.05,strip);
  array(builder,y,20.18,29.37,3,6,1.04);
}

export function renderNarcisovaSolar(b,builder,dem){
  if(b.h!==b.narcisovaSolar||!same(b,b.i===5267?west:annex))return false;
  const p=b.p;
  band(builder,p,b.y0-.85,21.55,key,wall);
  if(b.i===5267){
    blueHall(builder,p);
    if(dem?.narcisovaGround)for(const edge of [0,2,4,6,13]){
      const a=p[edge],c=p[(edge+1)%p.length],x=c[0]-a[0],z=c[1]-a[1],len=Math.hypot(x,z);
      narcisovaApron(builder,dem,5267,edge,'sidewalk',a,c,-z/len,x/len,len);
    }
  }else{
    const y=shed(builder,p,along,21.77,11.8,23.97,22.21,0xe6f4f4);
    array(builder,y,11.88,43.42,12,5);
    array(builder,y,11.88,55.06,12,9);
    array(builder,y,11.88,74.53,5,1);
  }
  return true;
}
