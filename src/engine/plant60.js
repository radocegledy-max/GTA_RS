import earcut from 'earcut';
import {renderCommercialRoof45} from './commercialSurvey45.js';
import {Color} from 'three';
import {inset,localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const tint=h=>new Color('#'+h).toArray();
const pale=tint('e7e5df'),steel=tint('737880'),lead=tint('424750'),silver=tint('b7bdc2');
const orange=tint('ed9f3c'),clay=tint('a85342'),stone=tint('d8d0c3'),blue=tint('718598');
const sites={
  1736:[21,-1379.9,614.4],
  4502:[6,-637.3,-272.9],
  5120:[13,463.2,-503],
  5412:[12,-479.5,-675]
};
function match(b){
  const r=sites[b.i];
  return r&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.square&&
    b.c==='commercial'&&b.p?.length===r[0]&&b.p[0][0]===r[1]&&b.p[0][1]===r[2];
}
export function preparePlant60(models){
  for(const b of models){
    if((b.i!==5120&&b.i!==5412)||!match(b))continue;
    b.h=b.i===5120?3.18:3.74;
    b.surveyRidge=b.i===5120?4.21:6.42;
    b.rise=+(b.surveyRidge-b.h).toFixed(2);
    b.estimate={source:'scan',h:b.h};b.calibrated=false;
    b.r=b.i===5120?'roofFlatWhite':'roofBitumen';
    b.rf={m:'flat'};b.wings60=true;
  }
}
function frame(b,i,builder,base,u,v){
  const g=localFacade47(b,i,builder,base);
  return localFacade47({p:[g.at(-u,-v),g.at(1-u,-v)]},0,builder,base);
}
const mix=(p,q,t)=>p.map((x,i)=>x+t*(q[i]-x));
const at=(p,h)=>[p[0],h,p[1]];
function cap(builder,p,h,key,rgb){
  const idx=earcut(p.flat());
  for(let i=0;i<idx.length;i+=3){
    const tri=idx.slice(i,i+3).map(j=>p[j]);
    builder.addTri(key,...tri.map(x=>at(x,h)),...tri.map(([x,z])=>[x/4,z/4]),[0,1,0],rgb,true);
  }
}
function wall(builder,p,q,base,bottom,top,col){
  const f=localFacade47({p:[p,q]},0,builder,base);
  f.face(0,f.L,bottom,top,0,col);
}

// The street strip on 5120_0 was scanned above the rendered pavement.
// The ground is at 1.3–1.4 in SRF1. The middle of the visible pavement
// in the model is at +.34. Use one shift (-.95) for fascia and openings.
function shop(b,builder,base,dem){
  const f=localFacade47(b,0,builder,base);
  const holes=[
    [3.04,5.63,null,3.14,'gate'],[6.49,8.73,1.37,2.77,'shop'],
    [10.26,12.08,1.31,2.66,'shop'],[12.64,14.99,null,3.08,'gate'],
    [15.76,16.91,1.36,2.73,'shop'],[17.94,18.99,null,2.75,'door'],
    [20.39,21.64,1.22,2.78,'shop']
  ].map(([l,r,b,t,kind])=>({l,r,b:b??dem.surfaceAt(...f.at((l+r)/2,0))-base-.04,t,kind}));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.surveyRidge,holes,orange);
  for(const o of holes)inset(f,o,5120);
  let u=0;
  for(const {l,r,b}of holes){
    f.face(u,l,-1,1.16,.009,lead);
    if(b>1.16)f.box(l-.03,r+.03,b-.049,b,-.138,.064,pale);
    u=r;
  }
  f.face(u,f.L,-1,1.16,.009,lead);
  f.box(0,f.L,3.41,4.14,-.01,.087,lead);
  f.box(0,f.L,4.14,4.21,-.01,.11,silver);
}
export function renderPlantFace60(b,i,builder,base,dem){
  if(!b.wings60||!match(b)||b.f?.[i]&1)return false;
  if(b.i===5120){
    if(i===0)shop(b,builder,base,dem);
    else if(i>=7&&i<=10){
      const f=localFacade47(b,i,builder,base);
      f.face(0,f.L,-3,b.h,0,blue);
    }else return false;
    return true;
  }
  if(b.i!==5412||i===11)return false;
  const f=localFacade47(b,i,builder,base);
  if(i===0){
    // Visible strip of glazing across the upper part of the end wall.
    const holes=[{l:.52,r:1.55,b:3.03,t:4.39},{l:1.89,r:3.85,b:3.03,t:4.39}];
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.surveyRidge,holes,stone);
    for(const o of holes)inset(f,o,b.i);
  }else if(i>=1&&i<=8){
    f.face(0,f.L,-3,b.h,0,pale);
  }else return false;
  return true;
}

// The northern return of the blue shed (edge 9) is a gable with
// a 1.00 m rise. The crossing ridge is visible on the orthophoto.
// The cap meets the rear boundary exactly, leaving the cutout open.
function yard(b,builder,base,pitch,key,rgb){
  const p=b.p,t=b.surveyRidge,h=b.h;
  const f=frame(b,7,builder,base,7.79,16.39);
  const c=mix(p[9],p[10],.5);
  const peak=4.18;
  // Derive the cut from the full-precision edge, not its rounded station.
  const d=([x,z])=>z*f.a-x*f.c;
  const A=mix(p[10],p[11],(d(p[7])-d(p[10]))/(d(p[11])-d(p[10])));
  const J=mix(A,p[8],.5);
  const main=[...p.slice(0,8),A,p[11],p[12]];
  cap(builder,main,base+t,key,rgb);
  for(const i of [1,2,3,4,5,6,9,10])wall(builder,main[i],main[(i+1)%main.length],base,h,t,stone);
  wall(builder,p[7],A,base,h,t,stone);
  wall(builder,A,p[11],base,h,t,stone);
  const v=(q,k=h)=>at(q,base+k);
  pitch(v(A),v(J,peak),v(c,peak));pitch(v(A),v(c,peak),v(p[10]));
  pitch(v(J,peak),v(p[8]),v(p[9]));pitch(v(J,peak),v(p[9]),v(c,peak));
  for(const [a,d,r]of [[A,p[8],J],[p[9],p[10],c]]){
    const g=localFacade47({p:[a,d]},0,builder,base);
    builder.addTri('plasterClean',v(a),v(d),v(r,peak),[0,0],[1,0],[.5,.4],g.n,blue);
  }
  // 180 returns in the 0.81 x 0.81 m red stack. The nearby wire
  // at u=24.2 does not belong to the roof.
  f.box(7.08,7.85,t-.01,8.23,10.87,11.63,clay);
  f.box(7.02,7.91,8.23,8.36,10.81,11.69,lead);
}
function cerencianska(b,builder,base,key,rgb){
  const p=b.p,t=b.surveyRidge,h=b.h;
  const high=[p[0],p[1],p[9],p[10],p[11]];
  cap(builder,high,base+t,key,rgb);
  cap(builder,p.slice(1,10),base+h,key,rgb);
  for(const i of [1,2,3,4])wall(builder,high[i],high[(i+1)%5],base,h,t,stone);
  // Narrow roof outlet, visible on both the SRF1 side section and the
  // orthophoto. Place it inside the coping, at the registered station.
  const f=frame(b,11,builder,base,0,15.62);
  f.box(14.86,15.27,t-.02,7.49,3.79,4.16,silver);
  f.box(14.82,15.31,7.49,7.62,3.75,4.2,lead);
}
function okruzna(b,builder,base,material,rgb){
  // The earlier section stopped at the top window lintel (12.58).
  // Only the north wing is observed continuously to the 14.2 m rim.
  // Leave the opposite wing unaltered.
  const p=b.p,f=frame(b,9,builder,base,.15,25.44);
  const a45=34.7809*Math.PI/180;
  const along=([x,z])=>x*Math.cos(a45)+z*Math.sin(a45);
  const t=(13.59+Math.min(...p.map(along))-along(p[9]))/(along(p[10])-along(p[9]));
  const a=mix(p[9],p[10],t),high=[...p.slice(5,10),a];
  // Keep the 45 roof clipping, raising only triangles on this one
  // connected deck. This avoids a second horizontal face inside it.
  const north=([x,y,z])=>Math.abs(y-base-12.58)<.001&&(z-f.z)*f.a-(x-f.x)*f.c<25.5;
  renderCommercialRoof45(b,{addTri(key,p,q,r,...rest){
    if(key===material&&[p,q,r].every(north)){
      const lift=([x,,z])=>[x,base+14.2,z];
      builder.addTri(key,lift(p),lift(q),lift(r),...rest);
    }else builder.addTri(key,p,q,r,...rest);
  }},base+b.h,material,rgb);
  for(let i=0;i<high.length;i++){
    const g=localFacade47({p:high},i,builder,base);
    g.face(0,g.L,12.58,14.02,0,stone);
    g.face(0,g.L,14.02,14.2,0,steel);
  }
  // Six separate housings. 43–65 returns in each support the grid,
  // confirmed by the six separate corner marks on the orthophoto.
  for(const u of [1.95,5])for(const v of [.99,3.64,6.69]){
    f.box(u-.49,u+.49,14.19,14.63,v-.43,v+.43,lead);
    f.box(u-.6,u+.6,14.63,15.91,v-.45,v+.45,steel);
    f.box(u-.63,u+.63,15.91,15.99,v-.48,v+.48,silver);
  }
}
function hatvaniho(b,builder,base){
  const f=frame(b,0,builder,base,.04,21.81),deck=b.h+.075;
  // Three square outlets along the 6 m axis. The first two are visible
  // from above only. The thin riser further east is separate from them.
  for(const u of [2.83,9.14,15.4]){
    f.box(u-.51,u+.51,deck,6.49,5.56,6.51,steel);
    f.box(u-.55,u+.55,6.49,6.73,5.52,6.55,pale);
  }
  for(const [u,v,t]of [[19.86,9.74,7.74],[23.25,18.8,6.58]]){
    f.box(u-.14,u+.14,deck,t-.1,v-.14,v+.14,silver);
    f.box(u-.17,u+.17,t-.1,t,v-.17,v+.17,lead);
  }
}
export function renderPlantRoof60(b,builder,top,pitch,key=b.r,rgb){
  if(!match(b))return false;
  const base=top-b.h;
  if(b.wings60&&b.i===5412)cerencianska(b,builder,base,key,rgb);
  else if(b.wings60&&b.i===5120)yard(b,builder,base,pitch,key,rgb);
  else{
    if(b.i===4502&&Math.abs(b.h-5.26)<.01)hatvaniho(b,builder,base);
    if(b.i===1736&&b.commercial45&&b.surveyRidge===12.58){
      okruzna(b,builder,base,key,rgb);
      return true;
    }
    return false;
  }
  return true;
}
