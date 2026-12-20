import {Color} from 'three';

// Žánovská 138/22. Both the older RS_Sobotka_Ortho and GKÚ/NLC
// show a straight ridge across the short west face, not a series
// of diagonal hips. The smaller east cover is darker up to the
// return of the west wall. Only its footprint and colour are seen.
export function isZanovska107(b){
  return b.i===6301&&b.west==='bu/8F8167F7-D211-4A81-9145-1F8EA2A3A299'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===7&&b.p.length===7&&
    b.p[0][0]===-2380.08&&b.p[3][0]===-2389 && b.p[3][1]===-453.9;
}
const point=(a,b,t)=>a.map((v,k)=>v+t*(b[k]-v));

export function zanovska107(b,builder,top,rise,key,rgb,slope) {
  const [a,c,d,nw,w,elbow,sw]=b.rf.e;
  const length=Math.hypot(d[0]-nw[0],d[1]-nw[1]);
  const tx=(d[0]-nw[0])/length,tz=(d[1]-nw[1])/length;
  const across=([x,z])=>(x-nw[0])*tx+(z-nw[1])*tz;
  const depth=([x,z])=>(z-nw[1])*tx-(x-nw[0])*tz;
  const width=length*.79,extent=depth(sw),crest=extent*.319;
  const at=(p,y)=>[p[0],y,p[1]];
  const base=top+.11,peak=top+rise;
  const level=p=>{
    const v=depth(p);
    return base+(peak-base)*Math.min(v/crest,(extent-v)/(extent-crest));
  };
  const raised=p=>at(p,level(p));
  const split=(a,b,v)=>point(a,b,(v-depth(a))/(depth(b)-depth(a)));
  const ne=point(nw,d,width/length);
  const se=point(a,c,(width-across(a))/(across(c)-across(a)));
  const left=split(nw,w,crest),right=split(ne,se,crest);
  const m=split(ne,se,depth(w)),r=split(d,c,depth(w));
  const deck=p=>at(p,base);
  slope(builder,key,[nw,ne,right,left].map(raised),rgb);
  slope(builder,key,[left,right,se,a,sw,elbow,w].map(raised),rgb);
  // Median sRGB [75,80,84] and [110,119,126], rendered on roofSlate
  // with sobotka_homes.tint. Keep the existing eave as the lower deck.
  slope(builder,key,[ne,d,r,m].map(deck),[1.358,1.182,.970]);
  slope(builder,key,[m,r,c,se].map(deck),[2.586,2.310,1.908]);

  const plaster=new Color(b.x).toArray();
  const close=(a,c)=>{
    const l=Math.hypot(c[0]-a[0],c[1]-a[1]);
    builder.addQuad('plasterClean',at(a,top),at(c,top),raised(c),raised(a),
      [0,0],[l/10,0],[l/10,(level(c)-top)/10],[0,(level(a)-top)/10],
      [(a[1]-c[1])/l,0,(c[0]-a[0])/l],plaster,true);
  };
  const p=b.p,t=split(p[3],p[4],crest);
  close(p[3],t);
  close(t,p[4]);
  close(p[4],p[5]);
  close(p[5],p[6]);
  builder.addQuad('plasterClean',deck(ne),deck(se),raised(se),raised(right),
    [0,0],[extent/10,0],[extent/10,(level(se)-base)/10],
    [crest/10,(rise-.11)/10],[tx,0,tz],plaster,true);

  // The six-plus-five dark fields occupy only the upper part of the
  // south slope. Coordinates are local HRES pixels from the NW eave.
  const norm=Math.hypot(peak-base,extent-crest);
  const face=[-tz*(peak-base)/norm,(extent-crest)/norm,tx*(peak-base)/norm];
  const sample=(u,v,h)=>{
    const s=width*u/166,t=extent*v/168;
    const q=[nw[0]+s*tx-t*tz,nw[1]+s*tz+t*tx];
    return at(q,level(q)+h);
  };
  for(const [v,count] of [[61.5,6],[84,5]])for(let j=0;j<count;j++){
    const u=10.4+j*13.13;
    for(const [g,h,col] of [[.14,.043,[.43,.49,.52]],[.68,.061,[.024,.043,.082]]]){
      const l=u+g,r=u+13.13-g,t=v+g,k=v+22.5-g;
      builder.addQuad('plasterClean',sample(l,t,h),sample(r,t,h),sample(r,k,h),sample(l,k,h),
        [0,0],[.15,0],[.15,.22],[0,.22],face,col,true);
    }
  }
}
