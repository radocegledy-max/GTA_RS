import earcut from 'earcut';

// Two independent traces in zapad4 and west11. Fitted front slopes
// .288/.287 and .356/.355. Rise is relative to each local wall foot,
// never to the averaged DEM. The ridge breaks follow GKÚ/NLC HRES.
// The back pitch is inferred from the ridge and the rear footprint.
const u=([x,z])=>.8*(x+1679.1)+.6*(z+357.6);
const profiles={
  3943:{count:5,ridge:4.5,h:4.26,pitch:.288},
  3995:{count:4,ridge:5.25,h:1.26,pitch:.356}
};

export function prepareBlueHalls53(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s||b.c!=='industrial'||b.west||b.square||b.ho?.length||b.p.length!==s.count)continue;
    const span=b.p.map(u),front=Math.max(...span),back=Math.min(...span);
    if(Math.abs(front-15.6)>.3||Math.abs(back-(b.i===3943?-1.74:0))>.3)continue;
    b.h=s.h;
    b.rise=+((front-s.ridge)*s.pitch).toFixed(2);
    b.surveyRidge=+(b.h+b.rise).toFixed(2);
    b.rf={m:'flat'};
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.r='roofFlatWhite';
    b.hallFinish53={key:b.r,rgb:[.235,.47,.74]};
    b.blueHall53=true;
    // The survey resolves three low openings on the unobstructed
    // part of face 4. Trees screen the remainder of this elevation.
    if(b.i===3943)b.blueHallBays53={4:[[6.12,7.44],[8.49,9.54],[10.13,11.1]].map(
      ([l,r])=>({l,r,b:1.47,t:2.46,kind:'window',source:'survey'}))};
  }
}

export function renderBlueHalls53(b,builder,top,key,rgb){
  if(!b.blueHall53)return false;
  const {ridge}=profiles[b.i],span=b.p.map(u);
  const back=Math.min(...span),front=Math.max(...span);
  const rear=b.rise/(ridge-back),street=b.rise/(front-ridge);
  const xyz=(p,y)=>[p[0],y,p[1]];
  const lift=p=>xyz(p,top+Math.max(0,Math.min((u(p)-back)*rear,(front-u(p))*street)));
  const uv=([x,z])=>[x/4,z/4];
  const sides=[[],[]];
  function close(a,c){
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz),n=[-dz/L,0,dx/L];
    const A=xyz(a,top),C=xyz(c,top),D=lift(c),E=lift(a);
    const uvA=[0,0],uvD=[L/4,(D[1]-top)/4];
    if(D[1]>top+.00001)builder.addTri('plasterClean',A,C,D,uvA,[L/4,0],uvD,n);
    if(E[1]>top+.00001)builder.addTri('plasterClean',A,D,E,uvA,uvD,[0,(E[1]-top)/4],n);
  }
  for(const [i,p] of b.p.entries()){
    const q=b.p[(i+1)%b.p.length];
    const a=Number(u(p)>ridge),c=Number(u(q)>ridge);
    // The short hall abuts the taller gable along its entire north side.
    const shared=b.i===3995&&i===1;
    sides[a].push(p);
    if(a===c){if(!shared)close(p,q);continue;}
    const t=(ridge-u(p))/(u(q)-u(p)),m=p.map((v,j)=>v+(q[j]-v)*t);
    sides[a].push(m);sides[c].push(m);
    if(!shared){close(p,m);close(m,q);}
  }
  for(const [i,ring] of sides.entries()){
    const idx=earcut(ring.flat()),d=i?street:-rear,k=Math.hypot(1,d);
    for(let j=0;j<idx.length;j+=3){
      const tri=idx.slice(j,j+3).map(n=>ring[n]);
      builder.addTri(key,...tri.map(lift),...tri.map(uv),[.8*d/k,1/k,.6*d/k],rgb,true);
    }
  }
  return true;
}
