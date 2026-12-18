import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {industrialRoof} from './industrialRoofs.js';

const color=h=>new Color('#'+h).toArray();
const steel=color('bfc4ca'),iron=color('737784'),shadow=color('343238'),cream=color('e9c497');
const slate=color('877670'),umber=color('754938'),dark=color('422d29'),grey=color('d2d5da');
const match=b=>!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&b.p?.length===19&&(
  b.i===2874&&b.c==='commercial'&&b.p[0][0]===216.6&&b.p[0][1]===802||
  b.i===2078&&b.c==='retail'&&b.industrialRoof&&b.p[0][0]===86.5&&b.p[0][1]===295.1);
export function preparePlant62b(models){
  for(const b of models)if(b.i===2874&&match(b)){
    b.h=4.23;b.surveyRidge=7.1;b.rise=2.87;
    b.estimate={source:'scan',h:b.h};b.calibrated=false;
    b.r='roofBrownTile';b.rf={m:'flat'};b.hips62=true;
  }
}
function wall(f,base,h,cells,paint,id){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,h,cells,paint);
  for(const cell of cells)inset(f,cell,id);
}
function garageWall(b,i,f,base,ground){
  const cells=[];
  const h=i===11||i===12||i===13?3.02:i===14?3.86:b.h;
  if(i===12)cells.push({l:.78,r:6.25,b:ground(3.55),t:2.43,kind:'gate'});
  if(i===11)cells.push({l:1.04,r:2.56,b:ground(1.8),t:2.49,kind:'door'});
  if(i===14)cells.push({l:.91,r:2.78,b:2.22,t:3.37});
  if(i===9)cells.push({l:.62,r:2.32,b:ground(1.45),t:3.1,kind:'door'},
    {l:5.09,r:6.47,b:2.54,t:3.77});
  if(i===15){
    // Step from the narrow side hip onto the full-depth wing.
    const u=6.2-.787;
    f.face(0,u,-3,3.86,0,cream);f.face(u,f.L,-3,h,0,cream);
    f.box(0,u,3.78,3.86,-.012,.29,dark);
    f.box(u,f.L,h-.08,h,-.012,.29,dark);
    return;
  }
  wall(f,base,h,cells,cream,2874);
  f.box(0,f.L,h-.1,h,-.015,.29,dark);
  if(i===14)f.face(0,f.L,-.28,1.35,.007,slate);
  for(const {l,r,b:s,t,kind}of cells){
    if(kind){
      f.face(l+.01,r-.01,s+.02,t-.01,-.095,umber);
      if(kind==='gate')for(let k=1;k<6;k++){
        const y=s+k*(t-s)/6;
        f.face(l+.01,r-.01,y,y+.017,-.089,dark);
      }
      if(kind==='door')f.box(r-.27,r-.07,s+1,s+1.055,-.095,-.021,iron);
    }else{
      f.face((l+r)*.5-.038,(l+r)*.5+.038,s,t,-.081,dark);
      f.box(l-.03,r+.03,s-.05,s,-.12,.1,slate);
    }
  }
}
// 2874_11 and _12 show a double gate, two low hips and the transverse
// ridge. Separate eave levels follow the street scan. The ridge over the
// unscanned rear wing is interpolated from the two hips in the ortho.
function hips(b,builder,base,pitch){
  const f=localFacade47(b,15,builder,base),pt=(u,v)=>f.at(u-.787,v-12.1115);
  const mid=pt(6.2,8.36),far=pt(6.2,12.1115),P=b.p;
  function lift([x,z],h){return [x,base+h,z];}
  function plane(h,d,ridges){
    for(let i=0;i<d.length;i++){
      const j=(i+1)%d.length,a=lift(d[i],h),b=lift(d[j],h);
      pitch(a,b,ridges[i]);
      if(ridges[i]!==ridges[j])pitch(b,ridges[j],ridges[i]);
    }
  }
  const ridge=(u,v,y)=>lift(pt(u,v),y);
  const a=ridge(3.18,4.78,4.71),d=ridge(5.3,4.78,4.71);
  plane(3.02,[P[11],P[12],P[13],P[14],mid],[d,a,a,a,d]);
  const c=ridge(2.84,10.03,5.29),e=ridge(5.38,10.03,5.29);
  plane(3.86,[P[14],P[15],far,mid],[c,c,e,e]);
  const m=ridge(9.61,3.48,7.1),n=ridge(9.61,8.82,7.1);
  const o=ridge(19.2,8.1,6.98),r=ridge(30.42,9.33,6.39);
  plane(4.23,[P[8],P[9],P[10],P[11],mid,far,P[16],P[17],P[18],...P.slice(0,8)],
    [m,m,m,m,n,n,r,r,r,r,o,o,o,o,n,n,n]);
  pitch(n,r,o);
  for(const [a,d,y,t]of [[P[11],mid,3.02,4.23],[mid,far,3.86,4.23],[mid,P[14],3.02,3.86]]){
    const g=localFacade47({p:[a,d]},0,builder,base);
    g.face(0,g.L,y,t,0,cream);
  }
  // 96 returns above 9 m are on the narrow TV aerial, not the roof.
  builder.antennaPass?.(true);
  const u=9.79-.787,v=9.32-12.1115;
  f.box(u-.036,u+.036,6.38,9.62,v-.036,v+.036,iron);
  for(const y of [8.82,9.23,9.56]){
    f.box(u-.02,u+.02,y,y+.034,v-1.22,v+1.27,iron);
    for(let k=-2;k<=2;k++)f.box(u-.3,u+.3,y,y+.034,v+.54*k,v+.54*k+.025,iron);
  }
  builder.antennaPass?.(false);
}
// Billa delivery elevation. The p3–10 and p11–13 extensions are the
// canopies on the plan. SRF1 places the upper facade 6.2 m behind p5.
// Keep the original colliders: the apron is raised across both bays.
function dock(b,i,builder,base,grid){
  const p=b.p,f=localFacade47(b,i,builder,base);
  if(i===3||i===11){
    const end=i===3?10:13;
    const g=localFacade47({p:[p[i],p[end]]},0,builder,base);
    const cells=i===3?[
      {l:3.47,r:4.54,b:1.04,t:3.24,kind:'door'},
      {l:4.22,r:5.88,b:5.88,t:6.74},
      {l:9.58,r:11.22,b:5.88,t:6.74},
      {l:14.94,r:16.58,b:5.88,t:6.74}
    ]:[{l:1.59,r:3.25,b:5.88,t:6.74}];
    wall(g,base,b.h,cells,grey,2078);
    if(i===3){
      // 2078_5. Five treads beneath the right-hand rail. The truck
      // conceals part of the central bay, not modelled as masonry.
      for(let j=0;j<5;j++){
        const d=6.235+.274*j,t=1.04-.162*(j+1);
        g.box(5.83,6.99,-1,t,d,d+.274,steel);
        for(const x of [5.82,6.99]){
          if(j%2===0)g.box(x,x+.037,t,t+.94,d+.02,d+.06,steel);
          g.box(x,x+.037,t+.9,t+.95,d,d+.28,steel);
          if(j>0)g.box(x,x+.037,t+.94,t+1.112,d,d+.037,steel);
        }
      }
      grid.addPolygon([g.at(5.81,6.23),g.at(5.81,7.605),g.at(7.03,7.605),g.at(7.03,6.23)]);
      g.box(5.81,5.86,1.04,2.035,5.23,5.27,steel);
      g.box(5.81,5.86,1.74,2.035,6.235,6.277,steel);
      g.box(5.81,5.86,1.98,2.035,5.23,6.29,steel);
      g.box(7.49,7.66,1.03,4.1,.01,6.18,iron);
    }
    const poly=p.slice(i,end+1),idx=earcut(poly.flat());
    for(const [h,key,n,col]of [[4.06,'roofSoffit',-1,null],[5.16,'roofFlatWhite',1,null],[1.04,'plasterClean',1,slate]]){
      for(let k=0;k<idx.length;k+=3){
        const t=idx.slice(k,k+3).map(j=>poly[j]);
        builder.addTri(key,...t.map(([x,z])=>[x,base+h,z]),...t.map(([x,z])=>[x/3,z/3]),[0,n,0],col??undefined);
      }
    }
  }
  f.face(0,f.L,-3,1.04,0,slate);
  f.face(0,f.L,4.06,5.16,0,shadow);
  f.face(0,f.L,4.06,4.17,.012,steel);
  for(let j=0;j<f.L-.05;j+=.25)f.face(j,j+.035,4.17,5.15,.011,iron);
  if(i===5)f.face(4.53,f.L,1.04,4.06,0,iron);
  if(i===6||i===7||i===8||i===9||i===12)f.face(0,f.L,1.04,4.06,0,iron);
  if(i===11){
    const cells=[{l:.46,r:3.24,b:1.04,t:3.71,kind:'gate'}];
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,1.04,4.06,cells,iron);
    inset(f,cells[0],2078);
    f.face(.49,3.21,1.06,3.69,-.098,shadow);
  }
  if(i===5||i===4)f.box(.08,.19,1.04,4.06,-.15,-.02,steel);
}
export function renderPlantFace62b(b,i,builder,base,dem,grid){
  if((b.i!==2874&&b.i!==2078)||!match(b))return false;
  if(b.i===2078){
    if(i<3||i===10||i>=13)return false;
    dock(b,i,builder,base,grid);
  }else{
    if(!b.hips62)return false;
    const f=localFacade47(b,i,builder,base);
    garageWall(b,i,f,base,u=>dem.surfaceAt(...f.at(u,0))-base-.035);
  }
  return true;
}
export function renderPlantRoof62b(b,builder,top,pitch,key,rgb){
  if((b.i!==2874&&b.i!==2078)||!match(b))return false;
  if(b.i===2078){
    const p=b.p;
    return industrialRoof({...b,p:[...p.slice(0,4),p[10],p[11],...p.slice(13)]},builder,top,key,rgb);
  }
  if(!b.hips62)return false;
  hips(b,builder,top-b.h,pitch);
  return true;
}
