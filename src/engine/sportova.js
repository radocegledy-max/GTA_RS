// Pizzeria Drak · 4709, Športová / Jánošíkova. OSM identifies the use.
// GKÚ orthophoto gives the linked hips, both canopies and three flues.
// SRF1 measures the front glazing, white terrace cover and timber band.
// The two passes differ in altitude, so use heights above adjacent pavement
// (3.1 m in the front pass). The rear apertures and lettering are estimates.
const eave=3.56;
const xy=(u,v)=>[-624.2-.6671*u+.745*v,113.3+.745*u+.6671*v];
const walls=[[0,0],[1.3,0],[1.3,-3.65],[17.95,-3.65],[17.95,12],
  [8,12],[8,17.9],[-2.15,17.9],[-2.15,13.55],[0,13.55]];
const cream=[.855,.761,.609],timber=[.31,.127,.056],vinous=[.337,.026,.037];
const dark=[.052,.07,.092],silver=[.42,.49,.53],slate=[.095,.138,.178];
const white=[.95,.944,.892],stone=[.19,.176,.162],up=[0,1,0];
const plaster='plasterClean';
const glyphs={
  P:['0006','0636','3645','4544','4433','3303'],I:['2620','1636','1030'],
  Z:['0646','4600','0040'],E:['0006','0646','0333','0040'],
  R:['0006','0636','3645','4544','4433','3303','2340'],A:['0004','0426','2644','4440','0242'],
  D:['0006','0626','2644','4442','4220','2000'],K:['0006','0346','0340']
};

export function prepareSportova(b){
  b.c='commercial';
  b.use='commerceAndServices';
  b.w=plaster;
  b.r='roofSlate';
  b.h=eave;
  b.l=1;
  b.rf={m:'flat'};
  delete b.surveyRidge;
  delete b.rise;
  b.calibrated=false;
  b.estimate={source:'peak',h:eave};
  // Keep the glazed front inside both the collision grid and the map.
  b.p=walls.map(p=>xy(...p));
}

export function renderSportova(b,builder){
  const at=([u,v,h])=>{
    const [x,z]=xy(u,v);
    return [x,b.yg+.14+(h>0?h*b.h/eave:h),z];
  };
  const n=(u,v)=>[-.6671*u+.745*v,0,.745*u+.6671*v];
  function face(p,N,color,key=plaster){
    const uv=p.map(([u,v,h])=>[(u+v)/3,h/3]);
    builder.addQuad(key,...p.map(at),...uv,N,color,true);
  }
  function top(p,tint){
    for(let i=1;i<p.length-1;i++){
      const pts=[p[0],p[i],p[i+1]];
      builder.addTri(plaster,...pts.map(at),...pts.map(([u,v])=>[u/4,v/4]),up,tint,true);
    }
  }
  function block(x,z,xx,zz,bot,cap,color){
    for(const [a,c,k] of [[x,xx,-1],[xx,x,1]]){
      const [d,f]=k===-1?[z,zz]:[zz,z];
      face([[a,d,bot],[c,d,bot],[c,d,cap],[a,d,cap]],n(0,k),color);
      face([[a,d,bot],[a,f,bot],[a,f,cap],[a,d,cap]],n(k,0),color);
    }
    const p=[[x,z],[xx,z],[xx,zz],[x,zz]];
    top(p.map(q=>[...q,cap]),color);
    face(p.map(q=>[...q,bot]),[0,-1,0],color);
  }
  function sign(mid,z,h,step){
    const name='PIZZERIA DRAK';
    for(let i=0;i<name.length;i++)for(const seg of glyphs[name[i]]||[]){
      const [a,c,d,e]=[...seg].map(Number);
      const len=Math.hypot(d-a,e-c);
      const x=mid+step*(6*(i-name.length/2)+1);
      const point=(u,y,s)=>[x+step*(u+s*(e-c)/len),z,h+step*(y-s*(d-a)/len)];
      face([point(a,c,-.4),point(a,c,.4),point(d,e,.4),point(d,e,-.4)],n(0,-1),white);
    }
  }
  function facade([x,z],[xx,zz],i){
    const L=Math.hypot(xx-x,zz-z),u=(xx-x)/L,v=(zz-z)/L;
    const point=(l,y,d)=>[x+l*u+d*v,z+l*v-d*u,y];
    const pane=(l,r,s,h,d,c,k)=>face([point(l,s,d),point(r,s,d),point(r,h,d),point(l,h,d)],n(v,-u),c,k);
    pane(0,L,-2,.34,0,stone);
    const cap=i===1||i===2?3.11:eave;
    pane(0,L,.34,cap,0,cream);
    if(i!==1&&i!==2)pane(0,L,eave-.23,eave,.06,dark);
    function glazing(l,r,s,h,count,door=false){
      pane(l,r,s,h,.035,null,'shopGlass');
      for(let j=0;j<=count;j++){
        const a=l+(r-l)*j/count;
        pane(a-.05,a+.05,s,h,.094,timber);
      }
      for(const y of [s,h-.32,h])pane(l-.045,r+.045,y-.045,y+.045,.101,timber);
      if(door){
        for(const m of [-1,1]){
          const a=(l+r)/2+.122*m;
          pane(a-.019,a+.019,.91,1.43,.143,silver);
        }
      }else pane(l-.089,r+.089,s-.104,s,.123,stone);
    }
    if(i===2){
      pane(0,L,.32,1.04,.02,timber);
      glazing(.14,9.87,.93,2.77,6);
      glazing(10.21,12.36,.06,2.77,2,true);
      glazing(12.61,L-.18,.49,2.77,3);
      for(const m of [.08,3.37,6.63,10.03,12.49,L-.08])
        block(x+m-.089,z-.162,x+m+.089,z+.07,-.85,3.04,timber);
    }else if(i===9){
      pane(3.55,9.86,.34,2.94,.014,vinous);
      glazing(4.1,7.92,.52,2.8,3);
      glazing(8.06,9.81,.06,2.8,2,true);
      glazing(10.22,12.98,.59,2.8,2);
    }else if(i===1||i===8)glazing(.21,L-.22,.94,2.74,2);
    else if(i===3){
      glazing(.24,3.69,.67,2.76,2);
      glazing(5.62,8.5,1.06,2.69,2);
      glazing(10.61,12.05,.08,2.52,1,true);
    }else if(i===4||i===6){
      glazing(1.02,3.45,1.19,2.62,2);
      glazing(6.31,8.64,1.19,2.62,2);
    }else if(i===5||i===7)glazing(.52,L-.51,.8,2.82,3);
  }
  walls.forEach((p,i)=>facade(p,walls[(i+1)%walls.length],i));
  // The main eaves rise above the lower glazed extension.
  face([[0,0,3.11],[18,0,3.11],[18,0,eave],[0,0,eave]],n(0,-1),cream);
  // Shallow white terrace roof, red fascia and a timber side entrance.
  block(1.05,-4.05,18.15,-.19,3.03,3.21,white);
  block(1.05,-4.064,18.15,-3.79,2.9,3.04,dark);
  block(4.41,-4.17,11.67,-3.92,2.68,3.42,vinous);
  sign(8.04,-4.192,2.817,.079);
  block(-2.01,2.86,.14,10.16,2.92,3.09,dark);
  block(-.68,3.62,.02,5.63,-.9,.036,stone);
  block(-.97,3.62,-.68,5.63,-.9,-.122,stone);
  for(const z of [3.04,9.91])block(-1.9,z,-1.7,z+.19,-.85,2.93,vinous);
  // A rear canopy abuts the valley, leaving the service lane open.
  block(8,12,17.4,20.23,2.97,3.14,white);
  for(const x of [8.14,17.11])block(x,19.87,x+.14,20,-.85,2.97,dark);
  const a=[-.72,-.66,eave],c=[18.72,-.66,eave],d=[18.72,12.6,eave],
    f=[8.64,12.6,eave],g=[8.64,18.65,eave],j=[-2.83,18.65,eave],
    k=[-2.83,12.97,eave],l=[-.72,12.97,eave];
  const q=[12.01,6,6.19],r=[5.55,6,6.19],s=[3.35,8.12,6.19],
    t=[3.35,14.62,6.19],u=[1.54,16.24,5.25],v=[-.37,16.24,5.25];
  for(const p of [[a,c,q,r],[c,d,q],[d,f,r,q],[f,s,r],[f,g,t,s],[g,u,t],
    [g,j,v,u],[j,k,v],[k,l,u,v],[l,t,u],[l,s,t],[l,a,s],[a,r,s]])top(p,slate);
  // Raised seams stop at the two front hips, without crossing valleys.
  for(let x=-.12;x<18.7;x+=.48){
    const t=Math.min(1,(x-a[0])/(r[0]-a[0]),(c[0]-x)/(c[0]-q[0]));
    const y=eave+(q[2]-eave)*t,z=a[1]+(q[1]-a[1])*t;
    top([[x-.013,a[1],eave+.013],[x+.013,a[1],eave+.013],[x+.013,z,y+.013],[x-.013,z,y+.013]],dark);
  }
  const rim=[a,c,d,f,g,j,k,l];
  rim.forEach(([x,z],i)=>{
    const [xx,zz]=rim[(i+1)%rim.length];
    face([[x,z,eave-.16],[xx,zz,eave-.16],[xx,zz,eave],[x,z,eave]],n(zz-z,x-xx),dark);
    const u=Math.sign(zz-z),v=Math.sign(x-xx),h=eave-.16;
    face([[x,z,h],[xx,zz,h],[xx-u,zz-v,h],[x-u,z-v,h]],[0,-1,0],dark);
  });
  for(const [x,z,h] of [[15.26,2.56,5.53],[11.52,6.78,6.72],[12.35,9.1,5.85]]){
    block(x-.15,z-.15,x+.15,z+.15,eave,h,silver);
    block(x-.23,z-.23,x+.23,z+.23,h,h+.079,dark);
  }
  return true;
}
