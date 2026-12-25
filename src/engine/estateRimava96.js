// The two L-plans have a service level below the first full row. Distances
// along each SRF1 wall start at the corresponding cadastral vertex.
const cream=[.78,.74,.65],peach=[.8,.56,.45],honey=[.82,.74,.51],ochre=[.7,.48,.22];
const front=[5.35,9.12,12,14.86,18.75,21.64];
const column=(xs,w)=>xs.map(x=>[x,w]);
const wall=(windows,serviceLights=[],surveyKey)=>({
  windows,serviceLights,noDoor:true,balconies:[],...(surveyKey?{surveyKey}:{})
});

export function prepareRimava96(models){
  for(const b of models){
    if((b.i!==2022&&b.i!==2355)||b.c!=='cinziak'||b.zbgis||b.square||b.p.length!==6)continue;
    const rimava=b.i===2022;
    const [x,z]=b.p[0];
    if(Math.hypot(x+(rimava?421.3:396.7),z-(rimava?492.9:508.2))>.05)continue;
    // 2355_4 shows the two residential rows. The roof starts above them,
    // with an upper break at ~14 m and a raised gable above the rear wing.
    if(!rimava){
      b.h=9.55;
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      b.surveyRidge=15.55;
      b.rise=6;
      b.rf={m:'mansard',e:b.p};
    }
    const edges=rimava?{
      0:wall(column([4.75,11.24],1.46)),
      1:wall(column(front,2.03),column(front,1.66),'2022_1'),
      2:wall(column([7.81,10.60,14.58],1.54),column([7.81,10.60,14.58],1.5),'2022_2'),
      3:wall(column([2.83,9.26],1.49))
    }:{
      4:wall([[5.1,1.18],[6.65,1.18],[10.75,1.65],[15.1,1.18],[16.56,1.18]],
        column([9.47,11.61,14.48,16.62],.83),'2355_4')
    };
    b.series={...b.series,rimava96:true,edges:{...b.series?.edges,...edges},
      floors:rimava?3:2,pitch:rimava?2.91:3,sill:4.54,
      basement:rimava?cream:honey,serviceBand:rimava?[1.86,2.85]:[2,2.95]};
  }
}

// Vertical RIMAVA on the left of atlas 2022_1. Strokes lie on the facade,
// independent of the street-facing glass and the switchable map labels.
function lettering(builder,point,n){
  const A=[[0,0,.5,1],[.5,1,1,0],[.2,.41,.8,.41]];
  const glyphs=[
    [[0,0,0,1],[0,1,.76,1],[.76,1,1,.76],[1,.76,.76,.51],[.76,.51,0,.51],[.52,.51,1,0]],
    [[.5,0,.5,1],[.2,0,.8,0],[.2,1,.8,1]],
    [[0,0,0,1],[0,1,.5,.36],[.5,.36,1,1],[1,1,1,0]],A,[[0,1,.5,0],[.5,0,1,1]],A
  ];
  glyphs.forEach((lines,row)=>{
    for(const [x,y,a,b] of lines){
      const u=(b-y)/Math.hypot(a-x,b-y)*.04,v=(x-a)/Math.hypot(a-x,b-y)*.04;
      const p=(s,t,d)=>point(1.59+s*.47+d*u,6.65-row*.59+t*.46+d*v,.024);
      builder.addQuad('plasterClean',p(x,y,1),p(a,b,1),p(a,b,-1),p(x,y,-1),
        [0,0],[1,0],[1,1],[0,1],n,[.235,.043,.074]);
    }
  });
}

export function rimavaWall96(b,i,bays,L,H,stripe,quad,builder,point,n){
  if(!b.series.edges[i]?.serviceLights)return;
  const rimava=b.i===2022,paint=rimava?cream:honey;
  if(rimava){
    if(i===1){
      stripe(7.13,16.4,.36,H,peach);
      lettering(builder,point,n);
    }else if(i===2)stripe(6.6,11.65,.36,H,peach);
  }else{
    for(const x of [8.62,12.76])quad(x-.06,x+.06,3.77,H,.064,ochre);
    quad(0,L,3.69,3.82,.075,ochre);
    quad(8.62,12.76,6.51,6.62,.075,ochre);
  }
  const cells=bays.map(c=>({...c,skol60:true,panes:c.r-c.l>1.3?2:1,paint}));
  return {paint,bays:cells};
}

// Both blocks have a steep street skirt and plaster end gables. The second
// wing turns at the offset in the rear wall. The upper roof infill between
// the measured gable ends remains an interpolation, not a surveyed deck.
export function rimavaRoof96(b,builder,top){
  if(!b.series?.rimava96)return false;
  const rimava=b.i===2022,start=rimava?1:4;
  const [A,B,C,D,E,F]=Array.from({length:6},(_,j)=>b.p[(start+j)%6]);
  const mix=(p,q,t=.5)=>p.map((x,j)=>x+(q[j]-x)*t);
  const length=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
  const normal=(p,q)=>[(p[1]-q[1])/length(p,q),0,(q[0]-p[0])/length(p,q)];
  // G divides the long side into its plaster gable and rear mansard.
  const G=mix(B,C,length(A,F)/length(B,C));
  const left=mix(A,F),right=mix(B,G),rear=mix(C,D);
  const junction=mix(left,right,1-length(C,D)/(2*length(A,B)));
  const rise=b.rise,brk=(rimava?16.12:14.05)-b.h;
  const pt=([x,z],h)=>[x,top+h,z],hi=p=>pt(p,brk),peak=p=>pt(p,rise);
  const plaster=rimava?cream:honey;
  const tile='roofBrownTile';
  const face=(material,p,q,r,s,n,color)=>builder.addQuad(material,p,q,r,s,
    [0,0],[1,0],[1,1],[0,1],n,color);
  function slope(p,q,r){
    const uv=([x,y,z])=>[x/3.3,z/3.3];
    // Pale blue sheeting on the upper planes in the 2024 aerial photo.
    builder.addTri('roofSlate',p,q,r,uv(p),uv(q),uv(r),[0,1,0],[.74,.84,.93],true);
  }
  slope(hi(A),hi(B),peak(right));
  slope(hi(A),peak(right),peak(junction));
  slope(hi(A),peak(junction),peak(left));
  slope(hi(F),peak(left),peak(junction));
  slope(hi(F),peak(junction),hi(E));
  slope(hi(D),hi(E),peak(junction));
  slope(hi(D),peak(junction),peak(rear));
  slope(hi(G),hi(C),peak(rear));
  slope(hi(G),peak(rear),peak(junction));
  slope(hi(G),peak(junction),peak(right));

  // Return the same lower vertex for both sheets at the concave corner.
  const depth=rimava?.53:.57;
  const extend=(p,[nx,,nz])=>[p[0]+nx*depth,p[1]+nz*depth];
  const corner=extend(extend(E,normal(D,E)),normal(E,F));
  function panel(p,q,roof,lights){
    const n=normal(p,q),L=length(p,q);
    const outP=p===E?corner:extend(p,n),outQ=q===E?corner:extend(q,n);
    const u=L/3.3,v=brk/3.3;
    if(roof){
      builder.addQuad(tile,pt(outP,0),pt(outQ,0),hi(q),hi(p),
        [0,0],[u,0],[u,v],[0,v],n);
      face('roofSoffit',pt(p,0),pt(q,0),pt(outQ,0),pt(outP,0),[0,-1,0]);
      for(const [a,d,s] of [[p,outP,1],[q,outQ,-1]])if(a!==E){
        builder.addTri('plasterClean',pt(a,0),pt(d,0),hi(a),[0,0],[.2,0],[0,v],
          [-s*n[2],0,s*n[0]],plaster);
      }
    }else{
      builder.addQuad('plasterClean',pt(p,0),pt(q,0),hi(q),hi(p),
        [0,0],[u,0],[u,v],[0,v],n,plaster);
      builder.addTri('plasterClean',hi(p),hi(q),peak(mix(p,q)),[0,0],[u,0],[u/2,(rise-brk)/3.3],n,plaster);
    }
    function pane(l,r,y,h,d,key){
      const point=(x,t)=>{
        const [a,c]=mix(p,q,x/L),w=d+(roof?depth*(1-t/brk):0);
        return [a+w*n[0],top+t,c+w*n[2]];
      };
      face(key,point(l,y),point(r,y),point(r,h),point(l,h),n);
    }
    for(const [x,w] of lights){
      const y=(rimava?14.34:roof?11.54:11.92)-b.h;
      const l=x-w*.5,r=x+w*.5,bottom=y-.63,head=y+.63;
      pane(l,r,bottom,head,.035,'trimWhite');
      pane(l+.07,r-.07,bottom+.07,head-.07,.051,'winGlassModern');
      if(w>1.3)pane(x-.03,x+.03,bottom,head,.064,'trimWhite');
    }
  }
  panel(A,B,true,rimava?column(front,1.93):column([7.53,14.06,15.87,17.59],.78));
  panel(B,G,false,rimava?column([5.1,7.81,10.6],1.53):column([2.94,5.08,7.53,10.61],1.31));
  panel(G,C,true,[]);
  panel(C,D,false,rimava?column([2.83,9.26],1.49):column([2.89,5.75,8.75],1.26));
  panel(D,E,true,[]);
  panel(E,F,true,[]);
  panel(F,A,false,rimava?column([4.75,11.24],1.46):[]);
  return true;
}
