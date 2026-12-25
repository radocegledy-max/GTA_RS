import {Color} from 'three';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const navy=paint('485d7d'),lead=paint('505964'),silver=paint('acafb4'),white=paint('e1e2e0');
const zinc=paint('868f98'),offwhite=paint('e5e0d9'),cap=paint('69717a'),slate=paint('60646b');

// Original RS rings, first point and eave at the time of measurement.
// A local override is valid for this exact footprint and datum only.
const sites={
  3114:['canopy',4,486,-138,4.3,5.46],
  3115:['canopy',5,460.9,-120.8,4.3,5.57],
  4322:['commercial',9,-324.1,-464.7,4.99,10.05],
  3857:['commercial',10,549.3,996.6,6.2,11.39],
  2803:['industrial',16,49.1,469.7,3.72],
  3051:['commercial',17,-123.9,890.9,6.73],
  2075:['commercial',15,-47.5,819.5,8.19]
};
export function prepareIndustrial58(models){
  for(const b of models){
    const row=sites[b.i];
    if(!row||b.industrial58||b.west||b.ho?.length||b.zbgis||b.airborneRoof)continue;
    const [c,n,x,z,h,peak]=row;
    if(b.c!==c||b.p.length!==n||b.p[0][0]!==x||b.p[0][1]!==z||Math.abs(b.h-h)>.011)continue;
    b.industrial58=true;
    if(c==='canopy'){
      // Deck is measured from y0. The duplicate +2.4 m sweep also
      // duplicates the ground, so the low return is the true soffit.
      b.h=peak;b.estimate={source:'scan',h:peak};
    }
    if(peak){
      b.surveyRidge=peak;
      b.rise=+(peak-b.h).toFixed(2);
    }
    if(b.i===4322)b.x='#e5e0d9';
  }
}

// U follows edge 0. Depth d is measured inwards, opposite to the
// outward normal used by localFacade47.
export function renderPlatforms58(b,builder,dem,grid){
  if(!b.industrial58||b.c!=='canopy')return false;
  const wide=b.i===3115;
  if(!wide&&b.i!==3114)return false;
  const floor=b.y0,soffit=b.h-1.17;
  const f=localFacade47(b,0,builder,floor),ring=b.p;
  for(let i=0;i<ring.length;i++){
    const wall=localFacade47(b,i,builder,floor);
    wall.face(0,wall.L,soffit,b.h-.09,0,navy);
    wall.face(0,wall.L,b.h-.09,b.h,0,silver);
  }
  // Both outlines are convex, including the small fifth corner at 3115.
  for(let j=1;j+1<ring.length;j++){
    const p=[ring[0],ring[j],ring[j+1]];
    for(const [h,key,ny]of [[b.h,'roofFlatWhite',1],[soffit,'roofSoffit',-1]]){
      builder.addTri(key,...p.map(([x,z])=>[x,floor+h,z]),...p.map(([x,z])=>[x/5,z/5]),[0,ny,0]);
    }
  }
  grid.addCeiling?.(ring,floor+soffit);
  // 10 m bays in the low trace. The two rows under the wide island
  // are offset from the geometric centre of the plan.
  for(let k=0;k<(wide?8:7);k++){
    const u=(wide?1.17:.61)+k*10;
    for(const d of wide?[8.5+.039*k,2.9+.034*k]:[2.34-.022*k]){
      const v=-d,r=.185;
      const bottom=dem.heightAt(...f.at(u,v))-floor-.25;
      f.box(u-r,u+r,bottom,soffit-.21,v-r,v+r,silver);
      f.box(u-.29,u+.29,soffit-.21,soffit,v-.29,v+.29,lead);
      grid.addPolygon([f.at(u-r,v-r),f.at(u-r,v+r),f.at(u+r,v+r),f.at(u+r,v-r)]);
    }
  }
  return true;
}

export function renderIndustrialFace58(b,i,builder,base){
  // Plain returns around the bay. Keep the existing street frontage.
  if(!b.industrial58||b.i!==4322||![0,7,8].includes(i)||b.f[i]&1)return false;
  const f=localFacade47(b,i,builder,base);
  f.face(0,f.L,-2,.52,0,slate);
  f.face(0,f.L,.52,b.h,0,offwhite);
  if(i===7){
    const dark=paint('998e92');
    f.face(.16,f.L-.16,1.19,3.98,.012,dark);
    f.face(.23,f.L-.23,1.29,3.88,.022,paint('b9b1b2'));
    f.face(.09,f.L-.09,4.27,4.36,.018,silver);
  }
  return true;
}

function mikszatha(b,builder,base,pitch){
  const f=localFacade47(b,5,builder,base),pt=(u,v,h)=>f.p(u-1,h,v-10.713);
  const corners=b.p.map(([x,z])=>[x,base+b.h,z]);
  const [a,c,d,e,g,k,l,m,n]=corners;
  const lerp=(p,q,t)=>p.map((x,j)=>x+(q[j]-x)*t);
  const p=lerp(l,m,.748),q=pt(9.38,3.41,b.h),w=pt(10.47,3.98,b.h);
  const peak=pt(5.25,3.66,7.23),ridge=pt(5.14,10.713,7.76);
  // Hip at the back, rising toward the adjoining roof at the party wall.
  for(const [x,y]of [[c,d],[d,e],[e,g],[g,k],[w,q],[q,c]])pitch(x,y,peak);
  pitch(k,ridge,peak);pitch(ridge,l,p);pitch(ridge,p,w);pitch(ridge,w,peak);
  const wall=localFacade47(b,5,builder,base);
  builder.addTri('plasterClean',k,l,ridge,[0,0],[2,0],[.8,1],wall.n,offwhite);

  // The five cadastral corners at the junction belong to a taller
  // polygonal bay. Close it against the hip with three return faces.
  const tur=[c,q,w,p,m,n,a],tip=pt(11.13,1.76,10.05);
  const shell=[[7.57,1],[7.94,.945],[8.31,.938],[8.59,.88],[8.87,.77],
    [9.18,.54],[9.44,.32],[9.73,.14]];
  const ring=(p,[h,r])=>[tip[0]+(p[0]-tip[0])*r,base+h,tip[2]+(p[2]-tip[2])*r];
  for(let j=0;j<tur.length;j++){
    const s=tur[j],t=tur[(j+1)%tur.length];
    const front=localFacade47({p:[s,t].map(([x,,z])=>[x,z])},0,builder,base);
    front.face(0,front.L,b.h,7.23,0,offwhite);
    front.face(0,front.L,7.23,7.46,0,silver);
    front.face(0,front.L,7.46,7.57,0,lead);
    if(s===m)front.face(.18,front.L-.18,6.08,6.41,.016,slate);
    // Horizontal sections through the changing curvature of the cap.
    for(let i=1;i<shell.length;i++){
      const lo=shell[i-1],hi=shell[i];
      pitch(ring(s,lo),ring(t,lo),ring(t,hi));
      pitch(ring(s,lo),ring(t,hi),ring(s,hi));
    }
    pitch(ring(s,shell.at(-1)),ring(t,shell.at(-1)),tip);
  }
  // Only the measured silhouette is modelled. The top fitting is not
  // resolved enough to assign a logo or a religious symbol.
  const x=10.13,v=1.76-10.713;
  f.box(x-.19,x+.19,9.54,10.34,v-.19,v+.19,zinc);
  f.box(x-.063,x+.063,10.34,12.58,v-.063,v+.063,lead);
  f.box(x-.17,x+.17,11.94,12.21,v-.115,v+.115,zinc);
  f.box(4.09,4.65,6.3,7.96,-6.49,-5.7,offwhite);
  f.box(4.05,4.69,7.96,8.04,-6.53,-5.66,cap);
}

function riser(f,x,v,w,d,y,h){
  const l=x-w/2,r=x+w/2,s=v-d/2,t=v+d/2;
  f.box(l,r,y,h-.074,s,t,silver);
  f.box(l-.03,r+.03,h-.074,h,s-.03,t+.03,cap);
}

export function renderIndustrialRoof58(b,builder,top,pitch){
  if(!b.industrial58||b.c==='canopy')return false;
  const base=top-b.h;
  if(b.i===4322){
    mikszatha(b,builder,base,pitch);
    return true;
  }
  // The other sites keep the existing roof surface. Add the separate
  // upper block / plant without changing the polygon or floor count.
  if(b.i===3857){
    const f=localFacade47(b,8,builder,base);
    // HRES: light sheet unit in the NW corner. Two SRF1 traces near
    // V=29.8 and 43.8 both reach 11.3–11.6 m. Lower roof is unresolved.
    f.box(57.16,77.13,6.21,11.21,-43.1,-7.03,white);
    f.box(57.1,77.19,11.21,11.39,-43.16,-6.97,zinc);
    f.box(64.42,71.16,6.22,10.71,-7.03,-3.36,silver);
    f.box(64.37,71.21,10.71,10.85,-7.08,-3.31,lead);
  }
  if(b.i===2803){
    // Three stacks on the taller ridge, one on the shorter. Discard
    // high returns spread along the line of sight across the first.
    const f=localFacade47(b,12,builder,base);
    for(const x of [1.65,21.64,40.13])riser(f,x,-5.59,.23,.23,6.25,7.91);
    riser(f,-1.4,-21.38,.22,.21,5.37,6.21);
  }
  if(b.i===3051){
    const f=localFacade47(b,7,builder,base);
    for(const [x,v,w,d,h]of [
      [33.78,74.98,2.25,1.03,8.88],[114,74.12,1.29,1.96,8.92],
      [112.1,77.85,5.93,1.25,8.59],[60.59,8.42,1.04,2.16,9.35],
      [83.78,7.07,3.17,1.4,9.26],[119.95,40.35,3.01,.92,9],
      [118.64,59.18,2.7,.98,8.86],[114.03,30.77,.71,.83,9.18],
      [46.92,87.32,1,1.49,8.72],[137.53,85,1.9,2.08,9.2],
      [32.43,75.07,.23,.19,10.12],[71.12,76.61,.14,.12,10.36],
      [8.58,74.43,.11,.12,9.22],[102.8,5.28,.13,.16,9.25]
    ])riser(f,x,v-93.993,w,d,b.h+.02,h);
  }
  if(b.i===2075){
    const f=localFacade47(b,6,builder,base);
    riser(f,3.58,-1.9,2.97,1.46,8.2,9.29);
    riser(f,3.58,-1.9,.87,.94,9.27,11.87);
    riser(f,5.21,-1.94,.18,.18,8.21,13.07);
    for(const d of [10.4,23.76,47.3,59.9,72.05])riser(f,-6.01,d-76.422,.11,.11,8.21,10.6);
  }
  return false;
}

// SRF1 platform kerbs, HRES bay directions. Store the static bus poses
// beside the canopy sections so the post and bus footprints can be tested
// together. The transverse bus is parked nose out.
export const terminal58={
  islands:[
    [513.05,-123.31,61.17,4.52,-.60658],
    [493.12,-103.99,71.88,9.45,-.61767]
  ],
  buses:[
    [502.02,-136.53,-.60658],
    [514.34,-127.98,-.60658],
    [502.17,-111.55,Math.PI-1.42]
  ]
};
