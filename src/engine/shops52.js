import {chimneys4086} from './chimneys4086.js';
import earcut from 'earcut';
import {roofBox} from './rimava.js';

// Individual SRF1 cross-sections over the original footprint. Sketches
// of the hidden ends and the surface boundaries follow GKÚ/NLC HRES.
// Values are heights over yg+.14. The last two sheet roofs retain the
// existing BU calibration: only tree returns reach their long sides.
const survey={
  942:[4.77,14.48,'roofFlatWhite',26],
  // 1796_8, SRF1 drives 3 / 4. Ground Y=2.24 / 0.92, rim
  // Y=6.20 / 4.88. Each section gives 3.96 m above its own pavement.
  1796:[3.58,4,'roofBitumen',10],
  2559:[8,14.36,'roofSlate',14],
  4051:[6.72,13.23,'roofFlatWhite',4],
  4086:[5.6,28.38,'roofBitumen',26]
};

export function prepareShops52(models){
  for(const b of models){
    if(b.c!=='industrial'||b.ho?.length||b.square||b.west)continue;
    const s=survey[b.i];
    if(!s){
      if(b.i===3310 && b.p.length===6)b.r='burgundyRoof';
      if(b.i===3049 && b.p.length===8)b.r='roofFlatWhite';
      continue;
    }
    if(b.p.length!==s[3])continue;
    b.h=s[0];b.surveyRidge=s[1];b.r=s[2];
    b.rise=+(b.surveyRidge-b.h).toFixed(2);
    b.calibrated=false;b.estimate={source:'scan',h:b.h};
    b.rf={m:'flat'};b.shop52=true;
  }
}

function frame(b,edge){
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const u=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const v=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  return {x:u*dx-v*dz,z:u*dz+v*dx,dx,dz};
}

const at=(p,q,f)=>p.map((x,j)=>x+(q[j]-x)*f);
const xyz=([x,z],h)=>[x,h,z];
const uv=([x,z])=>[x/4,z/4];
const up=[0,1,0];

// Rings use the same winding as b.p. Draw only the exposed portion
// of the wall on a step. Each roof covers its own part of the footprint.
export function panels(b,builder,top){
  const datum=top-b.h;
  const pending=new Map(),vertices=b.p.slice();
  function ring(ids,h,key=b.r){
    const p=ids.map(i=>vertices[i]),idx=earcut(p.flat());
    const height=typeof h==='number'?()=>h:h;
    const lift=q=>xyz(q,datum+height(q));
    for(let i=0;i<idx.length;i+=3){
      const pts=[p[idx[i]],p[idx[i+1]],p[idx[i+2]]];
      builder.addTri(key,...pts.map(lift),...pts.map(uv),up,null,true);
    }
    for(let i=0;i<ids.length;i++){
      const a=ids[i],c=ids[(i+1)%ids.length],seen=pending.get(c+':'+a);
      if(seen){
        pending.delete(c+':'+a);
        const mid=at(vertices[a],vertices[c],.5);
        if(seen(mid)>height(mid))side(c,a,seen,height);
        else side(a,c,height,seen);
      }else pending.set(a+':'+c,height);
    }
  }
  function side(i,j,high,low){
    const a=vertices[i],c=vertices[j],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
    const n=[-dz/L,0,dx/L],A=datum+low(a),B=datum+low(c),C=datum+high(c),D=datum+high(a);
    const t='plasterClean';
    if(C>B+.001)builder.addTri(t,xyz(a,A),xyz(c,B),xyz(c,C),[0,A/4],[L/4,B/4],[L/4,C/4],n);
    if(D>A+.001)builder.addTri(t,xyz(a,A),xyz(c,C),xyz(a,D),[0,A/4],[L/4,C/4],[0,D/4],n);
  }
  function close(){
    for(const [pair,h] of pending){
      const [a,c]=pair.split(':').map(Number);
      side(a,c,h,()=>b.h);
    }
  }
  return {p:vertices,ring,close};
}

function links(c){
  // Kirejevská: the narrow cross wings have their own lower edge at
  // 4.77 m. Between the three large wings two runs crest at 8.3 m.
  // The return of the terminal riser is unbroken to y=14.48 at 942_25.
  const {p,ring}=c;
  p.push(at(p[0],p[1],.38),at(p[6],p[7],.78),at(p[11],p[12],.31));
  ring([0,26,24,25],14.48,'roofSlate');
  ring([26,1,22,23,24],10.08);
  ring([1,2,5,6,20,21,22],8.3);
  ring([2,3,4,5],4.77,'roofSlate');
  ring([6,27,19,20],10.26);
  ring([27,7,10,11,28,17,18,19],8.3);
  ring([7,8,9,10],4.77);
  ring([28,12,13,14,15,16,17],10.4);
}

function mill(c){
  // The two street passes differ by 4.84 m on the apron and both
  // fascias. Use the LOWER trace (8.0 / 14.36), not their pooled max.
  // A red shallow gable meets the flat roof at metre 25.7. Its hidden
  // crown interpolates the pitch of the adjoining sheet roof.
  const {p,ring}=c;
  const a=at(p[0],p[13],.624),d=at(p[3],p[4],.49);
  p.push(a,d,at(p[0],p[1],.48),at(a,d,.45));
  ring([0,16,17,14],q=>q===p[16]||q===p[17]?9.98:8,'roofTerra');
  ring([16,1,2,3,15,17],q=>q===p[16]||q===p[17]?9.98:8,'roofTerra');
  ring([14,17,15,4,5,6,7,8,9,10,11,12,13],14.36);
}

function factory(c){
  // The approach along the short elevations samples the first return
  // of each taller wing, at u=38.9, 60.3, 64.8 and 66.4 m. Continue
  // each straight plate to its break on the aerial. The low end at the
  // left has no usable apex. Keep its nominal wall height.
  const {p,ring}=c;
  p.push(at(p[1],p[2],.89),at(p[19],p[20],.059),
         at(p[24],p[25],.044),at(p[2],p[3],.95));
  p.push(at(p[29],p[28],.059),at(p[29],p[28],.08));
  ring([5,6,7,8,9,10,11,12,13,14,15,16],10.09);
  ring([3,4,5,16,17,18],5.6);
  ring([26,2,29,30,31],11.32);
  // In each of the three GKÚ/NLC cycles the white sheet ends 16 m
  // short of the chimney wing. Keep the existing measured roof levels.
  p.push(at(p[31],p[28],.725),at(p[31],p[28],.495),at(p[1],p[26],.304));
  ring([34,26,31,33],17.42,'roofFlatWhite');
  ring([1,34,33,32],17.42);
  ring([0,1,32,28,25],17.42);
  ring([29,3,18,19,27,30],11.32);
  ring([30,27,20,21,22,23,24,28,32,33,31],28.38);
}

// Two separate vertical metal runs over the 6.7 m blue fascia of
// #4051. The grey tree behind it projects across the roof at u=20 m.
function stacks(b,builder,top){
  const f=frame(b,0);
  for(const [u,H] of [[3.31,13.23],[5.06,13.13]]){
    const y=top+H-b.h;
    const pt=(t,h)=>[f.x+u*f.dx-31.62*f.dz+.38*Math.cos(t),h,
      f.z+u*f.dz+31.62*f.dx+.38*Math.sin(t)];
    for(let i=0;i<12;i++){
      const a=Math.PI*i/6,d=Math.PI*(i+1)/6;
      builder.addQuad('anthraciteMetal',pt(a,top),pt(d,top),pt(d,y),pt(a,y),
        [0,0],[.2,0],[.2,2],[0,2],[Math.cos((a+d)/2),0,Math.sin((a+d)/2)]);
      builder.addTri('anthraciteMetal',pt(a,y),pt(d,y),[f.x+u*f.dx-31.62*f.dz,y,f.z+u*f.dz+31.62*f.dx],[0,0],[.1,0],[0,.1],up);
    }
  }
}

function patchedDeck(b,builder,top){
  // Horizontal boundaries of the replacement sheets in the long
  // roof. Metal strips stop at the actual L corners, not a rectangle.
  const c=panels(b,builder,top),{p,ring}=c;
  p.push(at(p[1],p[2],.118),at(p[0],p[5],.388),at(p[1],p[2],.29),
    at(p[5],p[4],.23),at(p[5],p[4],.36),at(p[2],p[3],.54),at(p[2],p[3],.62));
  p.push(at(p[9],p[11],.4),at(p[10],p[12],.4));
  const h=b.h+.08;
  ring([0,1,6,7],h);
  ring([6,8,5,7],h,'roofFlatWhite');
  ring([8,2,11,13,9,5],h);
  ring([13,14,10,9],h,'roofBitumen');
  ring([11,12,14,13],h);
  ring([12,3,4,10,14],h);
  c.close();
  for(let i=0;i<6;i++){
    const a=p[i],q=p[(i+1)%6],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
    builder.addQuad('trimWhite',xyz(a,top+.08),xyz(q,top+.08),xyz(q,top+.42),xyz(a,top+.42),
      [0,0],[len/4,0],[len/4,.2],[0,.2],[-dz/len,0,dx/len]);
  }
}

function stripLights(b,builder,top){
  // HRES: two separately framed banks with a 4.4 m service break.
  // Relief stays inside the existing parapet. No extra ridge height.
  const f=frame(b,1);
  for(const [a,d] of [[8.1,35.28],[39.64,66.84]]){
    const m=(a+d)*.5;
    roofBox(builder,f,m,11.73,top+.08,top+.21,d-a,2.3,'glassCurtain');
    for(const v of [10.58,11.73,12.88])
      roofBox(builder,f,m,v,top+.16,top+.24,d-a,.064,'anthraciteMetal');
    for(let j=0;j<=32;j++)
      roofBox(builder,f,a+j*(d-a)/32,11.73,top+.16,top+.25,.055,2.3,'trimWhite');
  }
}

export function renderShopRoof52(b,builder,top){
  if(b.i===3049 && b.r==='roofFlatWhite' && b.p.length===8)stripLights(b,builder,top);
  if(b.i===3310 && b.r==='burgundyRoof' && b.p.length===6){patchedDeck(b,builder,top);return true;}
  if(!b.shop52)return false;
  if(b.i===1796)return false; // plain surveyed parapet
  const c=panels(b,builder,top);
  if(b.i===942)links(c);
  if(b.i===2559)mill(c);
  if(b.i===4051){c.ring([0,1,2,3],b.h);stacks(b,builder,top);}
  if(b.i===4086){
    factory(c);
    chimneys4086(b,builder,top-b.h);
  }
  c.close();
  return true;
}
