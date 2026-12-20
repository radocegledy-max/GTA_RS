import {Color} from 'three';

// Sobôtka #6387. GKÚ/NLC HRES and RS_Sobotka_Ortho agree on an
// uninterrupted transverse ridge. The front roof extends further
// in the middle. Preserve the measured wall plan and estimated peak.
export function isGable109(b){
  return b.i===6387&&b.west==='bu/C1B2627C-42AD-439E-BCE7-162163394F0C'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===8&&b.p.length===8&&
    b.p[0][0]===-2307.78&&b.p[4][1]===-487.94&&b.rf.e[6][0]===-2308.44;
}

export function gable109(b,builder,top,rise,key,rgb,slope){
  const [a,c,d,e,se,ne,nw,sw]=b.rf.e;
  const length=Math.hypot(ne[0]-nw[0],ne[1]-nw[1]);
  const tx=(ne[0]-nw[0])/length,tz=(ne[1]-nw[1])/length;
  const depth=([x,z])=>(z-nw[1])*tx-(x-nw[0])*tz;
  const along=([x,z])=>(x-nw[0])*tx+(z-nw[1])*tz;
  const extent=Math.max(depth(c),depth(d)),crest=extent*59/141;
  const pixel=(u,v)=>[nw[0]+tx*length*u/150-tz*extent*v/141,
    nw[1]+tz*length*u/150+tx*extent*v/141];
  const cut=(start,end,f,t)=>{
    const ratio=(t-f(start))/(f(end)-f(start));
    return start.map((s,i)=>s+(end[i]-s)*ratio);
  };
  const at=([x,z],y)=>[x,y,z];
  const level=p=>top+.11+(rise-.11)*Math.min(depth(p)/crest,(extent-depth(p))/(extent-crest));
  const surface=p=>at(p,level(p));
  const west=cut(nw,sw,depth,crest),east=cut(ne,se,depth,crest);
  slope(builder,key,[nw,ne,east,west].map(surface),rgb);

  const edge=(start,end,lo,hi,material,col)=>{
    const len=Math.hypot(end[0]-start[0],end[1]-start[1]);
    const n=[(start[1]-end[1])/len,0,(end[0]-start[0])/len];
    builder.addQuad(material,at(start,lo(start)),at(end,lo(end)),at(end,hi(end)),at(start,hi(start)),
      [0,0],[len/6,0],[len/6,(hi(end)-lo(end))/6],[0,(hi(start)-lo(start))/6],n,col,true);
  };
  // Two short, separate gable breaks on the south slope. Their ridges
  // are estimated horizontal. Share all cut edges with the parent slope.
  function dormer(left,right,l,m,r,v){
    const base=u=>cut(left,right,along,length*u/150);
    const p=base(l),q=base(r),back=pixel(m,v),front=base(m);
    const high=at(front,level(back));
    slope(builder,key,[surface(p),high,surface(back)],rgb);
    slope(builder,key,[high,surface(q),surface(back)],rgb);
    builder.addTri('plasterClean',surface(p),surface(q),high,[0,0],[.5,0],[.25,.25],
      [-tz,0,tx],[.71,.76,.76],true);
    builder.addTri('roofSoffit',surface(p),surface(q),surface(back),
      [0,0],[.5,0],[.25,.25],[0,-1,0]);
    return [p,back,q];
  }
  const ends=[...dormer(sw,a,13,26.5,40,92),a,c,d,e,...dormer(e,se,108,122,137,92.5)];
  slope(builder,key,[east,west,sw,...ends,se].map(surface),rgb);

  const paint=new Color(b.x).toArray();
  for(const [ring,trim] of [[b.p,false],[b.rf.e,true]]){
    const close=(p,q)=>trim
      ?edge(p,q,r=>level(r)-.10,level,'anthraciteMetal',[.85,.85,.85])
      :edge(p,q,()=>top,level,'plasterClean',paint);
    for(const [j,p] of ring.entries()){
      const q=ring[(j+1)%ring.length];
      if((depth(p)-crest)*(depth(q)-crest)<0){
        const x=cut(p,q,depth,crest);
        close(p,x);
        close(x,q);
      }else close(p,q);
    }
  }

  // The upper dark patch has no reliable count of separate modules.
  // The two lower light rectangles have a distinct divider in HRES.
  const norm=Math.hypot(extent-crest,rise-.11);
  const normal=[-tz*(rise-.11)/norm,(extent-crest)/norm,tx*(rise-.11)/norm];
  for(const [l,r,t,u,colour] of [[58,87,69,93,[.032,.065,.132]],
    [65,75,104,121,[.60,.79,.84]],[76,86,104,121,[.60,.79,.84]]]){
    for(const [gap,offset,col] of [[0,.04,[.24,.30,.34]],[.53,.06,colour]]){
      const p=(s,v)=>{const a=pixel(s,v);return at(a,level(a)+offset);};
      builder.addQuad('plasterClean',p(l+gap,t+gap),p(r-gap,t+gap),p(r-gap,u-gap),p(l+gap,u-gap),
        [0,0],[.2,0],[.2,.2],[0,.2],normal,col,true);
    }
  }
}
