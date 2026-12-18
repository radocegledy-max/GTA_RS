import earcut from 'earcut';

// [X, Z, axis X, axis Z, eave, peak, vertices]. Local SRF1 sections
// over the unchanged ancillary INSPIRE BU plans. These are geometric
// estimates, not replacements for the measured register attributes.
const sections={
  5706:[203.452,127.678,.47362827,-.88072485,1.867,3.43,4],
  5713:[-691.346,-626.775,.65432017,-.75621764,1.737,3.77,6],
  5835:[157.496,532.824,.89075853,.45447690,4.02,6.64,4]
};

export function prepareYardSections54(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.c!=='garage'||b.use!=='ancillary'||!b.zbgis||b.p.length!==s[6]||b.ho?.length)continue;
    b.h=s[4];
    b.surveyRidge=s[5];
    b.rise=s[5]-b.h;
    b.rf={m:'shed'};
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.yardSection54=true;
    if(b.i===5835)b.r='roofTerra';
  }
}

// Cut both sides at exactly the same vertex so the projected areas
// still sum to the original cadastral polygon, even at the angled end.
function partition(ring,offset){
  const halves=[[],[]];
  for(const [i,p] of ring.entries()){
    const q=ring[(i+1)%ring.length],a=offset(p),c=offset(q);
    halves[Number(a>0)].push(p);
    if(a*c<0){
      const f=a/(a-c),m=p.map((t,j)=>t+(q[j]-t)*f);
      halves[0].push(m);halves[1].push(m);
    }
  }
  return halves;
}

export function renderYardSections54(b,top,builder,key,rgb){
  if(!b.yardSection54)return false;
  const [x,z,dx,dz]=sections[b.i];
  const u=([a,c])=>(a-x)*dx+(c-z)*dz;
  const v=([a,c])=>(a-x)*dz-(c-z)*dx;
  const xyz=([a,c],h)=>[a,top+(h-b.h),c];
  const uv=p=>[u(p)/3,v(p)/3];
  function sheet(ring,height,skip=()=>false,material=key){
    const lift=p=>xyz(p,height(p));
    const idx=earcut(ring.flat());
    for(let i=0;i<idx.length;i+=3){
      const tri=idx.slice(i,i+3).map(n=>ring[n]);
      builder.addTri(material,...tri.map(lift),...tri.map(uv),[0,1,0],material===key?rgb:null,true);
    }
    for(const [i,p] of ring.entries()){
      const q=ring[(i+1)%ring.length];
      if(skip(p,q))continue;
      const A=xyz(p,b.h),B=xyz(q,b.h),C=lift(q),D=lift(p);
      const tx=q[0]-p[0],tz=q[1]-p[1],L=Math.hypot(tx,tz);
      const n=[-tz/L,0,tx/L],uvC=[L/4,(C[1]-top)/4];
      if(C[1]>top+1e-6)builder.addTri('plasterClean',A,B,C,[0,0],[L/4,0],uvC,n);
      if(D[1]>top+1e-6)builder.addTri('plasterClean',A,C,D,[0,0],uvC,[0,(D[1]-top)/4],n);
    }
  }
  const along=f=>(p,q)=>Math.abs(f(p))+Math.abs(f(q))<1e-5;
  if(b.i===5713){
    // The thin boundary wall continues beyond the covered span. Both
    // traces fall toward the NW at .178–.187 m/m. Anchor the roof to
    // the lower pass and its adjacent gate ground, not the upper echo.
    const [tail,mid]=partition(b.p,p=>u(p)+8.08);
    const [deck,head]=partition(mid,p=>u(p)-7.47);
    sheet(tail,()=>b.h+.08,along(p=>u(p)+8.08));
    sheet(head,()=>b.h+.08,along(p=>u(p)-7.47));
    sheet(deck,p=>Math.min(b.surveyRidge,3.46-.18*v(p)));
  }else if(b.i===5706){
    // Only the SW pitch is visible below the trees. The return is an
    // estimate that closes at the opposite eave.
    const split=p=>.462*u(p)-.064*v(p)+.436;
    const [near,far]=partition(b.p,split);
    sheet(near,p=>Math.max(b.h+.08,b.surveyRidge+split(p)),along(split));
    sheet(far,p=>Math.abs(split(p))<1e-5?b.surveyRidge:b.h+.08,along(split));
  }else{
    // Kúpeľná. White end cap, then red tiles. Across the clear tile
    // run the crest lies at v=-1.44 and the drip edge reaches v=-4.28,
    // beyond the cadastral wall. Keep the apron below the overhang open.
    const [end,main]=partition(b.p,p=>u(p)+3.03);
    const split=p=>v(p)+1.44;
    const [near,far]=partition(main,split);
    sheet(end,()=>b.h+.08,along(p=>u(p)+3.03),'roofFlatWhite');
    const fall=p=>b.surveyRidge+.78*split(p);
    sheet(near,fall,along(split));
    sheet(far,p=>b.surveyRidge-.73*split(p),along(split));
    const [a,c]=near.filter(p=>v(p)<-2).sort((a,c)=>u(a)-u(c));
    const out=p=>[p[0]+(-4.28-v(p))*dz,p[1]-(-4.28-v(p))*dx];
    const e=out(a),f=out(c);
    const lift=p=>xyz(p,fall(p));
    for(const tri of [[a,c,f],[a,f,e]]){
      const pts=tri.map(lift);
      builder.addTri(key,...pts,...tri.map(uv),[0,1,0],rgb,true);
      builder.addTri('roofSoffit',...pts.map(([x,y,z])=>[x,y-.045,z]),...tri.map(uv),[0,-1,0]);
    }
    const band=(p,q,n)=>{
      const A=lift(p),B=lift(q),low=([x,y,z])=>[x,y-.045,z];
      builder.addQuad('anthraciteMetal',low(A),low(B),B,A,[0,0],[1,0],[1,1],[0,1],n);
    };
    band(a,e,[-dx,0,-dz]);band(e,f,[-dz,0,dx]);band(f,c,[dx,0,dz]);
  }
  return true;
}
