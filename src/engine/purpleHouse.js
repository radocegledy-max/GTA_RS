import {prepareSportova,renderSportova} from './sportova.js';
// Mestská záhrada, outside the tennis courts. IDs 4042 and 4267 share
// one roof complex. INSPIRE BU 579C0922-7718-4035-B7AD-9CA14A8BC1B1
// gives 8 m from the lowest ground to the ridge of the pitched section.
// The roof valleys, roof-light rows and missing modules of the solar array
// follow the GKÚ ortho. Only the ends and the centre are visible in SRF1.
// Window dimensions, paint and the height of the flat infill are estimates.
const eave=4.02;
const roof=7.85;
const lower=3.36;
const local=(u,d)=>[-1167-.858156*u-.51339*d,-179.2-.51339*u+.858156*d];
const paint=[.69,.648,.693], stone=[.32,.30,.325], white=[.92,.91,.87];
const slate=[.049,.067,.088],pv=[.032,.064,.116],edge=[.55,.59,.63];
const up=[0,1,0];
const plaster='plasterClean';

// Keep two independently editable IDs and the mapped collision footprint.
// Both halves use the same local datum at the intersecting roof valleys.
export function preparePurpleHouse(models){
  for(const b of models){
    if(b.i===2059 || b.i===4042 || b.i===4267)b.surveyedComplex=true;
    if(b.i===2059){prepareSportova(b);continue;}
    if(b.i!==4042 && b.i!==4267)continue;
    b.c='commercial';
    b.h=b.i===4042?eave:lower;
    b.w='svCommercial';
    b.r=b.i===4042?'roofTerra':'roofFlatWhite';
    b.rf={m:'flat'};
    delete b.surveyRidge;
    delete b.rise;
    b.calibrated=false;
    b.estimate={source:b.i===4042?'peak':'model',h:b.h};
  }
}

export function renderPurpleHouse(b,builder){
  if(b.i===2059)return renderSportova(b,builder);
  if(b.i!==4042 && b.i!==4267)return false;
  const front=b.i===4042;
  const scale=b.h/(front?eave:lower);
  // 22 cm grade difference between the two cadastral sections.
  const at=(u,d,h)=>{const [x,z]=local(u,d);return [x,b.yg+.14+scale*(front?h:h-.22),z];};
  const normal=(u,d)=>[-.858156*u-.51339*d,0,-.51339*u+.858156*d];
  const quad=(key,pts,n,color,uv=[[0,0],[1,0],[1,1],[0,1]])=>
    builder.addQuad(key,...pts.map(p=>at(...p)),...uv,n,color,true);
  function roofPlane(points,across=false){
    const uv=([u,d,y])=>across?[d/4,(u+.15*y)/3]:[u/4,(d+.15*y)/3];
    for(let i=1;i<points.length-1;i++){
      const tri=[points[0],points[i],points[i+1]];
      builder.addTri('roofTerra',...tri.map(p=>at(...p)),...tri.map(uv),up,null,true);
    }
  }
  function wall(a,c,top,bays=[],color=paint,base=-1.85){
    const L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;
    const point=(u,y,v=0)=>[a[0]+u*ux+v*uz,a[1]+u*uz-v*ux,y];
    const n=normal(uz,-ux);
    function face(l,r,y0,y1,v,tint,key=plaster){
      if(r<=l||y1<=y0)return;
      const uv=key===plaster?[[l/4,y0/4],[r/4,y0/4],[r/4,y1/4],[l/4,y1/4]]:undefined;
      quad(key,[point(l,y0,v),point(r,y0,v),point(r,y1,v),point(l,y1,v)],n,tint,uv);
    }
    let previous=0;
    for(const [x,w,door] of bays){
      const l=x-w*.5,r=x+w*.5,bot=door?.045:1.04,head=door?2.54:2.68;
      if(l<=previous || r>L)continue;
      face(previous,l,base,top,0,color);
      face(l,r,base,bot,0,color);
      face(l,r,head,top,0,color);
      face(l,r,bot,head,-.14,null,'winGlassModern');
      for(const u of [l,r]){
        const sign=u===l?1:-1;
        quad(plaster,[point(u,bot),point(u,bot,-.15),point(u,head,-.15),point(u,head)],normal(sign*ux,sign*uz),white);
        face(u-.054,u+.054,bot-.05,head+.05,.012,white);
      }
      for(const y of [bot,head]){
        quad(plaster,[point(l,y,-.15),point(r,y,-.15),point(r,y,.07),point(l,y,.07)],y===bot?up:[0,-1,0],white);
        face(l,r,y-.048,y+.048,.018,white);
      }
      face(x-.035,x+.035,bot,head,-.085,white);
      if(door){
        face(l,r,head-.48,head-.41,-.09,white);
        face(x+.08,x+.12,.84,1.42,.022,slate);
      }else face(l-.08,r+.08,bot-.074,bot,.09,stone);
      previous=r;
    }
    face(previous,L,base,top,0,color);
    if(base<0){
      face(0,L,base,.035,.012,stone);
      let u=0;
      for(const [x,w,door] of bays)if(door){
        face(u,x-w*.5,.035,.46,.012,stone);u=x+w*.5;
      }
      face(u,L,.035,.46,.012,stone);
    }
    face(0,L,top-.145,top,.025,white);
  }
  function gable(l,r,d,crown,reverse=false){
    const n=normal(0,reverse?1:-1);
    builder.addTri(plaster,at(l,d,eave),at(r,d,eave),at(crown,d,roof),
      [0,0],[(r-l)/4,0],[(crown-l)/4,1],n,paint);
    const sign=reverse?1:-1;
    const pane=(w,bot,top,depth,tint,key)=>quad(key,[
      [crown-w,d+sign*depth,bot],[crown+w,d+sign*depth,bot],
      [crown+w,d+sign*depth,top],[crown-w,d+sign*depth,top]],n,tint);
    pane(.64,4.52,5.96,.025,white,plaster);
    pane(.55,4.62,5.86,.041,null,'winGlassModern');
    pane(.026,4.62,5.86,.048,white,plaster);
  }
  function sky(u,v,along,slope){
    const pane=(w,h,offset,tint)=>{
      const points=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y])=>
        [u+(along?y:x),v+(along?x:y),slope((along?u:v)+y)+offset]);
      quad(plaster,points,up,tint);
    };
    pane(.504,.47,.045,edge);
    pane(.435,.402,.067,slate);
    pane(.404,.383,.082,pv);
  }
  if(front){
    // Bays 5.33 / 10.19 / 8.97 / 10.55 / 5.36 m, two recessed runs.
    const corners=[[0,0],[5.33,0],[5.33,2.25],[15.52,2.25],[15.52,0],
      [24.49,0],[24.49,2.25],[35.04,2.25],[35.04,0],[40.4,0],[40.4,9.69],[0,9.69]];
    const openings={
      0:[[1.65,1.36],[3.68,1.36]],2:[[1.26,1.57],[3.8,1.57],[6.36,1.57],[8.9,1.57]],
      4:[[1.62,1.8],[4.47,2,true],[7.34,1.8]],6:[[1.38,1.57],[3.98,1.57],[6.58,1.57],[9.18,1.57]],
      8:[[1.62,1.44],[3.74,1.44]],9:[[2.14,1.24],[5.4,1.42],[8.1,1.24]],11:[[2.3,1.35],[5.45,1.35],[8.08,1.35]]
    };
    corners.forEach((p,i)=>wall(p,corners[(i+1)%corners.length],eave,openings[i]));
    for(const [l,c,r] of [[0,2.94,5.33],[15.52,20.3,24.49],[35.04,38.17,40.4]]){
      gable(l,r,0,c);
      for(const x of [l,r]){
        const end=x===0||x===40.4;
        roofPlane([[x,-.15,eave],[c,-.15,roof],[c,end?9.69:6,roof],[x,end?9.69:2.25,eave]],true);
      }
    }
    for(const [a,l,r,c] of [[2.94,5.33,15.52,20.3],[20.3,24.49,35.04,38.17]]){
      roofPlane([[l,2.25,eave],[r,2.25,eave],[c,6,roof],[a,6,roof]]);
      for(let j=0;j<4;j++)sky(l+1.18+2.6*j,3.55,false,d=>eave+(d-2.25)*(roof-eave)/3.75);
    }
    roofPlane([[2.94,6,roof],[38.17,6,roof],[35.04,9.69,eave],[5.33,9.69,eave]]);
    roofPlane([[35.04,9.69,eave],[38.17,6,roof],[38.17,9.69,roof]],true);
    roofPlane([[2.94,6,roof],[5.33,9.69,eave],[2.94,9.69,roof]],true);
    for(let j=0;j<11;j++)sky(6.88+2.72*j,8.35,false,d=>roof-(d-6)*(roof-eave)/3.69);
    gable(35.04,40.4,9.69,38.17,true);
    for(const [x,c] of [[.85,2.94],[39.43,38.17]])for(const v of [2.26,5.2])
      sky(x,v,true,u=>roof-(roof-eave)*(u-c)/((x<3?0:40.4)-c));
  }else{
    // Behind the tiled return the real roof is low, pale and photovoltaic.
    const back=20.29,span=35.4,edgeX=5.33,apex=2.94;
    const cap=lower+.22;
    wall([0,9.69],[edgeX,9.69],eave);
    wall([edgeX,9.69],[span,9.69],cap);
    wall([span,9.69],[span,back],cap,[[2.6,1.23,true],[7.65,1.43]]);
    wall([span,back],[edgeX,back],cap,[[3,1.38],[7,1.38],[11,1.38],[19,1.38],[23,1.38],[27,1.38]]);
    wall([edgeX,back],[0,back],eave,[[1.65,1.24],[3.68,1.24]]);
    wall([0,back],[0,9.69],eave,[[2.1,1.45],[5.3,1.45],[8.4,1.45]]);
    wall([edgeX,9.69],[edgeX,back],eave,[],stone,cap);
    gable(0,edgeX,back,apex,true);
    for(const x of [0,edgeX])roofPlane([[x,9.69,eave],[apex,9.69,roof],[apex,back+.12,roof],[x,back+.12,eave]],true);
    for(const [u,x] of [[.85,0],[4.7,edgeX]])for(const v of [11.1,13.8,16.4,19.1])
      sky(u,v,true,q=>roof-(roof-eave)*(q-apex)/(x-apex));
    const deck=(u,v,w,h,z,tint)=>quad(plaster,[[u,v,z],[u+w,v,z],[u+w,v+h,z],[u,v+h,z]],up,tint);
    deck(edgeX,9.69,span-edgeX,back-9.69,cap,white);
    for(let row=0;row<4;row++)for(let j=0;j<14;j++){
      if(row===2&&j<2)continue;
      const u=13.29+j*1.155,v=11+row*2.28;
      deck(u,v,1.15,2.27,cap+.08,edge);
      deck(u+.028,v+.028,1.094,2.214,cap+.097,pv);
      deck(u+.573,v+.028,.012,2.214,cap+.101,edge);
      deck(u+.028,v+1.13,1.094,.012,cap+.101,edge);
    }
  }
  return true;
}
