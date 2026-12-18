import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {drawSection} from './industrialRoofs.js';
import {perforatedWall} from './facadePlan.js';

// SRF1 sections in metres, relative to the building's street datum.
// GKÚ/NLC orthophoto used to distinguish neighbouring roof planes from
// overhanging trees and to check ridge orientation and sheet finish.
const profiles={
  1872:{angle:-136.528,points:[[0,3.54],[5.34,4.87],[10.78,3.28]],key:'roofFlatWhite'},
  // The wall pass at the vault has a vertical offset. Apply the section's
  // measured rise (not the raw altitude) to the existing wall height.
  2565:{angle:-170.743,points:[[0,5.6],[.6,6.96],[1.4,7.76],[2.5,8.31],[3.75,8.69],
    [5.21,8.92],[6.47,8.99],[7.83,8.91],[9.29,8.68],[10.57,8.29],[11.68,7.72],[12.52,6.92],[13.17,5.6]],key:'roofBitumen'},
  3832:{angle:135.521,points:[[0,7.15],[7.91,8.18],[15.67,7.15]],key:'roofFlatWhite'},
  4355:{angle:-141.454,points:[[0,7.72],[6.63,8.81],[13.32,7.72],[13.32,6.36],[19,5.15]],
    boxes:[[11.44,15.95,24.34,27.56,5.15,13.13]],key:'roofTerra'}
};
export function prepareYards50(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s||b.c!=='industrial'||b.zbgis||b.ho?.length||b.square)continue;
    b.h=Math.min(...s.points.map(q=>q[1]));
    b.surveyRidge=Math.max(...s.points.map(q=>q[1]),...(s.boxes??[]).map(q=>q[5]));
    b.rise=+(b.surveyRidge-b.h).toFixed(2);
    b.yards50=true;b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.r=s.key;b.rf={m:'flat'};
  }
}

export function renderYardRoof50(b,builder,top,key,rgb){
  if(!b.yards50)return false;
  const s=profiles[b.i];
  if(b.i!==4355)return drawSection(b,builder,top,key,rgb,s);
  // Edge 7: an independent six metre lean-to. The upper block behind
  // it appears from 24.3 to 27.6 m in the transverse laser section.
  const p=b.p;
  const q=p[8].map((x,i)=>x+(p[0][i]-x)*.294);
  const a=[...p.slice(0,7),q],wing=[p[6],p[7],p[8],q];
  drawSection({p:a},builder,top,key,rgb,s);
  // On the last bay the lean-to overtops the descending side roof.
  // Close the resulting triangle without duplicating a coincident wall.
  const theta=s.angle*Math.PI/180,dx=Math.cos(theta),dz=Math.sin(theta);
  const u=([x,z])=>x*dx+z*dz,v=([x,z])=>z*dx-x*dz;
  const start=Math.min(...a.map(u))+13.32,end=Math.max(...a.map(u));
  const lower=Math.min(...wing.map(v)),upper=Math.max(...wing.map(v));
  const roof=t=>top+1.21*(end-u(t))/(end-start);
  const shed=t=>top+1.19*(upper-v(t))/(upper-lower);
  const gap=t=>shed(t)-roof(t);
  const f=gap(q)/(gap(q)-gap(p[6]));
  const corner=q.map((x,i)=>x+f*(p[6][i]-x));
  builder.addTri('plasterClean',[q[0],roof(q),q[1]],[q[0],shed(q),q[1]],
    [corner[0],shed(corner),corner[1]],[0,0],[0,.3],[1.3,.3],[dz,0,-dx]);
  const skip={addTri(k,x,y,z,...args){
    // The main section supplies the return wall at this join.
    if(k==='plasterClean'&&[x,y,z].every(([X,,Z])=>Math.abs((X-q[0])*(p[6][1]-q[1])-(Z-q[1])*(p[6][0]-q[0]))<1e-5))return;
    builder.addTri(k,x,y,z,...args);
  }};
  return drawSection({p:wing},skip,top,key,rgb,{angle:-51.454,points:[[0,6.34],[6.02,5.15]]});
}

const tint=h=>new Color('#'+h).toArray();
const run=(xs,w,b,t)=>xs.map(x=>[x-w*.5,x+w*.5,b,t]);
const plans={
  // The narrow links on Kirejevská have short pairs and short rows.
  '942_4':['c8aa82',run([2.57,4.51,8.55,10.48,14.31],1.13,2.53,3.84)],
  '942_7':['c8aa82',run([2.97,4.91,6.91,8.59,10.99,12.58,14.56],1.18,2.53,3.84)],
  // 1401_0 and _2: the recessed lower lights are visible in both photos.
  '1401_0':['d0beb0',[[.64,1.56,1.49,2.75]]],
  '1401_2':['c9b9ac',[[.67,1.4,1.45,2.78]]],
  // Photo 2803_12 shows five grilles, the middle one extending down.
  '2803_12':['efd3a1',[...run([6.55,13.62,27.82,34.83],1.75,2.2,3.45),[20.13,21.58,1.14,3.46]]],
  '2803_11':['c9b08a',run([1.66,5.26,8.18],2.08,1.74,2.89)],
  // The long hall has a high continuous light strip over the gates.
  '3832_3':['b7b9b8',[
    ...[2.26,12.98,20.78,25.05,30.88].map(l=>[l,l+3.52,null,4.43,'gate','65828a']),
    ...run(Array.from({length:17},(_,j)=>2.94+1.88*j),1.69,5.09,6.21)]],
  // Opposite faces of the twin span. Colour and position are distinct.
  '3872_1':['b5b5af',[[5.38,9.26,null,3.96,'gate','347172']]],
  '3872_3':['bfc4c1',[[4.94,9.36,null,4.09,'gate','c3b472'],[15.51,19.37,3.32,4.4],[19.76,22.58,3.32,4.4]]]
};
export function renderYard50(b,i,builder,base,dem){
  if(b.c!=='industrial'||b.f?.[i]&1)return false;
  const plan=plans[b.i+'_'+i];
  if(!plan)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=plan[1].map(([l,r,bottom,t,kind,col])=>({l,r,b:bottom??dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04,t,kind,col}));
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,tint(plan[0]));
  for(const s of cells){
    inset(f,s,b.i);
    if(s.col){
      f.face(s.l,s.r,s.b,s.t,-.107,tint(s.col));
      const m=(s.r+s.l)*.5;
      f.face(m-.026,m+.026,s.b,s.t,-.085,tint('404546'));
    }
    if(b.i===2803){
      const iron=tint('49423d');
      for(let j=1;j<6;j++){
        const u=s.l+(s.r-s.l)*j/6;
        f.face(u-.016,u+.016,s.b,s.t,-.061,iron);
      }
      for(let j=1;j<4;j++){
        const y=s.b+(s.t-s.b)*j/4;
        f.face(s.l,s.r,y-.014,y+.014,-.059,iron);
      }
    }
  }
  return true;
}
