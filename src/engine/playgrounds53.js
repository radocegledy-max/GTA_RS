// v53: detské ihriská, športové plochy a drobný mobiliár doplnené podľa
// Ortofotomozaiky SR 2024 (GKÚ, NLC) a leteckého lidaru (ÚGKK SR, DMP/DMR).
// Poloha, rozmer a farba povrchov sú odmerané z ortofota pre každý objekt
// zvlášť (src/data/playgroundSites53.json). Tvar herných prvkov, ktorý zhora
// nevidno, je bežný katalógový typ – nie je zameraný.
import data from '../data/playgroundSites53.json' with {type:'json'};

const K='plasterClean';
const UP=[0,1,0];
const C={
  sand:[.80,.74,.58],sandDark:[.70,.63,.47],clay:[.73,.42,.27],clayDark:[.62,.34,.21],
  epdmRed:[.55,.20,.15],epdmGreen:[.52,.68,.60],epdmBlue:[.27,.38,.56],epdmGrey:[.62,.62,.63],
  asphalt:[.30,.31,.32],asphaltOld:[.40,.41,.41],concrete:[.62,.62,.60],paving:[.70,.69,.65],
  wood:[.42,.27,.15],woodLight:[.62,.45,.26],woodRed:[.50,.24,.17],steel:[.33,.36,.40],
  red:[.80,.16,.12],orange:[.90,.42,.10],yellow:[.90,.72,.12],green:[.16,.52,.24],blue:[.15,.36,.75],
  white:[.93,.93,.90],dark:[.13,.13,.15],roofDark:[.17,.17,.20],roofBrown:[.45,.27,.20],roofGreen:[.24,.42,.30],
  net:[.10,.11,.12],fenceGreen:[.14,.29,.20],boards:[.88,.88,.86],glass:[.20,.26,.32],
};
const col=c=>Array.isArray(c)?c:(C[c]||C.steel);
const rad=d=>d*Math.PI/180;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]);
const unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};

export function addPlaygrounds53(builder,dem,grid,source=data){
  const quad=(a,b,c,d,n,rgb)=>builder.addQuad(K,a,b,c,d,[0,0],[1,0],[1,1],[0,1],n,rgb);
  const tri=(a,b,c,n,rgb)=>builder.addTri(K,a,b,c,[0,0],[1,0],[.5,1],n,rgb);
  const ground=(x,z)=>dem.heightAt(x,z);

  // Box given by its centre and three half-extent vectors.
  function obox(c,ex,ey,ez,rgb){
    const P=(i,j,k)=>[c[0]+i*ex[0]+j*ey[0]+k*ez[0],c[1]+i*ex[1]+j*ey[1]+k*ez[1],c[2]+i*ex[2]+j*ey[2]+k*ez[2]];
    for(const s of [-1,1]){
      quad(P(s,-1,-1),P(s,1,-1),P(s,1,1),P(s,-1,1),mul(unit(ex),s),rgb);
      quad(P(-1,s,-1),P(1,s,-1),P(1,s,1),P(-1,s,1),mul(unit(ey),s),rgb);
      quad(P(-1,-1,s),P(1,-1,s),P(1,1,s),P(-1,1,s),mul(unit(ez),s),rgb);
    }
  }
  // Strut from a to b with a w × t cross-section.
  function beam(a,b,rgb,w=.1,t=w){
    const d=sub(b,a);if(len(d)<1e-4)return;
    let s=cross(d,UP);if(len(s)<1e-4)s=[1,0,0];s=unit(s);
    const n=unit(cross(s,d));
    obox(mul(add(a,b),.5),mul(d,.5),mul(s,w/2),mul(n,t/2),rgb);
  }
  // Local frame of one item: u along its length, v across, h up.
  function frame(x,z,r=0,lift=0){
    const c=Math.cos(rad(r)),s=Math.sin(rad(r)),y=ground(x,z)+lift;
    const W=(u,v,h=0)=>[x+c*u-s*v,y+h,z+s*u+c*v];
    const box=(u,v,h0,h1,l,w,rgb)=>obox(W(u,v,(h0+h1)/2),[c*l/2,0,s*l/2],[0,(h1-h0)/2,0],[-s*w/2,0,c*w/2],col(rgb));
    const bar=(p,q,rgb,w=.08,t=w)=>beam(W(...p),W(...q),col(rgb),w,t);
    const flat=(pts,h,rgb)=>{
      const P=pts.map(([u,v])=>W(u,v,h));
      for(let i=1;i<P.length-1;i++)tri(P[0],P[i],P[i+1],UP,col(rgb));
    };
    const pyramid=(u,v,h0,h1,r0,n,rgb,turn=0)=>{
      const top=W(u,v,h1);
      for(let i=0;i<n;i++){
        const a=turn+i*2*Math.PI/n,b=turn+(i+1)*2*Math.PI/n;
        const p=W(u+r0*Math.cos(a),v+r0*Math.sin(a),h0),q=W(u+r0*Math.cos(b),v+r0*Math.sin(b),h0);
        const m=unit(cross(sub(q,p),sub(top,p)));
        tri(p,q,top,m[1]<0?mul(m,-1):m,col(rgb));
        tri(p,q,W(u,v,h0),[0,-1,0],col(rgb));
      }
    };
    const prism=(u,v,h0,h1,r0,n,rgb,turn=0,cap=true)=>{
      for(let i=0;i<n;i++){
        const a=turn+i*2*Math.PI/n,b=turn+(i+1)*2*Math.PI/n,m=(a+b)/2;
        const p=[u+r0*Math.cos(a),v+r0*Math.sin(a)],q=[u+r0*Math.cos(b),v+r0*Math.sin(b)];
        const nl=[Math.cos(m),Math.sin(m)],nw=[c*nl[0]-s*nl[1],0,s*nl[0]+c*nl[1]];
        quad(W(...p,h0),W(...q,h0),W(...q,h1),W(...p,h1),nw,col(rgb));
        if(cap)tri(W(...p,h1),W(...q,h1),W(u,v,h1),UP,col(rgb));
      }
    };
    const solid=(l,w)=>grid?.addPolygon?.([[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]].map(([u,v])=>{const p=W(u,v);return [p[0],p[2]];}));
    return {W,box,bar,flat,pyramid,prism,solid,y};
  }

  // ---------- draped surfaces ----------
  function drapeTri(a,b,c,lift,rgb,depth=0){
    const d2=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;
    const ab=d2(a,b),bc=d2(b,c),ca=d2(c,a);
    if(depth<9&&Math.max(ab,bc,ca)>4.5){
      if(bc>=ab&&bc>=ca)[a,b,c]=[b,c,a];else if(ca>=ab)[a,b,c]=[c,a,b];
      const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      drapeTri(a,m,c,lift,rgb,depth+1);drapeTri(m,b,c,lift,rgb,depth+1);return;
    }
    const P=p=>[p[0],ground(p[0],p[1])+lift,p[1]];
    builder.addTri(K,P(a),P(b),P(c),[a[0]/3,a[1]/3],[b[0]/3,b[1]/3],[c[0]/3,c[1]/3],UP,rgb);
  }
  function poly(pts,rgb,lift=.1){
    // Fan from the centroid: every polygon in the data file is star-shaped about it.
    const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    for(let i=0;i<pts.length;i++)drapeTri([cx,cz],pts[i],pts[(i+1)%pts.length],lift,col(rgb));
  }
  const rectPts=(x,z,a,l,w)=>{
    const c=Math.cos(rad(a)),s=Math.sin(rad(a));
    return [[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]].map(([u,v])=>[x+c*u-s*v,z+s*u+c*v]);
  };
  const discPts=(x,z,r,n=20)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]);
  function line(a,b,rgb,w=.1,lift=.125){
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/1.5));
    const nx=-(b[1]-a[1])/L*w/2,nz=(b[0]-a[0])/L*w/2;
    for(let i=0;i<n;i++){
      const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],q=[a[0]+(b[0]-a[0])*(i+1)/n,a[1]+(b[1]-a[1])*(i+1)/n];
      const P=(m,k)=>[m[0]+k*nx,ground(m[0],m[1])+lift,m[1]+k*nz];
      quad(P(p,-1),P(q,-1),P(q,1),P(p,1),UP,col(rgb));
    }
  }
  function fence(pts,h,rgb,closed=true,step=2.5,rails=2){
    const n=closed?pts.length:pts.length-1;
    for(let i=0;i<n;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(L<.3)continue;
      const k=Math.max(1,Math.round(L/step));
      for(let j=0;j<k;j++){
        const p=[a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k],q=[a[0]+(b[0]-a[0])*(j+1)/k,a[1]+(b[1]-a[1])*(j+1)/k];
        const yp=ground(...p),yq=ground(...q);
        beam([p[0],yp,p[1]],[p[0],yp+h,p[1]],col(rgb),.07);
        if(j===k-1&&(!closed||i===n-1))beam([q[0],yq,q[1]],[q[0],yq+h,q[1]],col(rgb),.07);
        for(let r=0;r<rails;r++){
          const t=rails===1?h-.06:h*(.45+.5*r/(rails-1))-.03;
          beam([p[0],yp+t,p[1]],[q[0],yq+t,q[1]],col(rgb),.04,.05);
        }
      }
    }
  }

  // ---------- typical equipment (catalogue shapes, not surveyed) ----------
  const items={
    sandbox(o){
      const f=frame(o.x,o.z,o.r),l=o.l||3,w=o.w||3;
      f.flat([[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]],.2,'sand');
      for(const s of [-1,1]){f.box(0,s*w/2,0,.3,l+.2,.2,o.c||'woodLight');f.box(s*l/2,0,0,.3,.2,w+.2,o.c||'woodLight');}
    },
    swing(o){
      const f=frame(o.x,o.z,o.r),n=o.n||2,L=o.l||n*1.5+.6,h=o.h||2.3,c=o.c||'steel';
      f.bar([-L/2,0,h],[L/2,0,h],c,.1);
      for(const s of [-1,1])for(const t of [-1,1])f.bar([s*L/2,0,h],[s*L/2,t*1.05,0],c,.09);
      for(let i=0;i<n;i++){
        const u=-L/2+.3+(L-.6)*(i+.5)/n;
        for(const d of [-.2,.2])f.bar([u+d,0,h],[u+d,0,.5],'dark',.02);
        f.box(u,0,.46,.5,.46,.2,o.seat||'dark');
      }
    },
    tower(o){
      // Platform tower with a roof, a slide and a ladder.
      const f=frame(o.x,o.z,o.r),p=o.p||1.3,h=o.h||3.1,a=o.a||1.3,wood=o.c||'wood';
      for(const s of [-1,1])for(const t of [-1,1])f.box(s*a/2,t*a/2,0,h-.75,.12,.12,wood);
      f.box(0,0,p-.08,p,a+.1,a+.1,wood);
      for(const t of [-1,1])f.box(0,t*a/2,p+.55,p+.63,a,.06,wood);
      f.box(-a/2,0,p+.55,p+.63,.06,a,wood);
      f.pyramid(0,0,h-.8,h,a*.86,4,o.roof||'roofBrown',Math.PI/4);
      if(o.slide!==false){
        const sc=o.slide||'red',e=a/2+p*1.75;
        f.bar([a/2,0,p],[e,0,.12],sc,.5,.05);
        for(const t of [-1,1])f.bar([a/2,t*.27,p+.14],[e,t*.27,.26],sc,.04,.2);
        f.bar([e,0,.12],[e+.5,0,.1],sc,.5,.05);
      }
      for(const t of [-.25,.25])f.bar([-a/2,t,p],[-a/2-.55,t,0],wood,.06);
      for(let i=1;i<4;i++)f.bar([-a/2-.55*(1-i/4),-.25,p*i/4],[-a/2-.55*(1-i/4),.25,p*i/4],wood,.05);
      if(o.second){
        // Linked second platform (multi-tower set).
        const d=o.second;
        for(const s of [-1,1])for(const t of [-1,1])f.box(d[0]+s*a/2,d[1]+t*a/2,0,h-.75,.12,.12,wood);
        f.box(d[0],d[1],p-.08,p,a+.1,a+.1,wood);
        f.pyramid(d[0],d[1],h-.8,h,a*.86,4,o.roof2||o.roof||'roofBrown',Math.PI/4);
        f.box(d[0]/2,d[1]/2,p-.08,p,Math.abs(d[0])||.9,Math.abs(d[1])||.9,wood);
        if(o.slide2){
          const sgn=Math.sign(d[0])||-1,e=d[0]+sgn*(a/2+p*1.75);
          f.bar([d[0]+sgn*a/2,d[1],p],[e,d[1],.12],o.slide2,.5,.05);
          for(const t of [-1,1])f.bar([d[0]+sgn*a/2,d[1]+t*.27,p+.14],[e,d[1]+t*.27,.26],o.slide2,.04,.2);
        }
      }
      f.solid(a+.3,a+.3);
    },
    slide(o){
      const f=frame(o.x,o.z,o.r),h=o.h||1.5,c=o.c||'red',L=o.l||3;
      f.bar([-L/2,0,h],[L/2,0,.12],c,.5,.05);
      for(const t of [-1,1]){f.bar([-L/2,t*.27,h+.14],[L/2,t*.27,.26],c,.04,.2);f.bar([-L/2,t*.25,h],[-L/2-.6,t*.25,0],'steel',.05);}
      for(let i=1;i<5;i++)f.bar([-L/2-.6*(1-i/5),-.25,h*i/5],[-L/2-.6*(1-i/5),.25,h*i/5],'steel',.04);
    },
    carousel(o){
      const f=frame(o.x,o.z,o.r),r=o.rad||.85;
      f.prism(0,0,.28,.36,r,12,o.c||'blue');
      f.prism(0,0,0,.95,.06,6,'steel');
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3,p=[r*.8*Math.cos(a),r*.8*Math.sin(a)];
        f.bar([p[0],p[1],.36],[p[0],p[1],.9],'steel',.035);f.bar([p[0],p[1],.9],[0,0,.9],'steel',.035);
      }
    },
    disc(o){
      // Low round element seen from above (trampoline, spinner bowl, water feature).
      const f=frame(o.x,o.z,0);f.prism(0,0,0,o.h||.18,o.rad||1,16,o.c||'blue');
    },
    rocker(o){
      const f=frame(o.x,o.z,o.r),c=o.c||'red';
      f.box(0,0,0,.34,.1,.1,'steel');f.box(0,0,.34,.5,.85,.28,c);f.box(.3,0,.5,.82,.07,.3,c);f.bar([.3,-.2,.72],[.3,.2,.72],'steel',.03);
    },
    seesaw(o){
      const f=frame(o.x,o.z,o.r),L=o.l||3;
      f.box(0,0,0,.5,.14,.3,'steel');f.bar([-L/2,0,.32],[L/2,0,.78],o.c||'woodLight',.2,.06);
      for(const s of [-1,1])f.bar([s*(L/2-.35),-.18,.55+s*.2],[s*(L/2-.35),.18,.55+s*.2],'steel',.03);
    },
    climber(o){
      // A-frame with rungs / rope net.
      const f=frame(o.x,o.z,o.r),L=o.l||3,h=o.h||2,c=o.c||'wood',w=o.w||1.1;
      for(const s of [-1,1]){
        f.bar([s*L/2,-w,0],[s*L/2,0,h],c,.1);f.bar([s*L/2,w,0],[s*L/2,0,h],c,.1);
      }
      f.bar([-L/2,0,h],[L/2,0,h],c,.1);
      for(const t of [-1,1])for(let i=1;i<5;i++)f.bar([-L/2,t*w*(1-i/5),h*i/5],[L/2,t*w*(1-i/5),h*i/5],'dark',.03);
      for(let i=1;i<6;i++)for(const t of [-1,1])f.bar([-L/2+L*i/6,t*w,0],[-L/2+L*i/6,0,h],'dark',.025);
    },
    bars(o){
      // Horizontal bar / low exercise frame.
      const f=frame(o.x,o.z,o.r),L=o.l||1.6,h=o.h||1.5,n=o.n||1;
      for(let i=0;i<=n;i++)f.box(-L*n/2+L*i,0,0,h+.1,.09,.09,o.c||'steel');
      f.bar([-L*n/2,0,h],[L*n/2,0,h],o.c||'steel',.04);
    },
    beamRun(o){
      // Low timber balance beams along a measured polyline.
      const h=o.h||.35;
      for(let i=0;i<o.pts.length-1;i++){
        const a=o.pts[i],b=o.pts[i+1],ya=ground(...a),yb=ground(...b);
        beam([a[0],ya+h,a[1]],[b[0],yb+h,b[1]],col(o.c||'wood'),.14,.12);
        beam([a[0],ya,a[1]],[a[0],ya+h,a[1]],col(o.c||'wood'),.12);
        if(i===o.pts.length-2)beam([b[0],yb,b[1]],[b[0],yb+h,b[1]],col(o.c||'wood'),.12);
      }
    },
    bench(o){
      const f=frame(o.x,o.z,o.r),L=o.l||1.8,c=o.c||'woodLight';
      f.box(0,0,.4,.46,L,.42,c);f.box(0,-.2,.6,.85,L,.05,c);
      for(const s of [-1,1])f.box(s*(L/2-.15),0,0,.4,.07,.4,'steel');
    },
    table(o){
      const f=frame(o.x,o.z,o.r),L=o.l||1.8,c=o.c||'woodLight';
      f.box(0,0,.68,.74,L,.75,c);
      for(const t of [-1,1]){f.box(0,t*.7,.4,.45,L,.28,c);for(const s of [-1,1])f.bar([s*(L/2-.2),t*.72,0],[s*(L/2-.2),t*.2,.7],'wood',.06);}
    },
    gazebo(o){
      const f=frame(o.x,o.z,o.r),r=o.rad||2.5,n=o.n||6,h=o.h||2.3;
      for(let i=0;i<n;i++){const a=i*2*Math.PI/n;f.box(r*.92*Math.cos(a),r*.92*Math.sin(a),0,h,.14,.14,o.c||'wood');}
      f.prism(0,0,0,.08,r,n,o.floor||'woodLight');
      f.pyramid(0,0,h,h+(o.rise||1.2),r*1.1,n,o.roof||'roofDark');
      f.solid(r*1.5,r*1.5);
    },
    ship(o){
      // Timber play ship: pointed hull, raised bow and stern decks, mast.
      const f=frame(o.x,o.z,o.r),L=o.l||17,w=o.w||6.8,hull=o.c||'woodRed',deck=o.deck||'sand';
      const half=u=>{const t=(u+L/2)/L;return w/2*Math.min(1,.55+1.6*t)*Math.min(1,Math.sqrt(Math.max(0,(1-t)*3.2)));};
      const st=[-L/2,-L*.36,-L*.2,0,L*.18,L*.3,L*.4,L*.47,L/2];
      for(let i=0;i<st.length-1;i++)for(const s of [-1,1]){
        const a=[st[i],s*half(st[i])],b=[st[i+1],s*half(st[i+1])];
        f.bar([a[0],a[1],.55],[b[0],b[1],.55],hull,.14,1.1);
      }
      f.bar([-L/2,-half(-L/2),.55],[-L/2,half(-L/2),.55],hull,.14,1.1);
      // stern deck with cabin wall, bow deck
      f.flat([[-L/2,-half(-L/2)],[-L*.3,-half(-L*.3)],[-L*.3,half(-L*.3)],[-L/2,half(-L/2)]],1.15,hull);
      f.flat([[L*.22,-half(L*.22)],[L*.4,-half(L*.4)],[L/2,0],[L*.4,half(L*.4)],[L*.22,half(L*.22)]],1.15,hull);
      f.box(-L*.3,0,0,1.9,.12,2*half(-L*.3),'wood');f.box(L*.22,0,0,1.9,.12,2*half(L*.22),'wood');
      f.flat([[-L*.3,-half(-L*.3)],[L*.22,-half(L*.22)],[L*.22,half(L*.22)],[-L*.3,half(-L*.3)]],.04,deck);
      // mast with crow's nest and yard
      f.box(-L*.03,0,0,5.2,.2,.2,'wood');f.prism(-L*.03,0,3.6,4.1,.6,8,'wood');f.bar([-L*.03,-1.6,3.1],[-L*.03,1.6,3.1],'wood',.1);
      f.bar([L/2,0,1.2],[L/2+1.3,0,1.7],'wood',.12);
      // side gangways at the stern and green slides at the bow (visible from above)
      for(const s of [-1,1]){
        f.bar([-L*.36,s*half(-L*.36),1.1],[-L*.36,s*(half(-L*.36)+2),.1],'woodRed',.9,.08);
        f.bar([L*.3,s*half(L*.3),1.1],[L*.3+.6,s*(half(L*.3)+2.2),.12],'green',.5,.05);
      }
      f.solid(L*.9,w*.8);
    },
    boat(o){
      // Small boat-shaped climber.
      const f=frame(o.x,o.z,o.r),L=o.l||3.4,w=o.w||1.5;
      for(const s of [-1,1]){f.bar([-L/2,s*w/2,.35],[L*.2,s*w/2,.35],'woodLight',.08,.7);f.bar([L*.2,s*w/2,.35],[L/2,0,.35],'woodLight',.08,.7);}
      f.bar([-L/2,-w/2,.35],[-L/2,w/2,.35],'woodLight',.08,.7);
      f.flat([[-L/2,-w/2],[L*.2,-w/2],[L/2,0],[L*.2,w/2],[-L/2,w/2]],.3,'woodRed');
      f.box(0,0,0,2.2,.1,.1,'wood');
      if(o.slide)f.bar([-L/2,0,.7],[-L/2-1.8,0,.1],o.slide,.45,.05);
    },
    goal(o){
      const f=frame(o.x,o.z,o.r),w=o.w||5,h=o.h||2,d=o.d||1.2,c=o.c||'white';
      for(const s of [-1,1]){f.bar([0,s*w/2,0],[0,s*w/2,h],c,.08);f.bar([0,s*w/2,h],[-d,s*w/2,0],c,.04);}
      f.bar([0,-w/2,h],[0,w/2,h],c,.08);f.bar([-d,-w/2,0],[-d,w/2,0],c,.04);
    },
    ring(o){
      // Concrete ring of an old sandpit / fire ring.
      const f=frame(o.x,o.z,0),r=o.rad||1,n=12;
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
        f.bar([r*Math.cos(a),r*Math.sin(a),.2],[r*Math.cos(b),r*Math.sin(b),.2],o.c||'concrete',.14,.4);
      }
      if(o.fill)f.prism(0,0,0,.12,r,n,o.fill);
    },
    tube(o){
      const f=frame(o.x,o.z,o.r),L=o.l||2,r=o.rad||.5,n=8;
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
        const p=k=>[k,r*Math.cos(a),r+r*Math.sin(a)],q=k=>[k,r*Math.cos(b),r+r*Math.sin(b)];
        const m=(a+b)/2,cs=Math.cos(rad(o.r||0)),sn=Math.sin(rad(o.r||0));
        quad(f.W(...p(-L/2)),f.W(...p(L/2)),f.W(...q(L/2)),f.W(...q(-L/2)),[-sn*Math.cos(m),Math.sin(m),cs*Math.cos(m)],col(o.c||'concrete'));
      }
    },
    net(o){
      const f=frame(o.x,o.z,o.r),L=o.l||10,h=o.h||1.07;
      for(const s of [-1,1])f.box(s*L/2,0,0,h+.08,.09,.09,o.post||'steel');
      f.box(0,0,h-(o.drop||.9),h,L,.02,'net');f.box(0,0,h-.04,h+.02,L,.035,'white');
    },
    hoop(o){
      const f=frame(o.x,o.z,o.r);
      f.box(0,0,0,3.1,.12,.12,'steel');f.bar([0,0,3],[1,0,3.3],'steel',.09);
      f.box(1,0,2.9,3.95,.05,1.8,'white');f.prism(1.3,0,3.04,3.07,.23,10,'orange',0,false);
    },
    shed(o){
      // Small closed kiosk / playhouse / store with a low roof.
      const f=frame(o.x,o.z,o.r),l=o.l||3,w=o.w||2.5,h=o.h||2.2;
      f.box(0,0,0,h,l,w,o.c||'woodLight');
      if(o.gable){
        const R=col(o.roof||'roofBrown'),e=.25,k=o.rise||.8;
        const a=f.W(-l/2-e,-w/2-e,h),b=f.W(l/2+e,-w/2-e,h),c2=f.W(l/2+e,w/2+e,h),d=f.W(-l/2-e,w/2+e,h),r0=f.W(-l/2-e,0,h+k),r1=f.W(l/2+e,0,h+k);
        const n1=unit(cross(sub(b,a),sub(r0,a))),n2=unit(cross(sub(d,c2),sub(r1,c2)));
        quad(a,b,r1,r0,n1[1]<0?mul(n1,-1):n1,R);quad(c2,d,r0,r1,n2[1]<0?mul(n2,-1):n2,R);
        tri(a,d,r0,unit(sub(a,b)),col(o.c||'woodLight'));tri(b,c2,r1,unit(sub(b,a)),col(o.c||'woodLight'));
      }else f.box(0,0,h,h+.1,l+.3,w+.3,o.roof||'roofDark');
      f.solid(l,w);
    },
    rink(o){
      // Boards of a small hockey rink with rounded ends.
      const f=frame(o.x,o.z,o.r),L=o.l,w=o.w,r=Math.min(o.rad||w/2,w/2),h=o.h||1.1,pts=[];
      for(const [cu,cv,a0] of [[L/2-r,w/2-r,0],[-L/2+r,w/2-r,90],[-L/2+r,-w/2+r,180],[L/2-r,-w/2+r,270]])
        for(let i=0;i<=6;i++){const a=rad(a0+i*15);pts.push([cu+r*Math.cos(a),cv+r*Math.sin(a)]);}
      for(let i=0;i<pts.length;i++){
        const a=pts[i],b=pts[(i+1)%pts.length];
        f.bar([a[0],a[1],h/2],[b[0],b[1],h/2],o.c||'boards',.06,h);
      }
    },
    dispenser(o){
      // Multi-product fuel dispenser on its island (typical shape).
      const f=frame(o.x,o.z,o.r);
      f.box(0,0,0,.14,o.island||4.2,1.15,'concrete');
      f.box(0,0,.14,1.45,1.15,.5,o.c||'white');f.box(0,0,1.45,2.05,1.25,.56,o.top||'red');
      for(const t of [-1,1]){f.box(0,t*.26,.95,1.35,.7,.02,'glass');for(const u of [-.42,.42])f.box(u,t*.3,.5,1.05,.07,.09,'dark');}
      for(const s of [-1,1]){f.box(s*((o.island||4.2)/2-.35),0,.14,1.05,.12,.12,'yellow');}
      f.solid(1.25,.6);
    },
    bin(o){
      const f=frame(o.x,o.z,o.r);f.prism(0,0,0,.85,.24,8,o.c||'dark');
    },
  };

  // ---------- data ----------
  for(const site of source.sites){
    for(const s of site.surfaces||[]){
      const pts=s.poly||(s.rect?rectPts(...s.rect):discPts(...s.disc));
      poly(pts,s.c,s.lift??.1);
      if(s.edge)for(let i=0;i<pts.length;i++)line(pts[i],pts[(i+1)%pts.length],s.edge,.12,(s.lift??.1)+.02);
      if(s.fence)fence(pts,s.fence.h||1,s.fence.c||'wood',true,s.fence.step||2.5,s.fence.rails||2);
    }
    for(const c of site.courts||[]){
      // Rectangular court: [x, z, angle, length, width]
      const [x,z,a,l,w]=c.rect,cs=Math.cos(rad(a)),sn=Math.sin(rad(a));
      const P=(u,v)=>[x+cs*u-sn*v,z+sn*u+cs*v];
      poly(rectPts(x,z,a,l,w),c.c,c.lift??.2);
      const L=(u0,v0,u1,v1,wd=.08)=>line(P(u0,v0),P(u1,v1),c.ink||'white',wd,(c.lift??.2)+.02);
      for(const t of c.tennis||[]){
        // ITF court centred at local (t[0], t[1]), long axis along the court's u (t[2] !== 90) or v.
        const T=t[2]===90?(u,v)=>[t[0]-v,t[1]+u]:(u,v)=>[t[0]+u,t[1]+v];
        const S=(a0,b0,a1,b1)=>L(...T(a0,b0),...T(a1,b1));
        const hl=11.885,hw=5.485,hs=4.115,sv=6.4;
        S(-hl,-hw,hl,-hw);S(-hl,hw,hl,hw);S(-hl,-hw,-hl,hw);S(hl,-hw,hl,hw);
        S(-hl,-hs,hl,-hs);S(-hl,hs,hl,hs);S(-sv,-hs,-sv,hs);S(sv,-hs,sv,hs);S(-sv,0,sv,0);
        const [nu,nv]=T(0,0),p=P(nu,nv);
        items.net({x:p[0],z:p[1],r:a+(t[2]===90?0:90),l:12.8,h:1.07});
      }
      for(const t of c.volley||[]){
        const T=t[2]===90?(u,v)=>[t[0]-v,t[1]+u]:(u,v)=>[t[0]+u,t[1]+v];
        const S=(a0,b0,a1,b1)=>L(...T(a0,b0),...T(a1,b1));
        if(t[3]!==false){S(-9,-4.5,9,-4.5);S(-9,4.5,9,4.5);S(-9,-4.5,-9,4.5);S(9,-4.5,9,4.5);}
        const [nu,nv]=T(0,0),p=P(nu,nv);
        items.net({x:p[0],z:p[1],r:a+(t[2]===90?0:90),l:10,h:2.3,drop:1});
      }
      for(const g of c.lines||[])L(...g);
      if(c.fence){
        const e=c.fence.pad||0;
        fence(rectPts(x,z,a,l+2*e,w+2*e),c.fence.h||3,c.fence.c||'fenceGreen',true,c.fence.step||4,c.fence.rails||3);
      }
    }
    for(const g of site.fences||[])fence(g.pts,g.h||1,g.c||'wood',!!g.closed,g.step||2.5,g.rails||2);
    for(const g of site.lines||[])for(let i=0;i<g.pts.length-1;i++)line(g.pts[i],g.pts[i+1],g.c||'white',g.w||.12,g.lift??.125);
    for(const it of site.items||[])items[it.t]?.(it);
  }
}
