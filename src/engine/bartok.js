import {Color} from 'three';
import {buildElevation} from './squareMasonry.js';
import {centreElevation} from './centreFronts.js';

// B. Bartóka 8/20. Measured in t_-4_1 and t_-3_1 (registered SRF1)
// along p[0]→p[1], Y above yg+.14. The main cornice runs at 13.1–13.3 m.
// In the narrow street wing it drops to 5.85–6.02 m. A 6.2 m photo crop
// contains only the first two courses, even on the three-storey building.
// The two hips, flat crest and step are also visible in GKÚ/NLC 2024.
// Keep the survey's total height and perimeter. The hidden inner joint
// and the small cover over the link between the two wings are estimates.
const peak=16.41, eave=13.17, low=5.94, lowPeak=8.39;
const annex=[
  {style:'plain',color:'#d2b37d',trim:'#f1e0be',floors:[
    {bottom:1.33,top:2.61,openings:[{x:3.03,w:.8},{x:7.01,w:.79},{x:5.04,w:1.58,t:2.88,type:'portal'}]},
    {bottom:4.08,top:5.24,openings:[{x:3.03,w:.8},{x:7.01,w:.79}]}]},
  {style:'plain',color:'#a9b19d',trim:'#eee4d0',floors:[
    {bottom:0,top:2.23,openings:[{x:7.55,w:.95,type:'door'}]},
    {bottom:4.05,top:5.22,openings:[{x:3.24,w:.81},{x:5.79,w:.82}]}]},
];
const plain={style:'plain',color:'#c3cab0',trim:'#e2ddcd',floors:[]};
export function renderBartok(b,builder,dem) {
  if(b.i!==2128 || b.p.length!==6 || b.ho?.length || b.rf?.m!=='flat')return false;
  const [A,B,C,D,E,F]=b.p;
  const dist=([x,z],[a,c])=>Math.hypot(a-x,c-z);
  const length=dist(A,B);
  if(Math.abs(length-29.51)>.25 || Math.abs(dist(E,F)-20.72)>.25)return false;
  const ux=(B[0]-A[0])/length, uz=(B[1]-A[1])/length;
  const at=(u,v)=>[A[0]+u*ux+v*uz,A[1]+u*uz-v*ux];
  const base=b.yg+.14, scale=b.h/peak;
  const pos=([x,z],h)=>[x,base+scale*h,z];
  const G=at(15.24,0),H=at(15.24,11.44);
  const u=([x,z])=>(x-A[0])*ux+(z-A[1])*uz;
  // Extend C–D exactly to the joint G–H, without a sliver of duplicate roof.
  const I=C.map((a,i)=>a+(D[i]-a)*(15.24-u(C))/(u(D)-u(C)));
  const offset=2.23, J=D.map((a,i)=>a+(E[i]-a)*offset/dist(D,E));

  function face(p,q,height,plan=plain) {
    const L=dist(p,q),tx=(q[0]-p[0])/L,tz=(q[1]-p[1])/L;
    const ground=u=>dem.surfaceAt(p[0]+u*tx,p[1]+u*tz)-base;
    buildElevation(builder,{...plan,eave:height},b.i,p,[tx,tz],[-tz,0,tx],L,base,height*scale,ground);
  }
  face(A,G,eave);face(G,H,eave);face(H,J,eave);
  // Edge 3 starts at D, 2.23 m before the start of its taller section.
  const side=centreElevation(b,3);
  face(J,E,eave,{...side,floors:side.floors.map(f=>({...f,
    openings:f.openings.map(o=>({...o,x:o.x-offset}))}))});
  face(E,F,eave,centreElevation(b,4));face(F,A,eave,centreElevation(b,5));
  face(G,B,low);face(B,C,low,annex[0]);face(C,D,low,annex[1]);face(D,J,low);

  const up=[0,1,0];
  const tile=(p,q,r,s)=>{
    const pts=s?[p,q,r,s]:[p,q,r];
    const axis=Math.abs((q[0]-p[0])*ux+(q[2]-p[2])*uz) > dist([p[0],p[2]],[q[0],q[2]])*.7;
    const coords=pts.map(([x,,z])=>{
      const u=(x-A[0])*ux+(z-A[1])*uz,v=(x-A[0])*uz-(z-A[1])*ux;
      return axis?[u/3,v/2.5]:[v/3,u/2.5];
    });
    if(s)builder.addQuad('roofTerra',...pts,...coords,up,null,true);
    else builder.addTri('roofTerra',...pts,...coords,up,null,true);
  };
  // Two runs of ridge deck. The ridge turns at v=16.9 m. The outer
  // eaves stay on the original six edges, including the splayed ends.
  const rim=[A,G,H,J,E,F].map(p=>pos(p,eave));
  const top=[[5.4,0],[10.13,0],[10.13,16.9],[15.35,16.9],[15.35,24.78],[5.4,24.78]]
    .map(([u,v])=>pos(at(u,v),peak));
  for(let i=1;i<6;i++) {
    const next=(i+1)%6;
    tile(rim[i],rim[next],top[next],top[i]);
  }
  tile(top[0],top[1],top[2]);tile(top[0],top[2],top[5]);
  tile(top[2],top[3],top[4]);tile(top[2],top[4],top[5]);
  builder.addQuad('plasterClean',rim[0],rim[1],top[1],top[0],
    [0,0],[5.08,0],[3.38,1.08],[1.8,1.08],[-uz,0,ux],new Color(plain.color).toArray());
  const r=pos(at(15.24,4.59),lowPeak),s=pos(at(24.96,4.59),lowPeak);
  tile(pos(G,low),pos(B,low),s,r);
  tile(pos(B,low),pos(C,low),s);
  tile(pos(C,low),pos(I,low),r,s);
  tile(pos(I,low),pos(D,low),pos(J,low),pos(H,low));
  return true;
}
