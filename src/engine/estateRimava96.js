import {roof2022_74,skirt2022_74} from './houses74.js';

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
    // 2355_4 shows the two residential rows. The roof starts above them.
    // Airborne scan (DMP 1.0, 2019–2020): the low sheet roof above the
    // steep skirt has its eave at 7.2–7.3 m and its ridges at 8.3–8.4 m
    // above datum, i.e. 12.5 m and 13.6 m above the street base of -5.26 m.
    if(!rimava){
      b.h=9.55;
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      b.surveyRidge=13.6;
      b.rise=4.05;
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
  // v74: the side wall 2022_2 has its sills at 3.75/6.7/9.7 m on the wall
  // photograph, like the garden gable on 2022_0; the street scan stood higher.
  const down=rimava&&i===2?.75:0;
  const cells=bays.map(c=>({...c,...(c.cellar?{}:{b:c.b-down,t:c.t-down}),skol60:true,panes:c.r-c.l>1.3?2:1,paint}));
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
  const rise=b.rise,brk=(rimava?16.12:12.5)-b.h;
  const pt=([x,z],h)=>[x,top+h,z],hi=p=>pt(p,brk),peak=p=>pt(p,rise);
  const plaster=rimava?cream:honey;
  const tile='roofBrownTile';
  const face=(material,p,q,r,s,n,color)=>builder.addQuad(material,p,q,r,s,
    [0,0],[1,0],[1,1],[0,1],n,color);
  function slope(p,q,r){
    const uv=([x,y,z])=>[x/3.3,z/3.3];
    // Pale blue sheeting on the upper planes in the 2024 aerial photo
    // (median 194,227,236 on 2355 between the panel fields).
    if(rimava)builder.addTri('roofSlate',p,q,r,uv(p),uv(q),uv(r),[0,1,0],[.74,.84,.93],true);
    else builder.addTri('rs_roofFlatWhite',p,q,r,uv(p),uv(q),uv(r),[0,1,0],[.531,.765,.89],true);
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
  const depth=rimava?roof2022_74.depth:.57,drop=rimava?-roof2022_74.drop:0;
  const extend=(p,[nx,,nz])=>[p[0]+nx*depth,p[1]+nz*depth];
  const corner=extend(extend(E,normal(D,E)),normal(E,F));
  function panel(p,q,roof,lights,low74=false,strips=[]){
    const n=normal(p,q),L=length(p,q);
    const outP=p===E?corner:extend(p,n),outQ=q===E?corner:extend(q,n);
    const u=L/3.3,v=brk/3.3;
    if(roof){
      if(rimava)builder.addQuad('tile65',pt(outP,drop),pt(outQ,drop),hi(q),hi(p),
        [0,0],[u,0],[u,v*9],[0,v*9],n,skirt2022_74);
      else builder.addQuad(tile,pt(outP,0),pt(outQ,0),hi(q),hi(p),
        [0,0],[u,0],[u,v],[0,v],n);
      face('roofSoffit',pt(p,drop),pt(q,drop),pt(outQ,drop),pt(outP,drop),[0,-1,0]);
      for(const [a,d,s] of [[p,outP,1],[q,outQ,-1]])if(a!==E){
        builder.addTri('plasterClean',pt(a,drop),pt(d,drop),hi(a),[0,0],[.2,0],[0,v],
          [-s*n[2],0,s*n[0]],rimava?skirt2022_74:plaster);
      }
    }else{
      builder.addQuad('plasterClean',pt(p,0),pt(q,0),hi(q),hi(p),
        [0,0],[u,0],[u,v],[0,v],n,plaster);
      builder.addTri('plasterClean',hi(p),hi(q),peak(mix(p,q)),[0,0],[u,0],[u/2,(rise-brk)/3.3],n,plaster);
      if(rimava){
        // Dark verge along the skirt ends and the flat upper slopes.
        const m=mix(p,q),out=([x,y,z],d,h)=>[x+n[0]*d,y+h,z+n[2]*d];
        for(const [a,c] of [[hi(p),peak(m)],[hi(q),peak(m)]])
          face('plasterClean',out(a,.12,-.3),out(c,.12,-.3),out(c,.12,-.01),out(a,.12,-.01),n,skirt2022_74);
        for(const [a,s] of [[p,1],[q,-1]]){
          const t=[n[2]*s,-n[0]*s],w=.16,e=([x,z],h)=>out([x+t[0]*w,top+h,z+t[1]*w],.12,0);
          face('plasterClean',out(pt(a,drop),.12,0),e(a,drop),e(a,brk),out(hi(a),.12,0),n,skirt2022_74);
        }
      }
    }
    function pane(l,r,y,h,d,key,span=depth){
      const point=(x,t)=>{
        const [a,c]=mix(p,q,x/L),w=d+(roof?span*(1-(t-drop)/(brk-drop)):0);
        return [a+w*n[0],top+t,c+w*n[2]];
      };
      face(key,point(l,y),point(r,y),point(r,h),point(l,h),n);
    }
    for(const [x,w] of lights){
      const y=(rimava?(low74?roof2022_74.gableWindow:14.34):roof?11.54:11.92)-b.h;
      const l=x-w*.5,r=x+w*.5,bottom=y-.63,head=y+.63;
      pane(l,r,bottom,head,.035,'trimWhite');
      pane(l+.07,r-.07,bottom+.07,head-.07,.051,'winGlassModern');
      if(w>1.3)pane(x-.03,x+.03,bottom,head,.064,'trimWhite');
    }
    for(const [l,r,y0,y1,count] of strips){
      pane(l,r,y0-b.h,y1-b.h,.06,'trimWhite');
      for(let k=0;k<count;k++){
        const w=(r-l)/count;
        pane(l+k*w+.22,l+(k+1)*w-.22,y0-b.h+.14,y1-b.h-.14,.09,'shopGlass');
      }
    }
  }
  panel(A,B,true,rimava?column(front,1.93):column([7.53,14.06,15.87,17.59],.78));
  panel(B,G,false,rimava?column([5.1,7.81,10.6],1.53):column([2.94,5.08,7.53,10.61],1.31),rimava);
  panel(G,C,true,[]);
  panel(C,D,false,rimava?column([2.83,9.1],1.6):column([2.89,5.75,8.75],1.26),rimava);
  panel(D,E,true,[]);
  panel(E,F,true,[],false,rimava?roof2022_74.strips:[]);
  panel(F,A,false,rimava?column([4.75,11.24],1.46):[]);
  if(!rimava)solar2355(builder,A,B,F,top+brk,top+rise);
  return true;
}

// Photovoltaic fields of 2355 on the 2024 orthophoto, measured along the
// street eave from its south-east end [from, to] and inwards from it
// [from, to], with the 2.6 m lean of the photo at roof level taken off.
// Fields on the south-east extension outside the cadastral ring are left out.
const fields2355=[
  [16.1,19.2,7.2,9.1,0],[1.7,10.7,8.1,9.9,0],[.5,4.8,10.3,12.1,0],
  [14.9,18.4,11.4,17,1]
];
function solar2355(builder,A,B,F,eave,ridge){
  const L=Math.hypot(B[0]-A[0],B[1]-A[1]),t=[(B[0]-A[0])/L,(B[1]-A[1])/L],n=[-t[1],t[0]];
  let depth=(F[0]-A[0])*n[0]+(F[1]-A[1])*n[1];
  if(depth<0){n[0]=-n[0];n[1]=-n[1];depth=-depth;}
  // 0: south-west slope of the street wing, 1: north-west slope of the rear wing
  const wingRidge=14.5,wingEave=20.15;
  const y=(s,d,face)=>.06+(face?eave+(ridge-eave)*(wingEave-s)/(wingEave-wingRidge)
    :eave+(ridge-eave)*(depth-d)/(depth/2));
  for(const [s0,s1,d0,d1,face] of fields2355){
    const cols=Math.max(1,Math.round((s1-s0)/1.05)),rows=Math.max(1,Math.round((d1-d0)/1.75));
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const a=s0+(s1-s0)*(i+.04)/cols,c=s0+(s1-s0)*(i+.96)/cols;
      const e=d0+(d1-d0)*(j+.03)/rows,f=d0+(d1-d0)*(j+.97)/rows;
      const p=(s,d)=>[A[0]+t[0]*s+n[0]*d,y(s,d,face),A[1]+t[1]*s+n[1]*d];
      const q=[p(a,f),p(c,f),p(c,e),p(a,e)];
      // Wind the quad so that it faces the sky.
      const up=(q[1][2]-q[0][2])*(q[3][0]-q[0][0])-(q[1][0]-q[0][0])*(q[3][2]-q[0][2]);
      if(up<0)q.reverse();
      builder.addQuad('anthraciteMetal',...q,[0,0],[1,0],[1,1],[0,1],[0,1,0],[.42,.5,.78]);
    }
  }
}
