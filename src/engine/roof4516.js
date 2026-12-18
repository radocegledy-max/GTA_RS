import earcut from 'earcut';

// Svätoplukova 389/9. Four JTSK03 airborne strips, sampled in the local
// frame (u along p4->p3, v towards the courtyard). Relative to yg+.14:
// 5,575 points on the main deck, 1,822 on the return, 271 on its upper
// plant room and 134 on the projecting entrance. Keep the 16 original
// plan vertices for collision, selection, party walls and the editor.
const eave=11.49;
const peak=13.95;

export function prepareRoof4516(models){
  for(const b of models){
    if(b.i!==4516||b.p?.length!==16||b.zbgis||b.square||b.ho?.length)continue;
    b.office4516=true;
    b.h=eave;
    b.rf={m:'flat'};
    b.surveyRidge=peak;
    b.rise=2.46;
    b.calibrated=false;
    b.estimate={source:'scan',h:eave};
  }
}

export function renderRoof4516(b,builder,yTop,pitchTriangle,wallRgb){
  if(!b.office4516||b.i!==4516)return false;
  const p=b.p,base=yTop-b.h,scale=b.h/eave;
  const y=h=>base+h*scale;
  const [ox,oz]=p[4], length=Math.hypot(p[3][0]-ox,p[3][1]-oz);
  const tx=(p[3][0]-ox)/length,tz=(p[3][1]-oz)/length;
  const world=(u,v)=>[ox+tx*u-tz*v,oz+tz*u+tx*v];
  const U=([x,z])=>(x-ox)*tx+(z-oz)*tz;
  const V=([x,z])=>(z-oz)*tx-(x-ox)*tz;
  const coord=([x,z],h)=>[x,y(h),z];
  const atV=(a,c,v)=>a.map((x,j)=>x+(c[j]-x)*(v-V(a))/(V(c)-V(a)));
  const left=atV(p[7],p[8],12.39),right=atV(p[14],p[15],12.39);
  const main=[p[4],p[5],p[6],p[7],left,right,p[15],p[0],p[3]];
  const wing=[left,...p.slice(8,15),right];
  const porch=p.slice(0,4);
  const rectangle=(l,r,n,f)=>[world(l,n),world(l,f),world(r,f),world(r,n)];
  const plant=rectangle(20.32,23.54,8.04,12.13);
  const vent=rectangle(21.33,24.02,25.52,26.8);
  const plaster='plasterClean',metal='anthraciteMetal',trim='trimWhite';
  const up=[0,1,0];
  const quad=(key,a,c,d,e,n,color,w,h)=>builder.addQuad(key,a,c,d,e,
    [0,0],[w/4,0],[w/4,h/4],[0,h/4],n,color,true);
  // Sill lines repeat at the same axes in four courses. The lidar
  // resolves broad openings but not individual panes or joinery.
  function wall(a,c,top,axes=[],low=-2.7,sills=[1.25,3.88,6.64,9.43],door=false){
    const L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L,n=[-uz,0,ux];
    const point=(u,h,d=0)=>[a[0]+u*ux-d*uz,y(h),a[1]+u*uz+d*ux];
    const face=(l,r,h,t,d=0,key=plaster,tint=key===plaster?wallRgb:undefined)=>{
      if(r<=l||t<=h)return;
      quad(key,point(l,h,d),point(r,h,d),point(r,t,d),point(l,t,d),n,tint,r-l,t-h);
    };
    if(low<0){
      const cut=door?.1:.43;
      face(0,L,low,cut,0,'plinthArch');
      low=cut;
    }
    let previous=0;
    for(const [x,w] of axes){
      const l=x-w*.5,r=x+w*.5;
      if(l<previous||r>L-.06)continue;
      face(previous,l,low,top);
      let h=low;
      for(const s of sills){
        const t=s+(door?2.36:1.55);
        if(s<h||t>top-.04)continue;
        face(l,r,h,s);
        face(l,r,s,t,-.145,door?'glassCurtain':'winGlassModern');
        for(const q of [l,r]){
          const sign=q===l?1:-1;
          quad(plaster,point(q,s),point(q,t),point(q,t,-.16),point(q,s,-.16),
            [ux*sign,0,uz*sign],wallRgb,.16,t-s);
          face(q-.042,q+.042,s-.035,t+.035,.012,trim);
        }
        for(const q of [s,t]){
          quad(trim,point(l,q,-.16),point(r,q,-.16),point(r,q,.08),point(l,q,.08),
            q===s?up:[0,-1,0],undefined,w,.24);
          face(l,r,q-.045,q+.045,.014,trim);
        }
        if(door){
          for(const j of [-1,0,1])face(x+j*.8-.036,x+j*.8+.036,s,t,-.115,metal);
          face(l,r,t-.33,t-.27,-.11,metal);
          for(const q of [x-.09,x+.09])face(q-.015,q+.015,s+.79,s+1.23,-.071,trim);
        }else{
          for(const j of [-1,1])face(x+j*w/6-.028,x+j*w/6+.028,s,t,-.106,trim);
        }
        h=t;
      }
      face(l,r,h,top);
      previous=r;
    }
    face(previous,L,low,top);
  }
  wall(p[3],p[4],eave,[16.35,12.82,9.18,5.63,2.1].map(x=>[U(p[3])-x,2.42]));
  wall(p[0],p[3],eave,[[2.17,2.4]],2.95);
  wall(p[15],p[0],eave,[[1.83,2.4]]);
  wall(p[4],p[5],eave);
  wall(p[5],p[6],eave);
  wall(p[6],p[7],eave,[1.78,5.36,8.97,12.56,16.15].map(x=>[x,2.32]));
  wall(p[7],left,eave);
  wall(left,right,eave,[],7.84);
  wall(right,p[15],eave,[1.96,5.97,9.97].map(x=>[x,2.48]));
  wall(p[0],p[1],2.79);
  wall(p[1],p[2],2.79,[[2.2,3.5]],-2.7,[.1],true);
  wall(p[2],p[3],2.79);
  for(let j=0;j<wing.length-1;j++){
    const a=wing[j],c=wing[j+1];
    // The party walls and enclosed service bays have no traced axes.
    const windows=a===p[12] ? [2.4,6.54,10.68].map(x=>[x,2.68]) : [];
    wall(a,c,7.77,windows,-2.7,[3.55]);
  }

  // Split all caps along the actual height breaks. Each roof room has
  // a matching hole in the lower plate. Reuse the normal roof tint/UVs.
  function cap(ring,bottom,height,holes=[],hidden=-1){
    const points=ring.concat(...holes);
    let offset=ring.length;
    const starts=holes.map(hole=>{const i=offset;offset+=hole.length;return i;});
    const indices=earcut(points.flat(),starts);
    const top=points.map(q=>coord(q,height(q)));
    for(let i=0;i<indices.length;i+=3)
      pitchTriangle(top[indices[i]],top[indices[i+1]],top[indices[i+2]]);
    for(let i=0;i<ring.length;i++){
      if(i===hidden)continue;
      const j=(i+1)%ring.length;
      const a=ring[i],c=ring[j],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
      const n=[(a[1]-c[1])/L,0,(c[0]-a[0])/L];
      const lower=q=>coord(q,height(q)-.092);
      quad(plaster,coord(a,bottom(a)),coord(c,bottom(c)),lower(c),lower(a),n,wallRgb,L,height(a)-bottom(a));
      quad(metal,lower(a),lower(c),top[j],top[i],n,undefined,L,.092);
    }
  }
  const mainTop=q=>12.09+.0113*U(q)-.0353*V(q);
  const wingTop=q=>8.654-.0177*U(q)-.01*V(q);
  cap(main,()=>eave,mainTop,[plant]);
  cap(wing,()=>7.77,wingTop,[vent],wing.length-1);
  cap(porch,()=>2.79,()=>2.95,[],3);
  cap(plant,mainTop,q=>peak-.103*(V(q)-8.04));
  cap(vent,wingTop,()=>12.24);
  return true;
}
