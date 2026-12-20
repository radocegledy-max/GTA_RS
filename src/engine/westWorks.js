import {Color,ShapeUtils,Vector2} from 'three';
import grade from '../data/west-works-ground.json' with {type:'json'};
import {terrainInset} from './terrainInset.js';
import {band} from './sobotkaUtilities.js';
import {drawSection} from './industrialRoofs.js';

// Industrial yard west of L. Svobodu. At three gables and the stack
// SRF1 includes a second copy about 6.8 m along the long wall and
// 1.54 m higher. Only the first set of profiles agrees with the roof
// edges and the stack in all three GKÚ/NLC orthophoto cycles. Keep
// both traces in the source survey. Do not fit the two profiles twice.
const patch=terrainInset(grade);
const plans={
  3991:{h:5.05,peak:7.05,
    ring:[[-1685.2,-388.6],[-1681.1,-393.8],[-1718.9,-423.5],[-1734.6,-403.6],
          [-1725.2,-396],[-1713.4,-410.7]]},
  3958:{h:3.51,peak:4.39,
    ring:[[-1685.2,-388.6],[-1677.7,-382.6],[-1676.8,-383.9],[-1675.7,-383],
          [-1672.4,-387],[-1681.1,-393.8]]},
  3975:{h:3.51,peak:4.39,
    ring:[[-1670.8,-381.1],[-1668.5,-384],[-1672.4,-387],[-1674.7,-384.2]],
    // The full 5.2 m end wall is visible in SRF1 and follows the
    // clipped corner of Building.1744332. Join 3958 along the seam.
    p:[[-1671.7276,-379.9119],[-1668.5,-384],[-1672.4,-387],[-1675.7,-383]]},
  3940:{h:4.39,peak:5.27,ref:'CE946610-29AD-487A-9FA4-DE2CDD7AF136',
    ring:[[-1697.5,-420.6],[-1703,-425],[-1706.8,-420.3],[-1701.2,-415.9]],
    // BU Building.1939536 includes the open end. The measured wall
    // is at the two intermediate vertices. Keep the access below open.
    p:[[-1707.2408,-420.6076],[-1701.7019,-416.2034],[-1698.5573,-413.7644],
       [-1694.8696,-418.4222],[-1697.9382,-420.9262],[-1703.4698,-425.371]]},
};
const same=(p,ring)=>p?.length===ring.length&&p.every(([x,z],i)=>x===ring[i][0]&&z===ring[i][1]);
const copy=p=>p.map(q=>q.slice());
export function prepareWestWorks(models,raw,dem){
  if(dem.res!==grade.res||dem.span!==grade.span||dem.centerMeters!==grade.center_m)return;
  const site=models.filter(b=>grade.ids.includes(b.i));
  if(Object.keys(plans).some(i=>{
    const b=site.find(q=>q.i===+i);
    return !b||b.zbgis||b.west||b.ho?.length||!raw[i]||!same(b.p,plans[i].ring);
  }))return;
  dem.westWorksGround=patch;
  for(const b of site){
    const s=plans[b.i];
    if(s?.p){
      b.buFootprint=b.p;
      b.p=copy(s.p);
      if(s.ref)b.zbgis=s.ref;
      b.f=b.p.map((_,j)=>b.i===3975&&j===2?1:0);
      raw[b.i]={...raw[b.i],p:b.p,buFootprint:raw[b.i].p,t:'industrial',zbgis:b.zbgis};
    }
    const heights=b.p.map(q=>dem.heightAt(...q));
    b.y0=+Math.min(...heights).toFixed(2);
    b.yg=+(heights.reduce((n,h)=>n+h,0)/heights.length).toFixed(2);
    // Two open yards are on the blending margin. Only rebase their
    // surface heights. Preserve the open status and the source plans.
    if(!s)continue;
    const h=+(s.h-b.yg-.14).toFixed(2);
    Object.assign(b,{c:'industrial',h,r:'plasterClean',w:'plasterClean',rf:{m:'gable',e:b.p},
      rise:+(s.peak-s.h).toFixed(2),surveyRidge:+(s.peak-b.yg-.14).toFixed(2),westWorks:h,
      calibrated:false,estimate:{source:'scan',h}});
  }
}

const len=Math.hypot(-37.8,-29.7),dx=-37.8/len,dz=-29.7/len;
const along=([x,z])=>(x+1681.1)*dz-(z+393.8)*dx;
const at=(u,v)=>[-1681.1+dx*u+dz*v,-393.8+dz*u-dx*v];
const xyz=([x,z],y)=>[x,y,z];
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const uv=([x,,z])=>[x/4,z/4];
const key='plasterClean',tone=q=>new Color(q).toArray();
const wall=tone(0xd0cdcc),up=[0,1,0];
const tri=(builder,p,n,rgb)=>builder.addTri(key,...p,...p.map(uv),n,rgb,true);

function face(builder,p,color,normal=up){
  for(const t of ShapeUtils.triangulateShape(p.map(([x,,z])=>new Vector2(x,z)),[])){
    tri(builder,t.map(i=>p[i]),normal,tone(color));
  }
}
function gable(builder,a,b,ridge){
  tri(builder,[a,b,ridge],[a[2]-b[2],0,b[0]-a[0]],wall);
}

// The blue roof turns into a wider gable. The end over the low hall
// reaches Y 6.15. The opposite ridge is not scanned: estimate it from
// the measured pitch and the half-span of the perpendicular wing.
function mainRoof(builder,b){
  const [a,c,d,e,f,g]=b.p.map(p=>xyz(p,5.05));
  const m=xyz(mid(b.p[0],b.p[1]),6.15),n=xyz(at(39.35,3.32),6.15);
  const k=xyz(at(42.12,6.03),7.05),l=xyz(mid(b.p[3],b.p[4]),7.05);
  face(builder,[c,d,k,n,m],0x508acc);
  face(builder,[a,m,n,g],0x689fdf);
  face(builder,[d,e,l,k],0x4c86c9);
  face(builder,[g,n,k,l,f],0x6a9fda);
  gable(builder,a,c,m);
  gable(builder,e,f,l);
  const box=[[10.98,1.31],[12.25,1.31],[12.25,2.52],[10.98,2.52]].map(q=>at(...q));
  band(builder,box,5.15,7.25,key,tone(0xc3b9ae));
  face(builder,box.map(q=>xyz(q,7.25)),0x4a4b4d);
}

// One light blue roof crosses two registry objects. Compute elevations
// in the common frame, not relative to the width of each object.
function lowRoof(builder,b){
  const v=b.p.map(along),a=Math.min(...v),c=Math.max(...v);
  const y=q=>4.39-.246*Math.abs(q-3.13);
  band(builder,b.p,b.y0-.65,Math.min(y(a),y(c)),key,wall);
  drawSection(b,builder,Math.min(y(a),y(c)),key,tone(0x88afcf),
    {angle:Math.atan2(-dx,dz)*180/Math.PI,points:[[0,y(a)],[3.13-a,4.39],[c-a,y(c)]]});
}

function detached(builder,b,grid){
  const [a,c,d,e,f,g]=b.p;
  const body=[a,c,f,g],canopy=[c,d,e,f];
  grid.addPolygon(body);
  grid.addCeiling?.(canopy,4.3);
  band(builder,body,b.y0-.65,4.39,key,tone(0x868685));
  const m=xyz(mid(a,g),5.27),n=xyz(mid(c,f),5.27),k=xyz(mid(d,e),5.27);
  const roof=p=>xyz(p,4.39);
  for(const [x,y,z,w]of [[a,c,m,n],[c,d,n,k],[g,f,m,n],[f,e,n,k]]){
    const panel=[roof(x),roof(y),w,z];
    face(builder,panel,0x88b0ca);
    if(w===k)face(builder,panel.map(([x,y,z])=>[x,y-.09,z]),0xb3bac0,[0,-1,0]);
  }
  // Close the visible 9 cm edge of the projecting roof on all sides.
  const drop=([x,y,z])=>[x,y-.09,z];
  const rim=[roof(c),roof(d),k,roof(e),roof(f)];
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],b=rim[i],panel=[a,b,drop(b),drop(a)];
    builder.addQuad(key,...panel,...panel.map(uv),[a[2]-b[2],0,b[0]-a[0]],wall,true);
  }
  gable(builder,roof(c),roof(f),n);
  gable(builder,roof(g),roof(a),m);
}

export function renderWestWorks(b,builder,grid){
  const s=plans[b.i];
  if(!s||b.westWorks!==b.h||!same(b.p,s.p??s.ring))return false;
  if(b.i===3940)detached(builder,b,grid);
  else{
    grid.addPolygon(b.p);
    if(b.i===3991){
      band(builder,b.p,b.y0-.65,5.05,key,wall);
      mainRoof(builder,b);
    }else lowRoof(builder,b);
  }
  return true;
}
