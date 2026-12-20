// I. Hatvaniho 4126/15. Metric offsets in the local façade frames.
// Pass 36 supplies the deck, tables and equipment. Two light summer
// shades appear in the GKÚ/NLC HRES orthomosaic only. Their heights,
// chair pattern, grille detail and the planting are estimates.
const charcoal=[.062,.065,.073],cream=[.81,.805,.727],white=[.72,.744,.785];
const steel=[.235,.244,.25],slate=[.115,.115,.118],soil=[.09,.063,.048];

function disc(f,u,h,d,r,color){
  const pt=a=>f.p(u+r*Math.cos(a),h+r*Math.sin(a),d);
  for(let i=0;i<16;i++){
    f.builder.addTri('plasterClean',f.p(u,h,d),pt(i*Math.PI/8),pt((i+1)*Math.PI/8),
      [.5,.5],[1,1],[0,1],f.n,color);
  }
}

// The five housings are behind the fascia, not on the roof. The
// leftmost long unit has two dark centres. Keep the deck below clear.
export function cooling4502(f){
  for(const [a,b,y,t,centres] of [
    [11.43,13.07,3.46,4.14,[11.76,12.41]],
    [17.67,18.86,3.11,4.01,[18.06]],
    [20.73,21.98,3.13,4.08,[21.12]],
    [22.10,23.20,3.13,4.08,[22.54]],
    [23.38,24.45,3.11,3.87,[23.78]]
  ]){
    const r=(t-y)*.34,h=(y+t)/2;
    f.box(a,b,y,t,-1.80,-1.20,white);
    for(const s of [a+.1,b-.1]){
      f.box(s-.038,s+.038,y-.053,y,-1.956,-1.17,steel);
      f.box(s-.038,s+.038,y-.052,t,-1.96,-1.895,steel);
    }
    for(const u of centres){
      disc(f,u,h,-1.184,r+.025,steel);
      disc(f,u,h,-1.17,r,charcoal);
      for(let i=-3;i<=3;i++){
        const dy=i*r*.25,w=Math.sqrt(r*r-dy*dy);
        f.face(u-w,u+w,h+dy-.009,h+dy+.009,-1.158,steel);
      }
    }
  }
}

export function sides4502(f,i,grid){
  const {face,box}=f;
  face(0,f.L,-3,.51,.008,[.131,.061,.057]);
  if(i===1){
    // Pairs of white circles against a faded red rectangle.
    face(5.41,8.35,2.93,4.18,.012,[.46,.163,.157]);
    for(const u of [6.17,7.59]){
      disc(f,u,3.84,.022,.346,white);
      disc(f,u,3.84,.032,.078,charcoal);
    }
    for(const u of [4.34,9.13]){
      face(u-.86,u+.86,3.54,4.33,.018,white);
      face(u-.81,u+.81,2.35,2.71,.018,white);
      for(const s of [-1,1])face(u+s*.64-.193,u+s*.64+.193,2.71,3.54,.018,white);
    }
  }else if(i===5){
    face(13.71,19.65,3.25,4.16,.012,white);
    face(13.71,19.65,2.56,2.67,.012,white);
    for(const [a,b] of [[13.71,15.15],[15.83,16.89],[17.57,18.22],[18.90,19.65]]){
      face(a,b,2.67,3.25,.012,white);
    }
    box(19.77,20.64,-.26,1.27,.012,.39,[.63,.213,.041]);
    box(19.74,20.67,1.27,1.34,.005,.42,charcoal);
    grid?.addOrientedBox?.(...f.at(20.205,.21),.465,.21,Math.atan2(-f.c,f.a));
  }
}

export function terrace4502(f,grid){
  const {box,at,p,builder}=f;
  // The sign over the entrance is dark, raised by 9 cm. The wording
  // is unreadable, so only reproduce the extent of the dark fields.
  box(10.49,11.63,4.24,4.61,.004,.09,slate);
  box(10.52,10.87,4.61,4.91,.004,.09,slate);
  // A 22 cm step above the adjoining footway. No barrier across the
  // door at U=11.5 or across the middle of the terrace.
  // Pavement at the entrance and under the outer row of planters.
  // Taper its outer edge toward the adjoining apron.
  const floor=.515;
  f.face(.08,18.79,-.23,.295,.002,steel);
  f.slab(.08,18.79,.295,.002,4.76,[0,1,0],undefined,'sidewalk');
  builder.addQuad('sidewalk',p(.08,.295,4.76),p(18.79,.295,4.76),p(18.79,.185,6.42),p(.08,.185,6.42),
    [0,4.758/3],[18.71/3,4.758/3],[18.71/3,6.418/3],[0,6.418/3],[0,1,0]);
  f.face(.08,18.79,-.23,.185,6.42,steel);
  for(const [u,s] of [[.08,-1],[18.79,1]]){
    f.side(u,-.23,.295,.002,4.76,s,steel);
    builder.addQuad('plasterClean',p(u,-.23,4.76),p(u,-.23,6.42),p(u,.185,6.42),p(u,.295,4.76),
      [0,0],[1,0],[1,.3],[0,.3],[s*f.a,0,s*f.c],steel);
  }
  box(12.37,18.78,-.18,floor-.06,.011,4.48,[.081,.213,.157]);
  box(12.36,18.79,floor-.06,floor,.01,4.48,[.305,.31,.272]);
  function solid(u,v,w,d){
    grid?.addOrientedBox?.(...at(u,v),w,d,Math.atan2(-f.c,f.a));
  }
  for(const u of [12.87,14.75,16.32,18.02]){
    const v=u===18.02?4.36:4.47;
    box(u-.47,u+.47,.24,1.013,v-.18,v+.18,slate);
    box(u-.49,u+.49,1.013,1.056,v-.20,v+.20,charcoal);
    box(u-.441,u+.441,1.056,1.066,v-.16,v+.16,soil);
    solid(u,v,.49,.20);
    const tall=u===12.87||u===16.32;
    for(let i=0;i<3;i++){
      const c=u+(i-1)*.27,top=tall?1.39:1.16;
      for(let j=0;j<3;j++){
        const a=i*.43+j*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
        const point=(k,h)=>p(c+k*dx,h,v+k*dz);
        const normal=[-f.c*dx-f.a*dz,0,f.a*dx-f.c*dz];
        builder.addQuad('treeLeafCard',point(-.19,1.055),point(.19,1.055),
          point(.15,top),point(-.15,top),[0,0],[1,0],[1,1],[0,1],normal,[.39,.51,.226]);
      }
    }
  }

  for(const [u,v] of [[13.95,.62],[16.92,.76],[13.93,2.79],[16.98,2.81]]){
    box(u-.23,u+.23,floor,.56,v-.23,v+.23,slate);
    box(u-.045,u+.045,.56,1.21,v-.045,v+.045,charcoal);
    box(u-.405,u+.405,1.21,1.28,v-.394,v+.394,[.457,.426,.383]);
    for(const sign of [-1,1]){
      const x=u+sign*.655;
      for(const du of [-.186,.186])for(const dv of [-.185,.185]){
        box(x+du-.019,x+du+.019,floor,.938,v+dv-.019,v+dv+.019,charcoal);
      }
      box(x-.22,x+.22,.938,.977,v-.223,v+.223,steel);
      box(x+sign*.204-.018,x+sign*.204+.018,.977,1.303,v-.221,v+.221,slate);
    }
    solid(u,v,.875,.394);
  }

  for(const [u,v,a,b] of [[13.56,1.33,1.435,1.035],[17.08,1.26,1.395,.97]]){
    box(u-.031,u+.031,floor,3.21,v-.031,v+.031,steel);
    solid(u,v,.036,.036);
    const tip=p(u,3.19,v),point=(j,h)=>p(u+a*Math.cos(j*Math.PI/4),h,v+b*Math.sin(j*Math.PI/4));
    for(let j=0;j<8;j++){
      const A=point(j,2.79),B=point(j+1,2.79);
      const n=[B[2]-A[2],0,A[0]-B[0]],length=Math.hypot(n[0],n[2]);
      builder.addTri('plasterClean',tip,A,B,[.5,1],[0,0],[1,0],[0,1,0],cream,true);
      builder.addTri('plasterClean',tip,B,A,[.5,1],[1,0],[0,0],[0,-1,0],white,true);
      builder.addQuad('plasterClean',A,B,point(j+1,2.72),point(j,2.72),
        [0,0],[1,0],[1,.1],[0,.1],n.map(t=>t/length),cream);
    }
  }
}
