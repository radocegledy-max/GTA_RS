// Tomašovská, cadastral outline 852473_455/6.C. Distinct from the
// adjoining red roof on 455/3. No dedication inferred from appearance.
// Registered SRF1 cross-sections, checked against crops 1874_0 and 1874_1.
const EAVE=9.30, FINIAL=15.02;
export function prepareTower1874(models){
  const b=models.find(m=>m.i===1874);
  if(!b || b.p?.length!==4)return;
  b.c='historic';
  b.w='churchPlaster';
  b.x='#e5d7b6';
  b.r='darkSpireMetal';
  b.h=EAVE;
  b.rise=FINIAL-EAVE;
  b.surveyRidge=FINIAL;
  b.estimate={source:'scan',h:EAVE};
  b.rf={m:'spire'};
  b.tower1874=true;
}

export function renderTower1874(b,builder){
  if(!b.tower1874 || b.i!==1874)return false;
  const base=b.yg+.14, scale=b.h/EAVE;
  const [x,z]=b.p.reduce(([a,c],[u,v])=>[a+u/4,c+v/4],[0,0]);
  const dx=b.p[0][0]-b.p[1][0], dz=b.p[0][1]-b.p[1][1];
  const len=Math.hypot(dx,dz), tx=dx/len, tz=dz/len;
  const normal=(u,v)=>[tx*u-tz*v,0,tz*u+tx*v];
  function pt(u,v,h){
    const y=h<0?h:h<=EAVE?h*scale:b.h+h-EAVE;
    return [x+tx*u-tz*v,base+y,z+tz*u+tx*v];
  }
  const up=[0,1,0], down=[0,-1,0];
  const wall='churchPlaster',trim='churchWhite',lead='darkSpireMetal', iron='anthraciteMetal';
  const dist=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2])/2;
  function quad(k,a,c,d,e,n){
    const w=dist(a,c),h=dist(a,e);
    builder.addQuad(k,a,c,d,e,[0,0],[w,0],[w,h],[0,h],n,null,true);
  }
  const tri=(k,a,c,d,n)=>builder.addTri(k,a,c,d,[0,0],[dist(a,c),0],[0,dist(a,d)],n,null,true);
  // Faces follow the source indices. Side 1 is the recessed street portal.
  // The neighbouring roof physically abuts face 3 up to ~6.6 m.
  for(const [side,[a,c]] of [[-1,0],[0,1],[1,0],[0,-1]].entries()){
    const n=normal(-c,a), t=normal(a,c), back=t.map(k=>-k);
    const pos=(u,h,d)=>pt(a*u-c*d,c*u+a*d,h);
    function plate(k,l,r,lo,hi,d){
      quad(k,pos(l,lo,d),pos(r,lo,d),pos(r,hi,d),pos(l,hi,d),n);
    }
    function block(k,l,r,lo,hi,d,e){
      plate(k,l,r,lo,hi,e);
      for(const u of [l,r])quad(k,pos(u,lo,d),pos(u,lo,e),pos(u,hi,e),pos(u,hi,d),u===l?back:t);
      for(const h of [lo,hi])quad(k,pos(l,h,d),pos(r,h,d),pos(r,h,e),pos(l,h,e),h===lo?down:up);
    }
    // Continuous stepped casing. Heights come from the three changes
    // of section; small offsets make the white reveals catch sunlight.
    const levels=[
      [-1,2.06,'plinthArch'],[.36,2.06,'plinthArch'],[.43,2.01,wall],
      [3.05,2.01,trim],[3.1,2.10,trim],[3.19,2.10,wall],[3.24,2.18,trim],
      [3.34,2.18,trim],[3.47,1.88,wall],[5.66,1.88,trim],[5.74,2.01,trim],
      [5.82,2.01,wall],[5.88,2.11,trim],[5.98,2.11,trim],[6.1,1.85,wall],
      [6.25,1.77,wall],[8.49,1.77,trim],[8.58,1.88,trim],[8.69,1.88,wall],
      [8.78,1.98,trim],[8.86,1.98,trim],[9.04,2.17,trim],[9.15,2.17,lead],
      [9.18,2.29,lead],[9.30,2.29,lead]
    ];
    for(let i=1;i<levels.length;i++){
      const [h,d,k]=levels[i-1],[y,r]=levels[i];
      quad(k,pos(-d,h,d),pos(d,h,d),pos(r,y,r),pos(-r,y,r),n);
    }
    // Corner pilasters and simple stepped capitals.
    for(const [lo,hi,d,w] of [[.42,3.05,2.01,.44],[3.45,5.67,1.88,.37],[6.1,8.5,1.77,.31]]){
      if(side===3 && lo<6)continue;
      for(const sign of [-1,1]){
        const u=(d-w*.5-.07)*sign;
        block(trim,u-w/2,u+w/2,lo,hi,d-.02,d+.068);
        for(const y of [lo+.11,hi-.22,hi-.10]){
          block(trim,u-w*.55,u+w*.55,y,y+.075,d-.01,d+.115);
        }
      }
    }
    function arch(d,lo,spring,r,slats){
      const glass='winFrameDark';
      plate(glass,-r,r,lo,spring,d+.012);
      for(const sign of [-1,1]){
        const u=(r+.051)*sign;
        block(trim,u-.055,u+.055,lo,spring,d,d+.096);
      }
      const arc=(angle,radius,depth)=>pos(Math.cos(angle)*radius,spring+Math.sin(angle)*radius,depth);
      for(let j=0;j<12;j++){
        const f=j*Math.PI/12,g=(j+1)*Math.PI/12;
        tri(glass,pos(0,spring,d+.012),arc(f,r,d+.012),arc(g,r,d+.012),n);
        quad(trim,arc(f,r,d+.096),arc(g,r,d+.096),arc(g,r+.105,d+.096),arc(f,r+.105,d+.096),n);
        for(const radius of [r,r+.105]){
          const cos=Math.cos((f+g)/2),sin=Math.sin((f+g)/2);
          const outward=[t[0]*cos,sin,t[2]*cos].map(k=>radius===r?-k:k);
          quad(trim,arc(f,radius,d+.01),arc(g,radius,d+.01),arc(g,radius,d+.096),arc(f,radius,d+.096),outward);
        }
      }
      block(trim,-r-.165,r+.165,lo-.11,lo,d,d+.17);
      if(slats){
        for(let y=lo+.025;y<spring+r-.06;y+=.115){
          const width=Math.sqrt(r*r-Math.max(0,y+.06-spring)**2);
          quad(iron,pos(-width,y,d+.066),pos(width,y,d+.066),
            pos(width,y+.068,d+.019),pos(-width,y+.068,d+.019),n);
        }
      }
    }
    if(side!==3)arch(1.88,4.14,4.83,.245,false);
    arch(1.77,7.28,8.03,.39,true);
    if(side===1 || side===2){
      const depth=2.01;
      plate(side===1?'plinthArch':'winFrameDark',-.56,.56,.27,2.08,depth+.019);
      for(const s of [-1,1])block(trim,.61*s-.056,.61*s+.056,.3,2.11,depth,depth+.103);
      block(trim,-.75,.75,2.07,2.17,depth,depth+.16);
      if(side===1){
        // 1874_1 is a closed blind recess under a shallow pointed hood.
        for(const s of [-1,1]){
          const p=pos(0,2.65,2.115),q=pos(.64*s,2.17,2.115);
          quad(trim,p,q,pos(.73*s,2.17,2.115),pos(0,2.75,2.115),n);
          quad(iron,pos(0,2.75,2.01),pos(.73*s,2.17,2.01),pos(.73*s,2.17,2.14),pos(0,2.75,2.14),up);
        }
      }
    }else if(side===0){
      tri(iron,pos(-.46,2.02,2.032),pos(.46,2.02,2.032),pos(0,2.61,2.032),n);
      block(trim,-.52,.52,1.94,2.02,2.01,2.105);
    }
  }

  // At y=9.3 m the square flashing is 4.58 m across. Above it the
  // returns are radial. Use the measured median radii at each bend.
  const profile=[
    [EAVE,2.29,true],[9.52,1.89,true],[9.74,1.51,true],[9.96,1.35],
    [10.18,1.18],[10.40,1.21],[10.62,1.19],[10.84,1.11],[11.06,.99],
    [11.28,.75],[11.50,.64],[11.72,.64],[11.94,.64],[12.16,.5],
    [12.38,.38],[12.6,.36],[12.82,.29],[13.04,.22],[13.48,.15],
    [13.62,.056],[14.12,.056],
  ];
  function point(angle,[h,r,square]){
    const a=Math.cos(angle),c=Math.sin(angle);
    const radius=r/(square?Math.max(Math.abs(a),Math.abs(c)):1);
    return pt(a*radius,c*radius,h);
  }
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12,c=(j+1)*Math.PI/12;
    const n=normal(Math.cos((a+c)/2),Math.sin((a+c)/2));
    for(let i=1;i<profile.length;i++){
      const lo=profile[i-1],hi=profile[i];
      quad(lead,point(a,lo),point(c,lo),point(c,hi),point(a,hi),n);
    }
  }
  // Returns on the end staff are thin along the v axis and flare only
  // at 14.36–14.58 m. Keep their planar outline, without inventing an
  // inscription or connecting the finial to overhead cables.
  const outline=[[0,FINIAL],[.32,14.78],[.62,14.47],[.31,14.17],[0,14.02],[-.31,14.17],[-.62,14.47],[-.32,14.78]];
  for(let i=0;i<outline.length;i++){
    const [u,h]=outline[i],[v,k]=outline[(i+1)%outline.length];
    for(const s of [-1,1])tri(iron,pt(0,.085*s,14.47),pt(u,0,h),pt(v,0,k),normal(0,s));
  }
  return true;
}
