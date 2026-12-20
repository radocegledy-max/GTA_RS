// Dark arrays on two different pitched roofs. The local GKÚ/NLC
// Ortofoto_hres coordinates use pixels along and inward from each
// eave. Fit each slope separately to avoid crossing the hip or crest.
// Only the layout and roof colour are observed, not the mounting height.
export function pitchedInfo108(b) {
  if(b.c!=='house'||b.rf?.m!=='hip'||b.rf.e?.length!==8)return null;
  if(b.i===6198&&b.west==='bu/587AA093-4DF0-4B9F-8AE0-34A8449C012C'&&
    b.rf.e[7][0]===-2169.752&&b.rf.e[0][1]===-339.798){
    // Median roof sRGB [120,104,105] clear of the large banks.
    return {paint:[614,1199,1894],banks:[
      {base:[0,1,13],span:166,depth:46.5,rows:[
        [33.5,2.1,13.75,10,8],[33.5,12.1,13.75,10,8],
        [47.25,22.7,13.75,10,7],[47.25,32.7,13.75,10,7]
      ]},
      {base:[7,6,13],span:198,depth:48.5,rows:[
        [33.5,3.8,13.75,10.6,8],[33.5,14.4,13.75,10.6,8],
        [47.25,25,13.75,10.6,7],[47.25,35.6,13.75,10.6,7]
      ]}
    ]};
  }
  if(b.i===6176&&b.west==='bu/4CB7E90C-A589-4B86-B5B5-4654E2099855'&&
    b.rf.e[5][0]===-2169.848&&b.rf.e[6][1]===-138.133){
    // The light divider is as clear as the two outer rails.
    return {paint:[1733,2190,1963],banks:[
      {base:[2,1,12],span:83,depth:81,rows:[[66.5,39,19.5,21,2]]}
    ]};
  }
  return null;
}

export function pitchedPanels108(b,builder,vertices){
  const fit=pitchedInfo108(b);
  if(!fit)return;
  for(const {base,span,depth,rows} of fit.banks){
    const [[x,y,z],[x1,,z1],[rx,ry,rz]]=base.map(j=>vertices[j]);
    const length=Math.hypot(x1-x,z1-z);
    const tx=(x1-x)/length,tz=(z1-z)/length;
    const run=(rz-z)*tx-(rx-x)*tz,grad=(ry-y)/run;
    const normal=[grad*tz,1,-grad*tx].map(c=>c/Math.hypot(1,grad));
    const at=(u,v,h)=>{
      const s=length*u/span,t=run*v/depth;
      return [x+s*tx-t*tz,y+t*grad+h,z+s*tz+t*tx];
    };
    for(const [u,v,w,d,n] of rows)for(let i=0;i<n;i++){
      for(const [gap,h,col] of [[.08,.04,[.36,.41,.46]],[b.i===6176?1.5:.5,.061,[.024,.043,.082]]]){
        const left=u+w*i+gap,right=u+w*(i+1)-gap,near=v+gap,far=v+d-gap;
        builder.addQuad('plasterClean',at(left,near,h),at(right,near,h),at(right,far,h),at(left,far,h),
          [0,0],[.15,0],[.15,.22],[0,.22],normal,col,true);
      }
    }
  }
}
