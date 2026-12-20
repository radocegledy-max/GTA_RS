import {Color} from 'three';
import {band} from './sobotkaUtilities.js';
import {drawSection} from './industrialRoofs.js';
import {narcisovaApron} from './narcisovaApron.js';

// C 3177/19, súp. č. 3730. ZBGIS Building.695405 covers the original
// long hall only. Both GKÚ/NLC ortho cycles show the additional red
// monopitch with a chamfered corner. SRF1 places its end at 26.9 m.
// Keep the original rectangle separately for land and height records.
const ref='83746704-0C3B-4B11-9CC1-E14FF1C443E0';
const old=[[495.9,-987.9],[545,-964.4],[548.4,-971.7],[499.4,-995.2]];
const plan=[...old.slice(0,3),[523.6926,-983.5495],[526.4259,-989.2542],
  [506.1935,-999.2149],[501.1803,-998.9092],old[3]];
const same=(p,q)=>p?.length===q.length&&p.every(([x,z],i)=>x===q[i][0]&&z===q[i][1]);
export function prepareTormas5273(models,raw){
  const b=models.find(q=>q.i===5273);
  if(!b||b.ho?.length||b.zbgis||b.west||!same(b.p,old)||
    !same(raw?.[5273]?.p,[old[0],old[3],old[2],old[1]]))return;
  const p=plan.map(q=>q.slice());
  const h=+(23.53-b.yg-.14).toFixed(2),peak=+(27.49-b.yg-.14).toFixed(2);
  Object.assign(b,{p,f:p.map((_,j)=>j===1?2:0),c:'industrial',w:'plasterClean',r:'plasterClean',
    h,rf:{m:'gable',e:p},rise:3.96,surveyRidge:peak,tormas5273:h,buFootprint:b.p,zbgis:ref,
    estimate:{source:'scan',h}});
  raw[b.i]={...raw[b.i],p,h:peak,t:'industrial',buFootprint:raw[b.i].p,zbgis:ref};
}

const key='plasterClean',tone=h=>new Color(h).toArray();
const l=Math.hypot(49.1,23.5),a=49.1/l,d=23.5/l;
const at=(u,v)=>[495.9+a*u+d*v,-987.9+d*u-a*v];
const xyz=([x,z],y)=>[x,y,z];
const uv=([x,,z])=>[x/3,z/3];
const up=[0,1,0],down=[0,-1,0];
const lining=tone(0xc8c7be);
const underside=([x,y,z])=>[x,y-.095,z];

function awnings(b,builder,grid){
  const face=(p,n,rgb)=>builder.addQuad(key,...p,...p.map(uv),n,rgb,true);
  const edge=(x,y,n)=>face([x,y,underside(y),underside(x)],n,lining);
  // Silver canopy, ca. 4.5 m deep. Upper SRF1 returns decrease
  // from Y 23.31 at the wall to 22.43 at its outer edge.
  const strip=[old[1],at(58.85,0),at(58.85,8.05),old[2]];
  const cap=strip.map((p,i)=>xyz(p,i===0||i===3?23.31:22.43));
  face(cap,up,tone(0xcbc8c0));
  face(cap.map(underside),down,lining);
  edge(cap[0],cap[1],[-d,0,a]);
  edge(cap[1],cap[2],[a,0,d]);
  edge(cap[2],cap[3],[d,0,-a]);
  grid.addCeiling?.(strip,22.335);

  // The yellow half-round cover appears only in the later mosaic.
  // Its rim and a narrow vertical return at the centre are visible
  // in SRF1. Thickness and post width are estimates.
  const pole=[[49.51,8.23],[49.79,8.23],[49.79,8.5],[49.51,8.5]].map(q=>at(...q));
  band(builder,pole,b.y0-.65,24.38,key,tone(0x935e4d));
  grid.addPolygon(pole);
  const peak=xyz(at(49.65,8.26),24.41),yellow=tone(0xf9ee7a);
  const arc=Array.from({length:13},(_,j)=>{
    const t=j*Math.PI/12;
    return at(49.65+6.03*Math.cos(t),8.09+5.96*Math.sin(t));
  });
  const tri=(p,n,rgb)=>builder.addTri(key,...p,...p.map(uv),n,rgb,true);
  for(let i=1;i<arc.length;i++){
    const x=xyz(arc[i-1],23.53),y=xyz(arc[i],23.53),t=(i-.5)*Math.PI/12;
    const points=[peak,x,y];
    tri(points,up,yellow);
    tri(points.map(underside),down,yellow);
    edge(x,y,[a*Math.cos(t)+d*Math.sin(t),0,d*Math.cos(t)-a*Math.sin(t)]);
    if(i===1)edge(peak,x,[-d,0,a]);
    if(i===arc.length-1)edge(y,peak,[-d,0,a]);
  }
  grid.addCeiling?.(arc,23.435);
}

export function renderTormas5273(b,builder,dem,grid){
  if(b.i!==5273||b.h!==b.tormas5273||!same(b.p,plan))return false;
  const angle=Math.atan2(-a,d)*180/Math.PI;
  band(builder,b.p,b.y0-.85,23.53,key,tone(0xac9f9e));
  // The scanned east gable climbs from Y 23.53 to 25.51. Behind
  // it the high north wall and descending red roof are distinct.
  drawSection({p:old},builder,23.53,key,tone(0xb36860),
    {angle,points:[[0,23.53],[4.15,25.51],[8.1,23.53]]});
  const wing=b.p.slice(3);
  band(builder,wing,23.53,26.17,key,tone(0xd0d8d8));
  drawSection({p:wing},builder,26.17,key,tone(0xa55c58),
    {angle,points:[[0,27.49],[6.56,26.17]]});
  awnings(b,builder,grid);
  if(dem?.narcisovaGround)for(const edge of [0,1,3]){
    const x=old[edge],y=old[(edge+1)%4],dx=y[0]-x[0],dz=y[1]-x[1],len=Math.hypot(dx,dz);
    narcisovaApron(builder,dem,5273,edge,'parkingLot',x,y,-dz/len,dx/len,len);
  }
  return true;
}
