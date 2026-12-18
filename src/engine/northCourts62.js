import {Color} from 'three';
import {roofBox} from './rimava.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Registered SRF1, GKÚ/NLC orthophoto, GKÚ/ÚGKK INSPIRE BU and CP,
// CC BY 4.0. Only these structures follow the checked CP boundaries.
// Editor IDs, registry features, parcel edges and source records stay intact.
const plans={
  4237:{
    ref:'02A52D1B-5176-4CEF-8F6C-9201C21BF8F5',
    old:[[-687.9,-593.4],[-681,-599.9],[-685.7,-604.7],[-692.5,-598.2]],
    // C 2718/21. Preserve the two intermediate points on the party wall.
    ring:[[-686.33,-606.07],[-694.37,-598.77],[-689.02,-592.44],
      [-680.71,-599.43],[-682.45,-601.49],[-686,-605.69]],
    flags:[0,1,2,1,1,1],datum:.25,h:7.03,crest:8.15,finish:'roofTerra',
  },
  4673:{
    ref:'DE79D815-4FAA-4107-9C61-BE6656EDBD59',
    rear:'FA8FED49-110D-4C18-9AF4-8225E4AD42C4',
    old:[[-405.1,-544.9],[-401.3,-541.7],[-408,-534],[-400.1,-527.2],
      [-393.4,-535.1],[-399.2,-540],[-397.6,-541.9],[-403.4,-546.9]],
    // Čerenčianska 197/1. C 2625/2 and 2625/4 meet at vertices 1 and 5.
    ring:[[-405.11,-544.87],[-401.36,-541.73],[-407.92,-533.93],[-400.07,-527.29],
      [-393.41,-535.05],[-399.22,-539.92],[-397.57,-541.81],[-403.43,-546.83]],
    flags:[0,2,2,2,2,0,2,1],datum:2.67,h:7.33,crest:7.97,finish:'roofBitumen',
  },
};

function shallowGable(b){
  const p=b.p;
  // Front and rear eaves differ by 48 cm. Both independently sampled
  // stacks lie on the low break line 4.65 m behind the front.
  const peak=(j,k,t)=>[...p[j].map((x,i)=>x+t*(p[k][i]-x)),8.15];
  const v=p.map(([x,z],i)=>[x,z,[7.51,7.51,7.03,7.03,7.68,7.59][i]]);
  v.push(peak(1,2,.43895),peak(4,5,.35522));
  b.roof46={h:b.h,crest:8.15,v,t:[[2,3,4],[2,4,7],[2,7,6],[6,7,5],[6,5,0],[6,0,1]]};
  b.sectionEave=b.h;
  b.sectionWindows={2:[b.h,[[1.49,4.14,2.44,5.25],[8.14,4.35,9.12,5.25]],null,'SRF1']};
}

export function prepareNorthCourts62(models,raw,dem){
  for(const b of models){
    const s=plans[b.i];
    if(!s||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.sectionEave||
       b.p.length!==s.old.length||b.p.some(([x,z],k)=>Math.hypot(x-s.old[k][0],z-s.old[k][1])>.001))continue;
    const p=s.ring.map(v=>v.slice()),levels=p.map(v=>dem.heightAt(...v));
    Object.assign(b,{p,f:s.flags.slice(),h:s.h,yg:s.datum-.14,y0:Math.min(...levels),
      r:s.finish,rf:{m:s.rear?'flat':'hip',e:p},rise:s.crest-s.h,surveyRidge:s.crest,
      estimate:{source:'scan',h:s.h,ref:s.ref},calibrated:false,buFootprint:b.p,
      zbgis:s.ref,northCourt62:true});
    if(s.rear)b.rearBu62=s.rear;
    else shallowGable(b);
    if(raw[b.i])raw[b.i]={...raw[b.i],p,h:s.h,zbgis:s.ref,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
  }
}

const paint=hex=>new Color('#'+hex).toArray();
const wall=paint('d5cbd0'),shade=paint('8e898e'),trim=paint('f4f3ef');
const granite=paint('817778'),coping=paint('aaaeb1'),felt=paint('767e86');
function flue(builder,f,base,u,v,bottom,top,width,depth,body=shade){
  const frame={x:f.x,z:f.z,dx:f.a,dz:f.c};
  roofBox(builder,frame,u,-v,base+bottom,base+top-.10,width,depth,'plasterClean',body);
  roofBox(builder,frame,u,-v,base+top-.10,base+top,width+.08,depth+.08,'anthraciteMetal',granite);
}

// Only the openings supported by the wall bands are recessed. The two
// lower windows use the original 4673_3 reading in streetHouses.
function surface(builder,a,d,base,bottom,top,bays=[]){
  const f=localFacade47({p:[a,d]},0,builder,base);
  const holes=bays.map(([l,r,b,t])=>({l,r,b,t}));
  perforatedWall(builder,a,[f.a,f.c],f.n,f.L,base,bottom,top,holes,wall);
  if(bottom<0)f.face(0,f.L,bottom,.48,.008,granite);
  for(const [l,r,b,t,n] of bays){
    f.face(l,r,b,t,-.16,undefined,'winGlassModern');
    f.side(l,b,t,-.16,0,1,shade);
    f.side(r,b,t,-.16,0,-1,shade);
    f.slab(l,r,t,-.16,0,[0,-1,0],shade);
    for(let i=0;i<=n;i++){
      const x=l+(r-l)*i/n;
      f.box(x-.034,x+.034,b,t,-.16,-.075,trim);
    }
    for(const y of [b,t])f.box(l,r,y-.034,y+.034,-.16,-.075,trim);
    f.box(l-.07,r+.07,b-.055,b+.012,-.17,.085,coping);
  }
  return f;
}

function twoLevels(b,builder,base,key,rgb){
  const p=b.p;
  const wallAt=(i,j,lo,h,openings)=>surface(builder,p[i],p[j],base,lo,h,openings);
  // One-storey rear addition. Close the exposed upper storey across the
  // old party line rather than giving the addition a second storey.
  for(const [i,j] of [[0,1],[5,6],[6,7],[7,0]])wallAt(i,j,-2.5,3.49);
  wallAt(1,2,-2.5,7.33,[[1.19,1.77,4.24,6.51,1]]);
  const side=wallAt(2,3,-2.5,7.33);
  const front=wallAt(3,4,-2.5,7.33,[
    [1.595,3.685,2.09,3.26,2],[6.565,8.655,2.09,3.26,2],
    [.61,4.57,5.43,6.53,4],[5.49,9.58,5.43,6.53,4],
  ]);
  const end=wallAt(4,5,-2.5,7.33,[[5.57,6.88,5.53,6.55,2]]);
  const upper=wallAt(5,1,3.49,7.33,[[.68,1.99,5.53,6.55,2]]);
  for(const [f,h] of [[front,7.97],[side,7.81],[end,7.97],[upper,7.97]]){
    f.box(0,f.L,7.33,h-.07,-.19,0,wall);
    f.box(0,f.L,h-.07,h,-.22,.027,coping);
  }
  const cap=([i,j,k],h,tint)=>{
    const at=i=>[p[i][0],base+h,p[i][1]],uv=i=>p[i].map(m=>m/3.2);
    builder.addTri(key,at(i),at(j),at(k),uv(i),uv(j),uv(k),[0,1,0],tint,true);
  };
  for(const tri of [[1,2,3],[3,4,5],[3,5,1]])cap(tri,7.33,rgb);
  for(const tri of [[0,1,7],[1,5,6],[1,6,7]])cap(tri,3.49,felt);
  // Two stacks, the one facing the street has a higher leading section.
  flue(builder,front,base,5.10,7.82,7.29,8.61,.62,.48);
  flue(builder,front,base,5.08,4.65,7.29,8.89,.58,.96);
  flue(builder,front,base,4.77,3.74,7.29,10.53,.61,.89,coping);
}

export function renderNorthCourts62(b,builder,yStreet,key,rgb){
  if(!b.northCourt62)return false;
  const base=yStreet+b.h-plans[b.i].h;
  if(b.i===4673){
    twoLevels(b,builder,base,key,rgb);
    return true;
  }
  const f=localFacade47(b,2,builder,base);
  flue(builder,f,base,4.01,4.64,7.83,8.95,.49,.58);
  flue(builder,f,base,8.20,4.65,7.83,9.11,.48,.61);
  return false; // The section renderer closes the gables and pitches.
}
