import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Nová 3615/2A, pass 15, in metres along wall 10 and outward from it.
// The ridge visible behind the dormer is on a cross wing, nearly one
// metre lower than the main ridge. The tall return is a TV antenna.
const plan=[[400,578.9],[405.5,582.2],[406.3,582.8],[408.2,579.8],[410.7,575.5],
  [409.8,575.1],[396.6,566.9],[392.8,573.3],[395.3,574.7],[392.3,579.8],[397.5,583]];
const unchanged=b=>b?.i===2652&&b.c==='house'&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  b.p?.length===plan.length&&b.p.every(([x,z],i)=>x===plan[i][0]&&z===plan[i][1]);
const crest=8.032333557498317, datum=4.34;
export function prepareNova87(models){
  const b=models.find(q=>q.i===2652);
  if(!unchanged(b)||b.rf?.m!=='mansard'||b.rf.e?.length!==plan.length||b.sectionEave)return;
  b.nova87=b.rf.e;
  b.rf={m:'hip'};
  b.h=datum;
  b.surveyRidge=crest;
  b.rise=crest-datum;
  b.estimate={source:'scan',h:datum};
  b.calibrated=false;
}

const left=([u])=>1.14+.762*u,right=([u])=>14.59-.725*u;
const halfHip=([,v])=>11.95-.74*v;
const front=([,v])=>4.64-.80*v,back=([,v])=>10.50+.93*v;
const height=p=>Math.min(right(p),halfHip(p),Math.max(left(p),Math.min(front(p),back(p))));
const dormer=([u])=>6.95-Math.abs(u-2.57);
const blend=(p,q,t)=>p.map((x,j)=>x+(q[j]-x)*t);

// Split each convex cell at the actual intersection of the planes. The
// window is in a vertical gable. No main roof triangles run behind it.
function split(ring,diff,positive,negative){
  const a=[],b=[];
  for(const [i,p]of ring.entries()){
    const q=ring[(i+1)%ring.length],x=diff(p),y=diff(q);
    if(x>=-1e-8)a.push(p);
    if(x<=1e-8)b.push(p);
    if((x>1e-8&&y< -1e-8)||(x< -1e-8&&y>1e-8)){
      const cut=blend(p,q,x/(x-y));
      a.push(cut);b.push(cut);
    }
  }
  if(a.length>=3)positive(a);
  if(b.length>=3)negative(b);
}
function surface(ring,draw){
  const emit=(p,fn)=>{
    if(fn!==front){draw(p,fn);return;}
    const plain=q=>draw(q,front);
    const half=q=>split(q,uv=>dormer(uv)-front(uv),v=>draw(v,dormer),plain);
    split(p,([,v])=>v+.18,plain,x=>split(x,([u])=>1.1-u,plain,y=>
      split(y,([u])=>u-4.04,plain,z=>split(z,([u])=>u-2.57,half,half))));
  };
  const end=(p,fn)=>split(p,q=>fn(q)-halfHip(q),r=>emit(r,halfHip),r=>emit(r,fn));
  const main=(p,fn)=>split(p,q=>fn(q)-right(q),r=>end(r,right),r=>end(r,fn));
  const wing=(p,fn)=>split(p,q=>fn(q)-left(q),r=>main(r,fn),r=>main(r,left));
  split(ring,p=>front(p)-back(p),r=>wing(r,back),r=>wing(r,front));
}

const plaster=new Color('#e5dcd5').toArray(),wood=new Color('#674637').toArray();
function dormerFace(f){
  // Window centre U=2.57. The plaster plane is at -0.18 and dark glass
  // is independently visible at -0.42 through -0.48 on six levels.
  const v=-.18,y=front([0,v]),p=(u,h,d=v)=>f.p(u,h,d);
  const x=1.1,r=4.04,t=dormer([x]);
  const tri=(a,b,c,n)=>f.builder.addTri('plasterClean',a,b,c,[0,0],[1,0],[.5,1],n,plaster);
  for(const [u,sign]of [[x,-1],[r,1]]){
    const seam=(4.64-t)/.8;
    tri(p(u,y),p(u,t),p(u,t,seam),[sign*f.a,0,sign*f.c]);
  }
  // Divide each gable shoulder at the top window corners.
  const l=1.93,d=3.21,top=5.87;
  f.face(x,l,y,t,v,plaster);f.face(d,r,y,t,v,plaster);
  tri(p(x,t),p(l,t),p(l,dormer([l])),f.n);
  tri(p(d,t),p(r,t),p(d,dormer([d])),f.n);
  f.face(l,d,top,dormer([l]),v,plaster);
  tri(p(l,dormer([l])),p(d,dormer([d])),p(2.57,6.95),f.n);
  f.face(l,d,y,4.91,v,wood);
  f.face(l,d,5.69,top,v,wood);
  for(const [a,b,dir]of [[l,2.1,1],[d,3.04,-1]]){
    f.face(Math.min(a,b),Math.max(a,b),4.91,5.69,v,wood);
    f.side(b,4.91,5.69,-.44,v,dir,wood);
  }
  f.slab(2.1,3.04,5.69,-.44,v,[0,-1,0],wood);
  f.slab(2.1,3.04,4.91,-.44,v,[0,1,0],wood);
  f.face(2.1,3.04,4.91,5.69,-.44,undefined,'winGlassModern');
}

// Close rising gable edges over the unchanged wall polygon.
function close(f,ring){
  const planes=[front,back,left,right,halfHip];
  for(const [i,a]of ring.entries()){
    const b=ring[(i+1)%ring.length],cuts=[0,1];
    for(const [k,fn]of planes.entries())for(const other of planes.slice(k+1)){
      const l=fn(a)-other(a),r=fn(b)-other(b);
      if(l*r<0)cuts.push(l/(l-r));
    }
    cuts.sort((x,y)=>x-y);
    const pt=(uv,y)=>f.p(uv[0],y,uv[1]);
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const n=[-(plan[(i+1)%ring.length][1]-plan[i][1])/length,0,
      (plan[(i+1)%ring.length][0]-plan[i][0])/length];
    for(let j=1;j<cuts.length;j++){
      if(cuts[j]-cuts[j-1]<1e-6)continue;
      const l=blend(a,b,cuts[j-1]),r=blend(a,b,cuts[j]);
      f.builder.addQuad('plasterClean',pt(l,datum),pt(r,datum),pt(r,height(r)),pt(l,height(l)),
        [0,0],[1,0],[1,1],[0,1],n,plaster);
    }
  }
}

function antenna(f){
  const metal=new Color('#777575').toArray();
  f.builder.antennaPass?.(true);
  f.box(8.445,8.515,7.44,11.27,-4.495,-4.425,metal);
  for(const [x,z,u,v,y]of [[7.87,-5.22,8.9,-3.85,9.37],[8.07,-5.15,8.74,-3.84,11.11]]){
    const g=localFacade47({p:[f.at(x,z),f.at(u,v)]},0,f.builder,0);
    const h=f.p(0,y,0)[1];
    g.box(0,g.L,h-.026,h+.026,-.026,.026,metal);
    for(const t of [.09,g.L-.08])g.box(t-.019,t+.019,h-.019,h+.019,-.17,.17,metal);
  }
  f.builder.antennaPass?.(false);
}

export function novaRoof87(b,builder,base,pitch){
  if(!b.nova87||!unchanged(b)||b.rf?.m!=='hip')return false;
  const f=localFacade47(b,10,builder,base+b.h-datum);
  const local=([x,z])=>[(x-f.x)*f.a+(z-f.z)*f.c,(z-f.z)*f.a-(x-f.x)*f.c];
  const outline=b.nova87.map(local);
  const idx=earcut(outline.flat());
  function draw(cell,plane){
    const p=cell.map(([u,v])=>f.p(u,plane([u,v]),v));
    for(let j=2;j<p.length;j++){
      const [a,c,d]=[p[0],p[j-1],p[j]];
      if(Math.abs((c[0]-a[0])*(d[2]-a[2])-(d[0]-a[0])*(c[2]-a[2]))<1e-8)continue;
      pitch(a,c,d);
      const under=([x,y,z])=>[x,y-.025,z];
      builder.addTri('roofSoffit',under(a),under(d),under(c),[0,0],[1,1],[1,0],[0,-1,0]);
    }
  }
  for(let i=0;i<idx.length;i+=3)surface(idx.slice(i,i+3).map(j=>outline[j]),draw);
  close(f,plan.map(local));
  dormerFace(f);
  antenna(f);
  return true;
}
