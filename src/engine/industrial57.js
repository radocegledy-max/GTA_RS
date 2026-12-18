import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {drawSection} from './industrialRoofs.js';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const chalk=paint('ecebe5'),stone=paint('cdbfb1'),rust=paint('804337'),slate=paint('454d54');
const white=paint('ebebea'),metal=paint('858a90'),silver=paint('acb1b8'),green=paint('42765d');
const rows={
  // first X, first Z, count, previous eave, lower eave, crest, material
  1055:[-1277.6,135,4,7.38,11.02,11.02,'roofBitumen'],
  4328:[-503.2,-740.3,14,5.6,5.6,9.83,'roofFlatWhite'],
  3858:[614.5,772.6,4,9.17,4.68,11.32,'roofFlatWhite'],
  3872:[781,712.3,4,5.04,5.04,6.45,'roofFlatWhite'],
  4110:[-779.6,-539.5,10,5.39,5.39,7.17,'roofFlatWhite']
};

export function prepareIndustrial57(models){
  for(const b of models){
    const row=rows[b.i];
    if(!row||b.industrial57||b.c!=='industrial'||b.west||b.ho?.length||b.zbgis||
       b.square||b.sectionEave||b.airborneRoof)continue;
    const [x,z,n,prior,h,ridge,r]=row;
    if(b.p.length!==n||b.p[0][0]!==x||b.p[0][1]!==z||Math.abs(b.h-prior)>.01)continue;
    Object.assign(b,{h,r,rf:{m:'flat'},surveyRidge:ridge,rise:+(ridge-h).toFixed(2),
      estimate:{source:'scan',h},calibrated:false,industrial57:true});
  }
}

function flue(f,x,w,d,depth,y,h){
  f.box(x-w/2,x+w/2,y,h-.074,d-depth/2,d+depth/2,metal);
  f.box(x-w/2-.034,x+w/2+.034,h-.074,h,d-depth/2-.034,d+depth/2+.034,slate);
}

function light(f,x,y,d,w,h,n){
  const pitch=w/n;
  f.face(x,x+w,y,y+h,d,slate);
  for(let i=0;i<n;i++)f.face(x+i*pitch+.045,x+(i+1)*pitch-.045,y+.062,y+h-.062,
    d+.012,undefined,'winGlassModern');
}

// The upper windows occupy only the central section above the two
// low roofs. Suppress the section's end infill and reconstruct this
// face so it can have genuinely recessed openings.
function highGable(b,builder,base){
  const f=localFacade47(b,0,builder,base),{a,c,n}=f;
  const left=5.86,right=18.94;
  const openings=[[8.13,9.65,2],[10.61,14.18,5],[14.93,16.5,2]]
    .map(([l,r,count])=>({l:l-left,r:r-left,b:6.42,t:7.64,count}));
  perforatedWall(builder,f.at(left,0),[a,c],n,right-left,base,5.86,8.90,openings,chalk);
  for(const s of openings){
    const l=s.l+left,r=s.r+left;
    f.side(l,s.b,s.t,-.155,0,1,metal);f.side(r,s.b,s.t,-.155,0,-1,metal);
    f.slab(l,r,s.b,-.155,0,[0,1,0],metal);
    f.slab(l,r,s.t,-.155,0,[0,-1,0],metal);
    light(f,l,s.b,-.155,r-l,s.t-s.b,s.count);
    f.box(l-.036,r+.036,s.b-.048,s.b,-.02,.087,metal);
  }
  f.box(left,right,8.85,9.03,-.015,.145,slate);
  const mid=12.4;
  builder.addTri('plasterClean',f.p(left,8.9,0),f.p(right,8.9,0),f.p(mid,9.34,0),
    [0,0],[3,0],[1.5,.1],n,chalk);
  f.box(8.06,15.92,5.72,5.89,-.013,.42,metal);
}

function skylight(f){
  // The near gable and height come from colour SRF1 returns. The
  // span along the hall and the spacing of the bars are from GKÚ.
  const l=6.33,r=30.78,d=-12.42,half=1.65;
  const {p,box,builder}=f;
  const seat=10.05,peak=11.32;
  box(l,r,9.05,seat,d-half,d+half,silver);
  for(const [x,sign]of [[l,-1],[r,1]]){
    builder.addTri('plasterClean',p(x,seat,d-half),p(x,peak,d),p(x,seat,d+half),
      [0,0],[.5,1],[1,0],[sign*f.a,0,sign*f.c],silver);
  }
  for(const side of [-1,1]){
    const edge=d+side*half,len=Math.hypot(half,peak-seat);
    const N=[-side*f.c*(peak-seat)/len,half/len,side*f.a*(peak-seat)/len];
    const sheet=(a,b,key,col)=>builder.addQuad(key,
      p(a,seat,edge),p(b,seat,edge),p(b,peak,d),p(a,peak,d),
      [0,0],[1,0],[1,1],[0,1],N,col);
    const step=(r-l)/36;
    for(let i=0;i<36;i++){
      const a=l+i*step;
      sheet(a,a+.047,'plasterClean',silver);
      sheet(a+.047,a+step,'winGlassModern');
    }
    box(l,r,seat-.08,seat+.03,edge-.046,edge+.046,metal);
  }
  box(l,r,peak-.076,peak,d-.091,d+.091,chalk);
}

function lanternHall(b,builder,base,key,rgb){
  const end=localFacade47(b,0,builder,base);
  const section={addTri(k,a,c,d,...args){
    if(k==='plasterClean'&&[a,c,d].every(([x,y,z])=>
      Math.abs((x-end.x)*end.n[0]+(z-end.z)*end.n[2])<1e-5&&
      (x-end.x)*end.a+(z-end.z)*end.c>5.8&&(x-end.x)*end.a+(z-end.z)*end.c<19.03&&
      y>=base+b.h-1e-6))return;
    builder.addTri(k,a,c,d,...args);
  }};
  // Measure across the exact end wall to align its three upper lights
  // with the ends of the high roof and both adjacent lean-tos.
  const angle=Math.atan2(end.c,end.a)*180/Math.PI;
  const min=Math.min(...b.p.map(([x,z])=>(x-end.x)*end.a+(z-end.z)*end.c));
  drawSection(b,section,base+b.h,key,rgb,{angle,points:[
    [0,b.h],[5.86-min,5.86],[5.86-min,8.90],[12.4-min,9.34],
    [18.94-min,8.90],[18.94-min,5.86],[25,b.h]
  ]});
  end.face(5.86,18.94,b.h,5.86,0,chalk);
  highGable(b,builder,base);
  skylight(localFacade47(b,1,builder,base));
}

// Two corrugated ridges with long pale strips over the crowns. The
// coloured returns show a reddish slope at v=3 and a grey one at v=20.
function twinRoof(b,builder,top){
  const angle=128.273,theta=angle*Math.PI/180,T=Math.cos(theta),Z=Math.sin(theta);
  const origin=Math.min(...b.p.map(([x,z])=>x*T+z*Z));
  const points=[[0,5.04],[6.5,6.45],[12.75,5.04],[19.25,6.45],[25.5,5.04]];
  for(const j of [3,1]){
    const [l,h]=points[j-1],[x,t]=points[j],[r]=points[j+1];
    points.splice(j,1,[x-1,t-(t-h)/(x-l)],[x,t],[x+1,t-(t-h)/(r-x)]);
  }
  const grey=paint('aaa99f'),rose=paint('b18d78');
  const section={addTri(k,a,c,d,...args){
    const s=([x,,z])=>x*T+z*Z-origin;
    if(k==='roofFlatWhite'){
      const v=(s(a)+s(c)+s(d))/3;
      args[4]=Math.min(Math.abs(v-6.5),Math.abs(v-19.25))<1?chalk:v<12.75?rose:grey;
    }
    builder.addTri(k,a,c,d,...args);
  }};
  drawSection(b,section,top,'roofFlatWhite',null,{angle,points});
}

// The narrow end annex has no reliable eave samples. Keep its former
// height. The taller gable and two rising stacks are individually seen.
function smallPlant(b,builder,base,key,rgb){
  const main={p:b.p.slice(0,9)},annex={p:[...b.p.slice(8),b.p[0]]};
  const angle=40.221;
  drawSection(main,builder,base+8.55,key,rgb,{angle,
    points:[[0,8.65],[5.58,9.83],[11.52,8.55]]});
  drawSection(annex,builder,base+b.h,key,rgb,{angle,points:[[0,b.h],[10,b.h]]});
  for(let i=0;i<main.p.length;i++){
    const f=localFacade47(main,i,builder,base);
    f.face(0,f.L,b.h,8.55,0,chalk);
    f.box(0,f.L,6.16,7.07,.004,.046,green);
  }
  const f=localFacade47(b,6,builder,base);
  flue(f,10.22,.28,-7.53,.61,9.07,10.95);
  flue(f,22.00,.45,-6.08,.67,b.h-.09,12.71);
}

export function renderIndustrialRoof57(b,builder,top,key,rgb){
  if(!b.industrial57)return false;
  const base=top-b.h;
  if(b.i===3858)lanternHall(b,builder,base,key,rgb);
  else if(b.i===3872)twinRoof(b,builder,top);
  else if(b.i===4328)smallPlant(b,builder,base,key,rgb);
  else if(b.i===1055){
    drawSection(b,builder,top,key,rgb,{angle:0,points:[[0,b.h],[40,b.h]]});
    const f=localFacade47(b,2,builder,base);
    flue(f,.54,.88,-11.16,1.08,b.h-.09,13.16);
  }else if(b.i===4110){
    const f=localFacade47(b,3,builder,base);
    flue(f,25.86,.24,-4.42,.19,6.79,8.44);
    flue(f,68.48,.29,-4.46,.17,6.79,8.6);
    // Keep the existing industrial roof section and all surveyed fronts.
    return false;
  }
  return true;
}

// Both long walls show a full high and middle row. Low, short
// basement lights are distinct only on the side facing the yard.
function office(b,i,builder,base){
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=[];
  const row=(x,step,N,w,s,t)=>{
    for(let j=0;j<N;j++){
      const u=x+step*j;
      cells.push({l:u-w/2,r:u+w/2,b:s,t});
    }
  };
  if(i===0){
    row(1.74,1.569,14,.98,8.35,9.98);
    row(1.74,1.569,14,.98,5.19,6.79);
    row(1.74,1.569,9,.91,2.84,3.38);
  }else{
    row(.66,1.578,12,.98,8.52,9.92);
    row(.66,1.578,12,.98,5.31,6.72);
  }
  perforatedWall(builder,[x,z],[a,c],n,L,base,2.39,b.h,cells,stone);
  f.face(0,L,-3,2.39,0,rust);
  // A pale interruption in the plinth is visible below the centre
  // vent. Neither a passage nor a door swing is established there.
  if(i===0)f.face(10.61,11.94,.61,2.39,.012,stone);
  for(const s of cells){
    const l=s.l,r=s.r;
    f.side(l,s.b,s.t,-.15,0,1,metal);f.side(r,s.b,s.t,-.15,0,-1,metal);
    f.slab(l,r,s.b,-.15,0,[0,1,0],metal);f.slab(l,r,s.t,-.15,0,[0,-1,0],metal);
    f.face(l,r,s.b,s.t,-.15,white);
    f.face(l+.061,r-.061,s.b+.066,s.t-.066,-.139,undefined,'winGlassModern');
    f.box(l-.044,r+.044,s.b-.048,s.b,-.013,.115,white);
  }
  f.box(0,L,b.h-.133,b.h,-.012,.118,metal);
}

export function renderIndustrialFace57(b,i,builder,base){
  if(!b.industrial57||b.f?.[i]&1)return false;
  if(b.i===1055&&(i===0||i===2)){
    office(b,i,builder,base);
    return true;
  }
  return false;
}
