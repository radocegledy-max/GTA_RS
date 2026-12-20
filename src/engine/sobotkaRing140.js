import {Color} from 'three';
import earcut from 'earcut';

// Žánovská 5029/26. The circular top and the four roof wings are
// visible on the first, second and HRES GKÚ/NLC orthophotos.
// HRES is offset by (+10, -13) image pixels in the local roof frame
// against the BU wall centre. Retain the entire surveyed wall outline.
export function isRing140(b){
  return b.i===6086&&b.west==='bu/0FC5F4CC-E585-4CB1-875B-DC35283B6038'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===26&&
    b.p[0][0]===-2364.91&&b.p[25][1]===-542.29;
}
const tx=Math.cos(.287),tz=Math.sin(.287);
const pos=(u,t)=>[-2384+(195+tx*(u-10)-tz*(t+13))/12,-573+(66+tz*(u-10)+tx*(t+13))/12];
export function prepareRing140(b){
  if(!isRing140(b))return;
  b.rf.e=[[0,0],[116,0],[116,57],[127,57],[127,104],[145,104],
    [145,109],[201,109],[201,120],[145,120],[145,207],[116,207],[116,284],[0,284],
    [0,207],[-36,207],[-36,104],[0,104],[0,17],[-16,17],[-16,6],[0,6]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1119,1381,1401];
}
export function ring140(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11,crest=.79*h;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n,col=paint)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,col,true);
  const roof=face=>slope(builder,key,face,rgb);
  const N=point(60,51,crest),E=point(145,148,crest),S=point(60,284,crest),W=point(-36,148,crest);
  const NE=point(116,104);
  roof([v[0],v[1],N]);
  wall(v[5],v[10],E,[tx,0,tz]);
  wall(v[12],v[13],S,[-tz,0,tx]);
  wall(v[15],v[16],W,[-tx,0,-tz]);
  // The narrow extensions of the wall plan have no separate ridge.
  for(const a of [[v[2],v[3],v[4],NE],[v[6],v[7],v[8],v[9]],[v[18],v[19],v[20],v[21]]]){
    slope(builder,'roofFlatWhite',a,[.11,.14,.17]);
  }
  // The circular opening interrupts all eight parent planes. Sample
  // each arc directly on the plane so that no facet sticks through.
  const west=u=>crest*u/60,east=u=>crest*(116-u)/56;
  const back=(_,t)=>crest*(t-104)/44,front=(_,t)=>crest*(207-t)/59;
  const sectors=[
    [[v[1],NE],N,0,-97,56,-44,east],
    [[NE,v[5]],NE,56,-44,85,0,back],
    [[v[10],v[11]],E,85,0,56,59,front],
    [[v[11],v[12]],v[11],56,59,0,136,east],
    [[v[13],v[14]],S,0,136,-60,59,west],
    [[v[14],v[15]],v[14],-60,59,-96,0,front],
    [[v[16],v[17]],W,-96,0,-60,-44,back],
    [[v[17],v[0]],v[17],-60,-44,0,-97,west]
  ];
  const ends=[NE,E,v[11],S,v[14],W,v[17],N];
  const apex=point(60,148,h),rim=[.51,.64,.71],sky=[.35,.49,.59];
  for(let i=0;i<8;i++){
    const [base,start,ax,az,bx,bz,height]=sectors[i];
    const a=Math.atan2(az,ax),b0=Math.atan2(bz,bx),end=b0<a?b0+2*Math.PI:b0;
    const arc=[];
    let prev;
    for(let k=0;k<=6;k++){
      const t=a+(end-a)*k/6,c=Math.cos(t),s=Math.sin(t);
      const u=60+26.5*c,d=148+26.5*s;
      const p=point(u,d,height(u,d)),q=point(u,d,.86*h),r=point(60+21*c,148+21*s,.86*h);
      if(prev){
        const [P,Q,R]=prev;
        const n=[tx*c-tz*s,0,tz*c+tx*s];
        wall(P,p,q,n,sky);
        wall(P,q,Q,n,sky);
        slope(builder,'roofFlatWhite',[Q,q,r,R],rim);
        slope(builder,'roofFlatWhite',[R,r,apex],sky);
      }
      arc.push(p);
      prev=[p,q,r];
    }
    const last=ends[i];
    roof([...base,...(last===base[1]?[]:[last]),...arc.reverse(),...(start===base[0]?[]:[start])]);
  }
  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  function mark(l,r,t,u,face,col){
    const a=12*(face(l,t)-face(r,t))/(r-l),c=12*(face(l,t)-face(l,u))/(u-t);
    const n=[tx*a-tz*c,1,tz*a+tx*c].map(x=>x/Math.hypot(a,c,1));
    const field=(s,t)=>point(s,t,face(s,t)+.04);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.15,0],[.15,.09],[0,.09],n,col,true);
  }
  const pale=[.49,.66,.77];
  for(const t of [60,70.5,81.5])mark(97,104.5,t,t+8,east,pale);
  mark(109,135,177,198,front,[.078,.12,.19]);
  mark(11,19,238,245,west,[.31,.43,.53]);
  mark(62,68,10,16,(_,t)=>crest*t/51,pale);
  mark(66,73,106,112,east,pale);
}
