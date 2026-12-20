import {layout} from './facadePlan.js';
import {roofBox} from './rimava.js';
import {Color} from 'three';
import {schoolFace} from './schoolFronts.js';

// K. Mikszátha 268/62. The SRF1 end sections and photo 5138_1 show
// a single pair at each landing. The third pair is in the half gable.
// The shoulders are at 9.4 m, the long eaves at 7.72. The opposite end
// has a separate canopy and five more openings in the SRF1 section.
const plaster=new Color('#d5ccbd').toArray();
const rise=1.69, inset=rise/3.24/2;
const mix=(p,q,t)=>p.map((a,j)=>a+(q[j]-a)*t);

// Pass 32. The two landings each have a pair of tall lights.
// The entrance canopy falls by 0.34 m over two metres. Match its
// clearance to the game pavement rather than the lower scan datum.
function office(b,i,builder,base,dem){
  const A=b.p[i],B=b.p[i+1],len=Math.hypot(B[0]-A[0],B[1]-A[1]);
  const dx=(B[0]-A[0])/len,dz=(B[1]-A[1])/len;
  const ground=u=>dem.surfaceAt(A[0]+u*dx,A[1]+u*dz)-base;
  const front=i===0;
  const cells=layout(b,i,len,ground,front,front).map(q=>({
    x:(q.l+q.r)/2,w:q.r-q.l,b:q.b,t:q.t,type:'light',depth:q.r-q.l<1?.39:.28
  }));
  if(front)cells.push({x:11.2,w:1.55,b:0,t:2.25,type:'door'});
  const color=new Color(front?'#e7dce0':'#cbc5c0').toArray();
  if(!schoolFace(b,b.i+'_'+i,builder,base,dem,null,A,B,{cells,bands:[],color}))return false;
  if(!front)return true;
  const roof=(l,r,s,t,d,depth,k)=>roofBox(builder,{x:A[0],z:A[1],dx,dz},(l+r)/2,d,
    base+s,base+t,r-l,depth,k);
  for(const [l,r] of [[0,10.11],[12.29,len]]){
    roof(l,r,6.43,6.67,.074,.185,'trimWhite');
    roof(l,r,7.48,7.66,.25,.52,'anthraciteMetal');
  }
  const at=(u,y,v)=>[A[0]+u*dx-v*dz,base+y,A[1]+u*dz+v*dx];
  const n=[-dz,0,dx],up=[0,1,0];
  const quad=(k,a,c,d,e,N,tint)=>builder.addQuad(k,a,c,d,e,[0,0],[1,0],[1,1],[0,1],N,tint,true);
  const canopy=(l,r,s,t,d)=>{
    const a=at(l,s,0),b=at(r,s,0),c=at(r,t,d),e=at(l,t,d);
    const A=at(l,s-.103,0),B=at(r,s-.103,0),C=at(r,t-.103,d),E=at(l,t-.103,d);
    quad('anthraciteMetal',a,b,c,e,up);
    quad('trimWhite',A,B,C,E,[0,-1,0]);
    quad('anthraciteMetal',E,C,c,e,n);
    quad('anthraciteMetal',a,e,E,A,[-dx,0,-dz]);
    quad('anthraciteMetal',b,c,C,B,[dx,0,dz]);
  };
  canopy(9.78,12.79,2.44,2.1,2.02);
  // The missing rooflight pair lines up with a small arched opening
  // under the projecting peak. Trim widths and the rear join are fitted.
  const peak=11.2;
  const point=(u,y,v)=>at(peak+u,y,v);
  const side=(a,c,y,h,v,k,tint)=>quad(k,point(a,y,v),point(c,y,v),point(c,h,v),point(a,h,v),n,tint);
  side(-1.09,1.09,6.36,6.68,.22,'plasterClean',plaster);
  quad('plasterClean',point(-1.09,6.36,.22),point(1.09,6.36,.22),
    point(1.09,6.36,-.01),point(-1.09,6.36,-.01),[0,-1,0],plaster);
  side(-.8,.8,6.68,7.05,.07,'winGlassModern');
  for(const sign of [-1,1]){
    const sn=[sign*dx,0,sign*dz];
    side(sign*.8,sign*1.09,6.68,7.05,.22,'plasterClean',plaster);
    quad('plasterClean',point(sign*1.09,6.36,.22),point(sign*1.09,7.53,.22),
      point(sign*1.09,7.53,-.01),point(sign*1.09,6.36,-.01),sn,plaster);
    quad('plasterClean',point(sign*.8,6.68,.07),point(sign*.8,7.05,.07),
      point(sign*.8,7.05,.22),point(sign*.8,6.68,.22),sn.map(q=>-q),plaster);
    const x=sign*1.09;
    side(sign*.8,x,7.05,7.53,.22,'plasterClean',plaster);
    quad('anthraciteMetal',point(0,8.44,.47),point(x,7.62,.47),
      point(x,7.62,-1.7),point(0,8.44,-1.7),up);
    quad('anthraciteMetal',point(0,8.44,.47),point(x,7.62,.47),
      point(x,7.52,.47),point(0,8.34,.47),n);
    quad('trimWhite',point(0,8.34,.47),point(x,7.52,.47),
      point(x,7.52,.22),point(0,8.34,.22),[0,-1,0]);
    builder.addTri('plasterClean',point(sign*.8,7.53,.22),point(x,7.53,.22),
      point(sign*.8,7.75,.22),[0,0],[1,0],[0,1],n,plaster);
  }
  roof(10.32,12.08,6.61,6.68,.16,.34,'trimWhite');
  for(let j=0;j<20;j++){
    const u=-.8+j*.08,v=u+.08;
    const arc=x=>7.05+.68*Math.sqrt(Math.max(0,1-x*x/.64));
    const top=x=>8.34-Math.abs(x)*.82/1.09;
    builder.addTri('winGlassModern',point(0,7.05,.07),point(v,arc(v),.07),point(u,arc(u),.07),
      [.5,0],[(v+.8)/1.6,(arc(v)-7.05)/.68],[(u+.8)/1.6,(arc(u)-7.05)/.68],n);
    quad('trimWhite',point(u,arc(u),.07),point(v,arc(v),.07),
      point(v,arc(v),.22),point(u,arc(u),.22),[u*dx,-1,u*dz]);
    quad('plasterClean',point(u,arc(u),.22),point(v,arc(v),.22),
      point(v,top(v),.22),point(u,top(u),.22),n,plaster);
  }
  return true;
}

// K. Mikszátha 62. The narrow cluster on the left end of 5138_1 is
// the roof access ladder in the photograph. Pass 32 resolves the rails
// and their guard over U .34–1.2, V .05–.94, Y 2.4–7.8. The pitches
// of the rungs and hoops are estimates. Stop where the ladder meets
// the sloping verge. The guard starts above passenger car clearance.
function ladder5138(builder,base,[x,z],dx,dz,grid){
  const at=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
  const frame={x,z,dx,dz};
  const metal=(u,d,b,t,w,h)=>roofBox(builder,frame,u,d,base+b,base+t,w,h,'anthraciteMetal');
  for(const u of [.51,1.05]){
    metal(u,.26,2.38,8.05,.043,.039);
    for(const y of [2.67,4.23,5.79,7.35,7.92])metal(u,.13,y,y+.036,.044,.288);
  }
  for(let j=0;j<20;j++)metal(.78,.26,2.43+j*.29,2.463+j*.29,.55,.033);
  const hoop=Array.from({length:9},(_,j)=>{
    const a=j*Math.PI/8;
    return [.78+.43*Math.cos(a),.48+.43*Math.sin(a)];
  });
  for(const j of [0,2,4,6,8])metal(...hoop[j],2.72,7.84,.022,.023);
  for(let j=0;j<7;j++){
    const y=2.72+j*.846;
    for(const u of [.35,1.21]){
      metal(u,.366,y,y+.035,.027,.26);
      metal(u<.5?.43:1.13,.26,y,y+.035,.181,.028);
    }
    for(let k=1;k<hoop.length;k++){
      const A=at(...hoop[k-1]),B=at(...hoop[k]),a=B[0]-A[0],c=B[1]-A[1],w=Math.hypot(a,c);
      const rib={x:A[0],z:A[1],dx:a/w,dz:c/w};
      roofBox(builder,rib,w/2,0,base+y,base+y+.034,w+.005,.022,'anthraciteMetal');
    }
  }
  // Two small dark square vents above the middle pair of windows.
  for(const u of [5.96,7.28])metal(u,.011,6.06,6.26,.207,.04);
  grid?.addPolygon([at(.475,.018),at(.475,.298),at(1.085,.298),at(1.085,.018)]);
}

export function renderCivicEnd56(b,i,builder,base,dem,grid){
  if(b.i!==5138||b.p.length!==4||b.rf?.m!=='mansard')return false;
  if(i===0||i===2)return office(b,i,builder,base,dem);
  if(i!==1&&i!==3)return false;
  const A=b.p[i],B=b.p[(i+1)%4];
  const L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dz=(B[1]-A[1])/L;
  const key=b.i+'_'+i;
  const side=(a,c,left)=>{
    if(i===1)schoolFace(b,key,builder,base,dem,null,a,c,{cells:[],color:plaster,bands:[],omitFascia:true});
    const p=([x,z],h=0)=>[x,base+b.h+h,z];
    builder.addTri('plasterClean',p(a),p(c),p(left?c:a,rise),[0,0],[1,0],[left?1:0,1],[-dz,0,dx],plaster);
  };
  const a=mix(A,B,inset),c=mix(B,A,inset);
  if(i===3){
    // There is an 11.5 m gap to 5130. The blue strip crosses both
    // plaster and glass in the colour samples and has no depth step.
    // Use the recesses in run 32. Two span the hip shoulder joints,
    // so the lower wall must be cut as a single face, corner to corner.
    const bay=(x,w,b,t,depth)=>({x,w,b,t,depth,type:'light',rail:[]});
    const cells=[bay(3.04,2.36,1.35,2.71,.12),bay(9.95,2.36,1.35,2.71,.17),
      bay(3.04,2.36,4.46,5.84,.17),bay(6.54,1.39,4.46,5.84,.17),
      bay(9.95,2.36,4.46,5.84,.15)];
    if(!schoolFace(b,key,builder,base,dem,null,A,B,{cells,color:plaster,bands:[],omitFascia:true}))return false;
    // At ground level the central panel has no measurable recess
    // behind the adjoining wall. Do not infer a second doorway.
    const [x,z]=A,frame={x,z,dx,dz};
    const at=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    roofBox(builder,frame,6.44,.74,base+2.86,base+3.03,3.54,1.5,'anthraciteMetal');
    grid?.addCeiling?.([at(4.67,0),at(4.67,1.49),at(8.21,1.49),at(8.21,0)],base+2.86);
  }
  const high=[[b.h+.13,b.h+1.31]];
  // The three pairs at this end are slightly off-centre. The dark
  // band at 2.9–3.3 m has no depth change, unlike the actual glass.
  const rows=i===1?[[1.78,2.67],[4.92,5.87],[7.64,8.79]]:high;
  const cells=rows.flatMap(([low,t])=>[-.45,.45].map(d=>({
    x:(i===1?6.56:L*.5)-L*inset+d,w:.65,b:low,t,type:'light'
  })));
  if(!schoolFace({...b,h:b.h+rise},key,builder,base,dem,null,a,c,{color:plaster,bands:[],cells,bottom:i===3?b.h:-3}))return false;
  side(A,a,true);
  side(c,B,false);
  if(i===1)ladder5138(builder,base,A,dx,dz,grid);
  return true;
}

export function renderCivicHip56(b,builder,eave,pitch){
  if(b.i!==5138||b.p.length!==4||b.rf?.m!=='mansard')return false;
  const [a,c,d,e]=b.p.map(([x,z])=>[x,eave,z]);
  const shoulder=(a,c)=>{
    const p=mix(a,c,inset);
    p[1]+=rise;
    return p;
  };
  const u=shoulder(c,d),v=shoulder(d,c),s=shoulder(a,e),t=shoulder(e,a);
  const end=mix(u,v,.5),start=mix(s,t,.5);
  const h=mix(end,start,.142),k=mix(start,end,.142);
  h[1]=k[1]=eave+3.24;
  pitch(u,v,h);
  pitch(t,s,k);
  for(const [l,r,x,y,f,g] of [[c,a,u,s,h,k],[d,e,v,t,h,k]]){
    pitch(l,r,y);pitch(l,y,x);
    pitch(x,y,g);pitch(x,g,f);
  }
  // GKÚ ortho. Four pairs over the door side and five over the back.
  // Position along each slope is estimated between eaves and hip break.
  for(const [l,r,x,y,count] of [[c,a,u,s,4],[d,e,v,t,5]]){
    const L=Math.hypot(l[0]-r[0],l[2]-r[2]);
    const n=[l[0]-x[0],0,l[2]-x[2]];
    const W=Math.hypot(...n);
    n[1]=W*W/rise;
    const norm=Math.hypot(...n);
    const axis=n.map(z=>z/norm);
    const pane=(m,w,d,key,off)=>{
      const p=(u,v)=>{
        const q=mix(mix(l,r,u/L),mix(x,y,u/L),v/W);
        return q.map((z,j)=>z+axis[j]*off);
      };
      builder.addQuad(key,p(m-w,1.56-d),p(m+w,1.56-d),p(m+w,1.56+d),p(m-w,1.56+d),
        [0,0],[1,0],[1,1],[0,1],axis);
    };
    for(const mid of [3.05,6.61,10.22,13.83,17.42]){
      if(count===4&&mid===10.22)continue;
      for(const m of [mid-.42,mid+.42]){
        pane(m,.329,.557,'anthraciteMetal',.046);
        pane(m,.273,.496,'winGlassModern',.066);
      }
    }
  }
  return true;
}
