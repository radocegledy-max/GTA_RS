// #6328. Three groups in the GKÚ/NLC aerial. The visible roof is
// wider than the BU west wing. Register its two slopes to the existing
// eaves and keep the two bright rectangles near the centre in map space.
export function isBanks121(b){
  return b.i===6328&&b.west==='bu/A03C6A89-49DB-410D-9261-1AC53F502119'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===13&&b.p.length===13&&
    b.p[0][0]===-2423.62&&b.p[12][1]===-527.45;
}

export function banks121(builder,v,faces,key,rgb,slope){
  const [x,y,z]=v[0],dx=v[12][0]-x,dz=v[12][2]-z;
  const span=Math.hypot(dx,dz),tx=dx/span,tz=dz/span;
  const depth=([s,,t])=>(s-x)*tz-(t-z)*tx;
  const west=(s,t)=>[x+(s-2)*span*tx/144+(180-t)*depth(v[1])*tz/180,
    y,z+(s-2)*span*tz/144-(180-t)*depth(v[1])*tx/180];
  const high=v[20][1],h=high-y;
  v[20]=west(98,79);
  v[21]=west(149.5,79);
  v[20][1]=v[21][1]=high;

  // Perpendicular distance to each eave determines the slope. The
  // centre plane links directly to the wing without the two false hips.
  function plane(i,j,k){
    const [a,,c]=v[i],dx=v[j][0]-a,dz=v[j][2]-c;
    const run=([s,,t])=>(s-a)*dz-(t-c)*dx;
    const g=h/run(v[k]),n=[-dz*g,1,dx*g];
    return {normal:n.map(w=>w/Math.hypot(...n)),height:p=>y+g*run(p)};
  }
  const end=plane(0,1,20),south=plane(0,12,20),centre=plane(12,11,21);
  v[15][1]=centre.height(v[15]);
  for(const face of [faces[0],faces[1],[2,3,21],[3,4,18,19,23,15,21],
    ...faces.slice(4,11),[11,12,21,15],[12,0,20,21]]){
    slope(builder,key,face.map(k=>v[k]),rgb);
  }
  const local=(s,t)=>[-2437+(58+s*Math.cos(.174)-t*Math.sin(.174))/12,
    y,-545+(62+s*Math.sin(.174)+t*Math.cos(.174))/12];
  const field=(part,l,r,t,d,col)=>{
    const at=(s,t,h)=>{
      const p=part===centre?local(s,t):west(s,t);
      p[1]=part.height(p)+h;
      return p;
    };
    for(const [g,h,c] of [[.06,.035,[.31,.36,.41]],[.78,.055,col]]){
      builder.addQuad('plasterClean',at(l+g,t+g,h),at(r-g,t+g,h),at(r-g,d-g,h),at(l+g,d-g,h),
        [0,0],[.16,0],[.16,.19],[0,.19],part.normal,c,true);
    }
  };
  for(let i=0;i<3;i++)field(end,50.2,65.3,72+i*12.8,84.8+i*12.8,[.075,.107,.136]);
  for(let i=0;i<2;i++)field(south,115.5,139.5,91.5+i*13.4,104.9+i*13.4,[.153,.228,.404]);
  for(let i=0;i<2;i++)field(centre,176.8+i*9.5,186.3+i*9.5,122.4,136.2,[.81,.94,.98]);
}
