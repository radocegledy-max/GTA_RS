import {Color} from 'three';
// Sobôtka #6136, BU 2CE76800. GKÚ/NLC, 384 px at [-2460,-552].
// Eaves read at (118,149)–(284,145)–(285,260)–(119,264). The hip
// seams stop halfway up each gable. Retain the estimated ridge height.
// Shape beneath the eaves and support height remain reconstructions.
export function isHip106(b){
  return b.i===6136 && b.c==='house' && b.rf?.m==='hip' && b.rf.e?.length===4 &&
    b.west==='bu/2CE76800-8293-4559-A575-033D1C21149B' &&
    b.p[0][0]===-2437.19 && b.p[0][1]===-531.47;
}

export function hip106(b,builder,top,rise,key,rgb,slope){
  const [se,ne,nw,sw]=b.rf.e;
  const gable=new Color(b.x).toArray();
  const ridge=.365, outer=.60, lip=.11;
  const height=v=>v<ridge?v/ridge:(1-v)/(1-ridge);
  const at=(u,v,k=height(v),offset=0)=>{
    const [x,z]=nw.map((s,j)=>(1-u)*((1-v)*s+v*sw[j])+u*((1-v)*ne[j]+v*se[j]));
    return [x,top+lip+k*(rise-lip)+offset,z];
  };
  const n=ridge*outer,s=1-(1-ridge)*outer;
  const w=at(.136,ridge),e=at(.881,ridge);
  const wn=at(0,n),en=at(1,n),ws=at(0,s),es=at(1,s);
  for(const face of [[at(0,0),at(1,0),en,e,w,wn],[at(1,1),at(0,1),ws,w,e,es],
    [wn,w,ws],[es,e,en]])slope(builder,key,face,rgb);

  // Close the gable on the wall plane. At the inset the hip triangle
  // is already higher than the eave, so sample its actual intersection.
  for(const [a,d,i,j,cut,sign] of [[nw,sw,2,3,.136,1],[ne,se,1,0,.119,-1]]){
    const L=Math.hypot(d[0]-a[0],d[1]-a[1]);
    const tx=(d[0]-a[0])/L,tz=(d[1]-a[1])/L;
    const k=sign===1?ne:nw;
    const span=Math.abs((k[0]-a[0])*tz-(k[1]-a[1])*tx);
    const [P,Q]=[b.p[i],b.p[j]];
    const pos=p=>((p[0]-a[0])*tx+(p[1]-a[1])*tz)/L;
    const shift=Math.abs((P[0]-a[0])*tz-(P[1]-a[1])*tx);
    const cap=outer+shift*(1-outer)/(span*cut);
    const first=pos(P),last=pos(Q),normal=[-sign*tz,0,sign*tx];
    const breaks=[first,cap*ridge,1-cap*(1-ridge),last];
    const point=(v,y)=>{
      const [x,z]=P.map((val,k)=>val+(Q[k]-val)*(v-first)/(last-first));
      return [x,y,z];
    };
    for(let j=1;j<breaks.length;j++){
      const left=breaks[j-1],right=breaks[j];
      const y=v=>lip+(rise-lip)*Math.min(cap,height(v));
      const u=left*L/10,v=right*L/10;
      builder.addQuad('plasterClean',point(left,top),point(right,top),
        point(right,top+y(right)),point(left,top+y(left)),
        [u,0],[v,0],[v,y(right)/10],[u,y(left)/10],normal,gable,true);
    }
  }

  // The two long runs are portrait modules. The short top row has a
  // different orientation. Positions are read from the same roof image.
  const normal=rise-lip;
  const length=Math.hypot(sw[0]-nw[0],sw[1]-nw[1])*(1-ridge);
  const norm=Math.hypot(length,normal);
  const roofNormal=[(sw[0]-nw[0])*(1-ridge)/length,length/norm,(sw[1]-nw[1])*(1-ridge)/length];
  roofNormal[0]*=normal/norm;
  roofNormal[2]*=normal/norm;
  for(const [u,v,width,depth,count,rows] of [[.391,.471,.259,.079,2,1],[.046,.570,.911,.338,12,2]]){
    const dx=width/count,dz=depth/rows;
    for(let x=0;x<count;x++)for(let y=0;y<rows;y++){
      const l=u+dx*x,t=v+dz*y;
      const plate=(g,h,rgb)=>{
        const vertex=(i,j)=>at(i,j,height(j),h);
        builder.addQuad('plasterClean',vertex(l+g,t+g),vertex(l+dx-g,t+g),
          vertex(l+dx-g,t+dz-g),vertex(l+g,t+dz-g),[0,0],[.16,0],[.16,.22],[0,.22],roofNormal,rgb,true);
      };
      plate(.001,.043,[.43,.49,.52]);
      plate(.004,.061,[.024,.043,.082]);
    }
  }
}
