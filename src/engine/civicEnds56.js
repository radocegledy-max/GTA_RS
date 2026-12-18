import {Color} from 'three';
import {schoolFace} from './schoolFronts.js';

// K. Mikszátha 268/62. The SRF1 end sections and photo 5138_1 show
// a single pair at each landing. The third pair is in the half gable.
// The shoulders are at 9.4 m, the long eaves at 7.72. The unseen lower
// levels of the other end are left blank where the next wing abuts it.
const plaster=new Color('#d5ccbd').toArray();
const rise=1.69, inset=rise/3.24/2;
const mix=(p,q,t)=>p.map((a,j)=>a+(q[j]-a)*t);

export function renderCivicEnd56(b,i,builder,base,dem){
  if(b.i!==5138||b.p.length!==4||b.rf?.m!=='mansard'||(i!==1&&i!==3))return false;
  const A=b.p[i],B=b.p[(i+1)%4];
  const L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dz=(B[1]-A[1])/L;
  const key=b.i+'_'+i;
  const side=(a,c,left)=>{
    schoolFace(b,key,builder,base,dem,null,a,c,{cells:[],color:plaster,bands:[],omitFascia:true});
    const p=([x,z],h=0)=>[x,base+b.h+h,z];
    builder.addTri('plasterClean',p(a),p(c),p(left?c:a,rise),[0,0],[1,0],[left?1:0,1],[-dz,0,dx],plaster);
  };
  const a=mix(A,B,inset),c=mix(B,A,inset);
  const high=[[b.h+.13,b.h+1.31]];
  const rows=i===1?[[1.92,3.05],[5.16,6.23],...high]:high;
  const cells=rows.flatMap(([low,t])=>[-.45,.45].map(d=>({
    x:L*(.5-inset)+d,w:.65,b:low,t,type:'light'
  })));
  if(!schoolFace({...b,h:b.h+rise},key,builder,base,dem,null,a,c,{color:plaster,bands:[],cells}))return false;
  side(A,a,true);
  side(c,B,false);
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
