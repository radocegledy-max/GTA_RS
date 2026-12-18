import {drawSection} from './industrialRoofs.js';
import {roofBox} from './rimava.js';
import {perforatedWall} from './facadePlan.js';

// Use a local SRF1 ground strip for the height datum. A global Y correction
// would move neighbouring routes that are already aligned. No change to
// registry heights, street grade, terrain or collision polygons.
export function prepareCityProfiles42(models) {
  for (const b of models) {
    if (!b.rf || b.zbgis || b.square || b.ho?.length) continue;
    let eave;
    if (b.i===2352 && b.c==='commercial') {
      // COOP. The main wall starts on the 2.44 m car park trace, not on
      // the isolated low returns under the south corner. Parapet 9.38.
      eave=6.52;
      b.r='roofBitumen';
    } else if (b.i===2606 && b.c==='house' && b.rf.m==='mansard') {
      // Nová. In 58 adjacent pavement cells the median difference to DEM
      // + .14 is +.79 m. Preserve the observed 1.28 m rise on the roof.
      eave=3.41;
      b.rise=1.28;
    } else if (b.i===4352 && b.c==='commercial' && b.p.length===5) {
      // Čerenčianska 221/24. Both end walls stop at 15.90 m. Only the
      // central span reaches the high parapet. Median ground error .39 m.
      eave=15.09;
      b.rf={m:'flat',office42:true};
      b.rise=4.22;
    } else continue;
    b.h=eave;
    b.estimate={source:'scan',h:eave};
    b.calibrated=false;
  }
}

function frame(b,angle) {
  const dx=Math.cos(angle*Math.PI/180),dz=Math.sin(angle*Math.PI/180);
  const a=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const c=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  return {x:a*dx-c*dz,z:a*dz+c*dx,dx,dz};
}

// Front centres along the two measured roof planes, in metres in the
// industrialRoofs frame. White gables are visible between the red tiles.
// The cheek thickness and frame colours are approximations.
const gables={
  4313:{angle:33.196,u:9.51,centres:[7.78,13.63,16.08,22.64,28.27,33.94,40.64,43.38],
    half:.93,face:1.28,crown:1.84,glass:1.15},
  4346:{angle:33.473,u:10.94,centres:[2.23,6.27,10.80,15.19,19.23],
    half:1.35,face:1.47,crown:2.52,glass:1.85},
};

function dormers(b,builder,top,key,rgb,s) {
  const {x,z,dx,dz}=frame(b,s.angle);
  const front=[dx,0,dz],up=[0,1,0];
  const {u,half:w,face:h,crown:t}=s;
  const pt=(d,v,y)=>[x+(u+d)*dx-v*dz,top+y,z+(u+d)*dz+v*dx];
  const quad=(k,a,c,d,e,n,color)=>builder.addQuad(k,a,c,d,e,
    [0,0],[1,0],[1,1],[0,1],n,color);
  const wall=[.86,.79,.64];
  for(const v of s.centres) {
    const pane=(k,l,r,lo,hi,d)=>quad(k,pt(d,v+l,lo),pt(d,v+r,lo),
      pt(d,v+r,hi),pt(d,v+l,hi),front,wall);
    pane('plasterClean',-w,w,.06,h,0);
    pane('trimWhite',-s.glass/2-.07,s.glass/2+.07,.29,h-.02,.02);
    pane('winGlassModern',-s.glass/2,s.glass/2,.36,h-.09,.04);
    pane('trimWhite',-.033,.033,.31,h-.04,.055);
    builder.addTri('plasterClean',pt(0,v-w,h),pt(0,v+w,h),pt(0,v,t),
      [0,0],[1,0],[.5,.4],front,wall);
    // Let each cheek and cap terminate inside the measured main slope.
    // Depth is bounded by the ridge and by the adjacent eave.
    const depth=(t-.10)/.578;
    for (const sign of [-1,1]) {
      const side=v+sign*w;
      quad('plasterClean',pt(0,side,.06),pt(-depth,side,.06),
        pt(-depth,side,h),pt(0,side,h),[-sign*dz,0,sign*dx],wall);
      const edge=side+.07*sign;
      const uv=depth/3.2;
      builder.addQuad(key,pt(.10,edge,h-.03),pt(-depth,edge,h-.03),
        pt(-depth,v,t+.015),pt(.10,v,t+.015),
        [0,0],[uv,0],[uv,w/3.2],[0,w/3.2],up,rgb,true);
    }
  }
}

export function renderCityProfile42(b,builder,top,key,rgb) {
  if (b.rf?.office42) {
    for (const [j,[x,z]] of b.p.entries()) {
      const [a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
      builder.addQuad('anthraciteMetal',[x,top,z],[a,top,c],[a,top+.42,c],[x,top+.42,z],
        [0,0],[len/4,0],[len/4,.1],[0,.1],[(z-c)/len,0,(a-x)/len]);
    }
    return drawSection(b,builder,top+.42,key,rgb,{
      angle:-141.2,points:[[0,15.51],[5.6,15.51],[5.6,19.31],
        [40.85,19.31],[40.85,15.51],[46.05,15.51]],
    });
  }
  if (!b.industrialRoof) return false;
  if (gables[b.i]) dormers(b,builder,top,key,rgb,gables[b.i]);
  if (b.i===2604) {
    // All 17 interior returns >8.22 m fall on two separate flues.
    const f=frame(b,-54.187);
    for (const v of [9.25,22.68]) {
      roofBox(builder,f,13.25,v,top+3.32,top+5.23,.26,.28,'anthraciteMetal');
      roofBox(builder,f,13.25,v,top+5.23,top+5.30,.37,.38,'anthraciteMetal');
    }
  }
  return false; // Details are attached to the normal industrial roof.
}

// Stavbárov. In registered SRF1 the last 28 m of wall 1 have a white
// pair of recessed shutters, several darker glazed bays with salmon
// surrounds, and short lights overhead. Only the high strip survives
// near u=12. Do not copy the other entrances into the unscanned end.
function stavbarovFront(b,builder,base,dem) {
  const [x,z]=b.p[1], [a,c]=b.p[2];
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const frame={x,z,dx,dz},n=[-dz,0,dx],cells=[];
  const point=(u,y,d)=>[x+dx*u-dz*d,base+y,z+dz*u+dx*d];
  const box=(key,u,w,lo,hi,d,depth,tint)=>roofBox(builder,frame,u,d,
    base+lo,base+hi,w,depth,key,tint);
  const reveal=[.55,.47,.42],peach=[.69,.359,.267];
  const bay=(u,w,top,kind)=>{
    const high=kind==='winGlassModern',gate=kind==='garageWall';
    const l=u-w/2,r=u+w/2;
    const ground=dem.surfaceAt(x+dx*u,z+dz*u)-base;
    const lo=high?4.04:ground-.04;
    const inset=gate?-.37:high?-.16:-.255;
    cells.push({l,r,b:lo,t:top});
    const verts=[[l,lo],[r,lo],[r,top],[l,top]];
    const quad=(key,v1,v2,v3,v4,N,tint)=>builder.addQuad(key,v1,v2,v3,v4,
      [0,0],[1,0],[1,1],[0,1],N,tint);
    for(let j=0;j<4;j++) {
      const p=verts[j],q=verts[(j+1)%4];
      quad('plasterClean',point(...p,0),point(...q,0),point(...q,inset),point(...p,inset),
        [[0,1,0],[-dx,0,-dz],[0,-1,0],[dx,0,dz]][j],reveal);
    }
    quad(kind,...verts.map(v=>point(...v,inset)),n);
    const casing=gate?'trimWhite':'plasterClean';
    for(const s of [-1,1])
      box(casing,u+s*(w/2+.065),.13,lo,top+.128,.024,.065,gate?undefined:peach);
    box(casing,u,w,top,top+.128,.024,.065,gate?undefined:peach);
    if(gate)return;
    const key=high?'anthraciteMetal':'trimWhite';
    for(let j=0;j<=3;j++)box(key,l+.032+j*(w-.064)/3,.064,lo,top,inset+.02,.055);
    for(const y of [lo,top-.063])box(key,u,w,y,y+.063,inset+.02,.055);
    if(!high)box(key,u,w,top-.5,top-.438,inset+.02,.055);
  };
  for(const [u,w] of [[11.86,3.02],[17.95,2.29],[22.56,2.83],[27.58,2.9],[32.94,2.83],[38.65,2.74]])
    bay(u,w,4.96,'winGlassModern');
  bay(17.94,2.21,3.26,'shopGlass');
  bay(22.96,1.91,2.81,'shopGlass');
  bay(27.59,2.73,2.87,'shopGlass');
  bay(32.94,2.82,3.38,'garageWall');
  bay(38.65,2.77,3.38,'garageWall');
  perforatedWall(builder,[x,z],[dx,dz],n,len,base,-3,b.h,cells,[.823,.781,.694]);
  return true;
}

// Two contiguous edges of the street front of Čerenčianska 221/24.
// The SRF1 elevation gives four full rows and a recessed fifth between
// the end wings. Centres are measured along the frontage from its SE end.
// Frame widths, glazing, handrails and paint are visual approximations.
export function renderCityFront42(b,i,builder,base,dem) {
  if(b.i===4313 && i===1 && b.industrialRoof)return stavbarovFront(b,builder,base,dem);
  if(!b.rf?.office42 || (i!==3 && i!==4))return false;
  const [x,z]=b.p[i], [a,c]=b.p[(i+1)%b.p.length];
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const frame={x,z,dx,dz}, n=[-dz,0,dx];
  const start=i===4?len:len+Math.hypot(b.p[4][0]-b.p[0][0],b.p[4][1]-b.p[0][1]);
  const scale=b.h/15.09;
  const pt=(u,h,d)=>[x+dx*u-dz*d,base+scale*h,z+dz*u+dx*d];
  const box=(key,l,r,lo,hi,d,depth,tint)=>roofBox(builder,frame,start-(l+r)*.5,d,
    base+lo*scale,base+hi*scale,r-l,depth,key,tint);
  const quad=(key,p,q,r,s,normal,tint)=>builder.addQuad(key,p,q,r,s,
    [0,0],[1,0],[1,1],[0,1],normal,tint);
  const cells=[];
  const pane=(u,w,lo,hi,upper=false,door=false)=>{
    const l=start-u-w/2,r=l+w;
    if(l<.01 || r>len-.01)return;
    const inset=upper ? .038 : -.15;
    if(!upper){
      cells.push({l,r,b:lo*scale,t:hi*scale});
      const corners=[[l,lo],[r,lo],[r,hi],[l,hi]];
      for (let j=0;j<4;j++) {
        const q=corners[j],t=corners[(j+1)%4];
        const normal=[[0,1,0],[-dx,0,-dz],[0,-1,0],[dx,0,dz]][j];
        quad('plasterClean',pt(...q,0),pt(...t,0),pt(...t,inset),pt(...q,inset),normal,[.6,.6,.58]);
      }
    }
    quad(door?'shopGlass':'winGlassModern',pt(l,lo,inset),pt(r,lo,inset),
      pt(r,hi,inset),pt(l,hi,inset),n);
    for(const k of [-.5,0,.5]){
      const t=u+k*(w-.065);
      box('trimWhite',t-.032,t+.032,lo,hi,inset+.02,.055);
    }
    for(const t of [lo,hi-.065]) box('trimWhite',u-w/2,u+w/2,t,t+.065,inset+.02,.065);
  };
  // Tall casements alternate with shorter lights either side of the
  // paired end balconies. The central stack has a glazed entrance.
  const centres=[3.35,5.17,8.01,10.56,14.16,19.24,21.75,24.51,26.98,32.13,35.68,37.66,41.02,42.92];
  for(let j=0;j<4;j++){
    const mid=3.0+j*3.4;
    for(const [k,u] of centres.entries()){
      if(!j && (k===6 || k===7))continue;
      const small=[1,3,10,12].includes(k);
      pane(u,small ? .96 : 1.15,mid-(small ? .21 : 1.04),mid+1.04);
    }
  }
  const ground=dem.surfaceAt(x+(start-23.12)*dx,z+(start-23.12)*dz)-base;
  pane(23.12,3.98,ground/scale,3.88,false,true);
  for(const u of [10.56,14.16,19.24,21.75,24.51,26.98,32.13,35.68])
    pane(u,1.15,15.09+.83/scale,15.09+2.97/scale,true);
  // Split the masonry on course boundaries so the colour stripes never
  // cover glazing or sit on a second coplanar surface.
  for(const [lo,hi,tint] of [[-3,4.55,[.79,.78,.72]],[4.55,7.83,[.47,.19,.13]],
    [7.83,11.25,[.79,.78,.72]],[11.25,14.64,[.47,.19,.13]],[14.64,15.09,[.79,.78,.72]]]){
    perforatedWall(builder,[x,z],[dx,dz],n,len,base,lo*scale,hi*scale,
      cells.filter(q=>q.b>lo*scale && q.t<hi*scale),tint);
  }
  for(const [l,r] of [[6.05,9.51],[16.65,29.24],[36.55,40.31]]){
    if(start-l>len || start-r<0)continue;
    for(let j=0;j<4;j++) {
      const y=1.59+j*3.4;
      const pieces=j===0 && l===16.65?[[l,20.72],[25.5,r]]:[[l,r]];
      for(const [p,q] of pieces){
        box('anthraciteMetal',p,q,y-.14,y,.57,1.21);
        box('plasterClean',p,q,y+.1,y+.91,1.11,.07,[.42,.51,.53]);
        box('anthraciteMetal',p,q,y+.91,y+1.0,1.11,.085);
        for(const e of [p+.04,q-.04])box('anthraciteMetal',e-.035,e+.035,y,y+.98,1.11,.09);
      }
    }
  }
  return true;
}
