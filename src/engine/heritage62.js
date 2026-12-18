import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Eight registered atlas views, rechecked in SRF1 along their own edges.
// Only the forms of illegible plaques and inscriptions are represented.
const keys=new Set(['2420_11','2420_12','2421_1','2421_3','2421_5','3020_1','3020_3','3020_5']);
const paint=s=>new Color('#'+s).toArray();
const pale=paint('ece3d5'),cream=paint('f4eee5'),sand=paint('c8aa89'),peach=paint('d9a178');
const stone=paint('ab9986'),iron=paint('484044'),lead=paint('827a77'),bronze=paint('684336');

export function renderHeritage62(b,i,builder,base,plan){
  const k=b.i+'_'+i;
  if(!keys.has(k)||b.zbgis||b.f[i]&1)return;
  const f=localFacade47(b,i,builder,base),{L,p,n}=f;
  const y=v=>v*b.h/plan.eave, row=plan.floors[0];
  const box=(l,r,s,t,d,col,back=-.012)=>f.box(l,r,y(s),y(t),back,d,col);
  const strip=(l,r,s,t,d,col)=>f.face(l,r,y(s),y(t),d,col);
  const quad=(points,d,col)=>builder.addQuad('plasterClean',...points.map(([u,h])=>p(u,y(h),d)),
    [0,0],[1,0],[1,1],[0,1],n,col);
  const pipe=x=>{
    box(x-.053,x+.053,.04,plan.eave-.13,.21,lead);
    strip(x-.026,x-.008,.04,plan.eave-.14,.216,pale);
    for(const z of [.62,3.5,plan.eave-.7])box(x-.07,x+.07,z,z+.055,.228,iron,.019);
  };
  const relief=(x,w,s,t,col)=>{
    box(x-w/2,x+w/2,s,t,.087,pale);
    strip(x-w/2+.065,x+w/2-.065,s+.056,t-.056,.094,stone);
    strip(x-w/2+.098,x+w/2-.098,s+.091,t-.091,.103,col);
  };
  const pediment=(x,w,h)=>{
    box(x-w,x+w,h,h+.113,.18,pale);
    const top=h+.48;
    builder.addTri('plasterClean',p(x-w,y(h+.113),.084),p(x+w,y(h+.113),.084),
      p(x,y(top),.084),[0,0],[1,0],[.5,1],n,sand);
    for(const sign of [-1,1]){
      const u=x+sign*w;
      const pts=[[u,h+.108],[x,top],[x,top+.087],[u,h+.195]];
      quad(sign<0?pts:pts.reverse(),.149,cream);
    }
  };

  if(b.i===3020){
    // Bakulínyho 785/14. Dark stone base on all three bays. The central
    // pair has scrollwork and the two side bays have wider triple lights.
    box(.005,L-.005,.01,1.065,.083,stone);
    box(.005,L-.005,1.065,1.156,.116,pale);
    for(const x of [.29,L-.29])box(x-.043,x+.043,1.16,6.03,.044,cream);
    box(.024,L-.024,5.95,6.057,.129,cream);
    for(const {x,w} of row.openings){
      const a=x-w/2,c=x+w/2;
      for(const u of [a-.11,c])box(u,u+.11,2.1,4.49,.074,cream);
      box(a-.18,c+.18,4.42,4.57,.138,pale);
      box(a-.12,c+.12,4.57,4.72,.079,cream);
      box(a-.236,c+.236,4.72,4.8,.182,cream);
      relief(x,w+.24,1.762,2.043,cream);
      if(i!==3){
        for(const u of [a+w/3,c-w/3])box(u-.032,u+.032,3.82,4.383,-.084,cream,-.145);
      }else{
        // Paired curved lintels and a raised central cartouche.
        for(let j=0;j<12;j++){
          const point=m=>[x-.79+.79*m/6,4.8+.35*Math.sin(m*Math.PI/12)**2];
          const [u,h]=point(j),[v,t]=point(j+1);
          quad([[u,h],[v,t],[v,t+.093],[u,h+.093]],.153,pale);
        }
        relief(x,.32,4.89,5.22,cream);
      }
    }
    if(i===1){
      box(.81,1.22,1.42,1.97,.146,bronze);
      strip(.87,1.16,1.83,1.875,.155,iron);
      pipe(L-.155);
    }
    if(i===3){
      box(3.127,3.916,2.85,3.39,.157,bronze);
      strip(3.17,3.875,2.9,3.327,.17,iron);
      box(3.26,3.782,3.5,3.68,.125,stone);
      // Rounded dark plaque with a pale rim between the two openings.
      for(let j=0;j<13;j++){
        const z=4.048+(j-6)*.045,dx=.306*Math.sqrt(1-((j-6)/6.43)**2);
        strip(3.52-dx,3.52+dx,z,z+.045,.089,sand);
        strip(3.52-dx*.81,3.52+dx*.81,z+.009,z+.046,.098,iron);
      }
      box(.875,6.19,5.477,5.599,.057,pale);
    }
    return;
  }

  const brick=b.i===2421;
  box(.008,L-.008,.01,brick?1.16:1.24,.063,brick?stone:sand);
  for(const z of [1.32,2.212,brick?5.32:5.66]){
    box(.004,L-.004,z-.075,z,.126,pale);
    box(.004,L-.004,z,z+.048,.169,brick?cream:stone);
  }
  if(brick){
    // Rusticated field interrupted by the openings and reinforced corners.
    for(let z=1.48;z<6.28;z+=.164){
      let l=.056;
      for(const {x,w} of row.openings){
        const edge=x-w/2-.129;
        if(l<edge)strip(l,edge,z,z+.022,.011,stone);
        l=x+w/2+.129;
      }
      if(l<L-.056)strip(l,L-.056,z,z+.022,.011,stone);
    }
    for(const x of [.24,L-.24])for(let j=0;j<12;j++){
      const d=j%2?.218:.161,h=1.383+j*.402;
      box(x-d,x+d,h,h+.38,.102,pale);
    }
    box(.025,L-.025,5.95,6.34,.056,stone);
    box(.01,L-.01,6.322,6.45,.16,pale);
  }
  for(const o of row.openings){
    const {x,w}=o,sill=o.b??row.bottom,h=row.top;
    for(const a of [x-w/2-.111,x+w/2])box(a,a+.111,sill-.05,h,.083,pale);
    box(x-w/2-.111,x+w/2+.111,h,h+.123,.096,pale);
    if(k==='2420_11'&&x<10)continue;
    relief(x,w+.21,1.47,2.07,brick?sand:peach);
    pediment(x,w/2+.277,h+.123);
    if(brick){
      box(x-.275,x+.275,.57,1.016,.087,iron);
      for(let j=-2;j<=2;j++)strip(x+j*.084-.011,x+j*.084+.011,.6,.999,.105,lead);
      for(const z of [.68,.793,.906])strip(x-.262,x+.262,z,z+.021,.107,pale);
    }
  }
  if(k==='2421_1')pipe(.15);
  if(k==='2420_11')pipe(7.23);
}
