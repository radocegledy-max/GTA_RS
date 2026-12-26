// v80 roofs that reach past the walls. Every photographed pitched roof of
// the town has eaves (0.3 to 0.6 m) and a small verge over the gable; the
// roofs of the game ended flush with the wall. When a building is finished
// its roof faces are read back, whichever renderer drew them. A free edge
// of the roof that lies on an outer wall is continued in its own plane; the
// new strip gets a board (gutter) in front and a lining below. The size is
// an estimate, a roof that already hangs over has no free edge on the wall.
// Not on party walls, not towards a close neighbour, not above an
// advertising surface (`NO`), not on flat roofs and blocks of flats.
import skip from '../data/overhang80.json' with {type:'json'};
import {closeWalls80} from './gables80.js';
import {TRIM80,trim80,soffit80} from './bases80.js';

const EAVE=.42,VERGE=.22,DROP=.36,BOARD=.1;
const NO=new Set(skip.none);
const roof=key=>(/^(rs_)?roof/.test(key)&&key!=='roofSoffit')||key==='burgundyRoof';
let open=null;

// The finishing layer of v80 (eaves and verges, closed gables, coverings
// read on photographs) is switched on by the game once all measured data
// are on the models. Without it buildings3d draws the measured shell alone.
export function useFinish80(models){
  for(const b of models){b.finish80=true;for(const w of b.surveyWings??[])w.finish80=true;}
}

export let closed80=0;

export function startRoof80(builder,b){
  open=b.finish80&&builder.buckets?.entries?{b,builder,from:new Map([...builder.buckets].map(([k,v])=>[k,v.idx.length]))}:null;
}

// The thin boards that earlier rounds put 5 cm in front of the wall head
// stick out of the tiles once the roof goes on past them.
function dropOldBoards(builder,from,list){
  for(const key of ['anthraciteMetal',TRIM80]){
    const k=builder.buckets.get(key);
    if(!k)continue;
    const {pos,idx}=k,start=from.get(key)??0,keep=[];
    for(let j=start;j<idx.length;j+=3){
      const v=[idx[j],idx[j+1],idx[j+2]].map(q=>[pos[3*q],pos[3*q+1],pos[3*q+2]]);
      const board=list.some(e=>v.every(p=>{
        const dx=p[0]-e.w.x,dz=p[2]-e.w.z,t=dx*e.w.t[0]+dz*e.w.t[1],d=dx*e.w.n[0]+dz*e.w.n[1];
        const a=(e.p[0]-e.w.x)*e.w.t[0]+(e.p[2]-e.w.z)*e.w.t[1],c=(e.q[0]-e.w.x)*e.w.t[0]+(e.q[2]-e.w.z)*e.w.t[1];
        if(d<-.02||d>.16||t<Math.min(a,c)-.1||t>Math.max(a,c)+.1)return false;
        const y=e.p[1]+(e.q[1]-e.p[1])*(Math.abs(c-a)<1e-6?0:(t-a)/(c-a));
        return Math.abs(p[1]-y)<.22;
      }));
      if(!board)keep.push(idx[j],idx[j+1],idx[j+2]);
    }
    if(keep.length+start<idx.length){idx.length=start;for(const q of keep)idx.push(q);}
  }
}

export function finishRoof80(clear){
  const s=open;
  open=null;
  const b=s?.b,id=b?.partOf??b?.i;
  if(!s||!b.p||b.c==='cinziak'||b.c==='tower')return 0;
  const still=NO.has(id)||b.noEaves73||b.roof78;
  const {builder}=s,P=b.p,n=P.length;
  let area=0,minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9;
  P.forEach(([x,z],i)=>{const [a,c]=P[(i+1)%n];area+=x*c-a*z;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);});
  const sign=area>0?1:-1;
  // Outward normal of a wall as buildings3d draws it, checked by the sense of the ring.
  const walls=P.map(([x,z],i)=>{
    const [a,c]=P[(i+1)%n],len=Math.hypot(a-x,c-z)||1,t=[(a-x)/len,(c-z)/len];
    return {i,x,z,len,t,n:[t[1]*sign,-t[0]*sign]};
  });
  const edges=new Map(),mm=v=>Math.round(v*100),name=v=>mm(v[0])+','+mm(v[1])+','+mm(v[2]);
  for(const [key,k] of builder.buckets){
    if(!roof(key))continue;
    const {pos,uv,col,idx}=k;
    for(let j=s.from.get(key)??0;j<idx.length;j+=3){
      const ids=[idx[j],idx[j+1],idx[j+2]],v=ids.map(q=>[pos[3*q],pos[3*q+1],pos[3*q+2]]);
      const u=[0,1,2].map(q=>v[1][q]-v[0][q]),w=[0,1,2].map(q=>v[2][q]-v[0][q]);
      const N=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...N);
      if(l<1e-4||Math.abs(N[1])/l<.35)continue;
      for(let e=0;e<3;e++){
        const p=v[e],q=v[(e+1)%3],kp=name(p),kq=name(q),id=kp<kq?kp+'|'+kq:kq+'|'+kp;
        const old=edges.get(id);
        if(old){old.count++;continue;}
        edges.set(id,{count:1,p,q,kp,kq,key,gx:-N[0]/N[1],gz:-N[2]/N[1],flat:Math.abs(N[1])/l>.996,
          v,uv:ids.map(m=>[uv[2*m],uv[2*m+1]]),rgb:k.hasCol?[col[3*ids[0]],col[3*ids[0]+1],col[3*ids[0]+2]]:null});
      }
    }
  }
  const list=[],open80=[];
  for(const e of edges.values()){
    if(e.count>1)continue;
    const L=Math.hypot(e.q[0]-e.p[0],e.q[2]-e.p[2]);
    if(L<.05)continue;
    const w=walls.find(w=>w.len>.3&&[e.p,e.q].every(v=>{
      const dx=v[0]-w.x,dz=v[2]-w.z,t=dx*w.t[0]+dz*w.t[1];
      return Math.abs(dx*w.t[1]-dz*w.t[0])<.04&&t>-.04&&t<w.len+.04;
    }));
    if(!w)continue;
    open80.push({p:e.p,q:e.q,w});
    if(e.flat||still||(b.f?.[w.i]&1))continue;
    if(w.room===undefined)w.room=clear(id,w.x+w.t[0]*w.len/2,w.z+w.t[1]*w.len/2,...w.n);
    if(w.room<.9)continue;
    const out=e.gx*w.n[0]+e.gz*w.n[1],small=b.c==='garage';
    let D=out<-.12?Math.min(small?.24:EAVE,DROP/-out):small?.1:VERGE;
    D=Math.min(D,w.room/2-.1);
    list.push(Object.assign(e,{w,D,L,out}));
  }
  closed80+=closeWalls80(b,builder,s.from,open80);
  if(!list.length)return 0;
  const ends=new Map();
  for(const e of list)for(const k of [e.kp,e.kq]){if(!ends.has(k))ends.set(k,[]);ends.get(k).push(e);}
  const high=(e,x,z)=>e.p[1]+e.gx*(x-e.p[0])+e.gz*(z-e.p[2]);
  // The outer corner: the crossing of the two shifted walls, or square off the wall.
  const tip=(e,v,k)=>{
    const o=ends.get(k).find(q=>q!==e),own=[v[0]+e.w.n[0]*e.D,v[2]+e.w.n[1]*e.D];
    if(!o)return {at:[own[0],high(e,...own),own[1]],free:true};
    const det=e.w.n[0]*o.w.n[1]-e.w.n[1]*o.w.n[0];
    let x,z;
    if(Math.abs(det)<.2){const D=(e.D+o.D)/2;x=v[0]+e.w.n[0]*D;z=v[2]+e.w.n[1]*D;}
    else{x=v[0]+(e.D*o.w.n[1]-o.D*e.w.n[1])/det;z=v[2]+(e.w.n[0]*o.D-o.w.n[0]*e.D)/det;}
    return {at:[x,(high(e,x,z)+high(o,x,z))/2,z]};
  };
  dropOldBoards(builder,s.from,list);
  const tint=trim80(b),low=v=>[v[0],v[1]-BOARD,v[2]],flat=[[0,0],[1,0],[1,1],[0,1]];
  for(const e of list){
    const A=tip(e,e.p,e.kp),B=tip(e,e.q,e.kq),N=[e.w.n[0],0,e.w.n[1]];
    // Texture runs on from the face it continues.
    const [a,c,d]=e.v,x1=c[0]-a[0],z1=c[2]-a[2],x2=d[0]-a[0],z2=d[2]-a[2],det=x1*z2-x2*z1;
    const uv=v=>{
      const x=v[0]-a[0],z=v[2]-a[2],s1=(x*z2-x2*z)/det,s2=(x1*z-x*z1)/det;
      return [0,1].map(m=>e.uv[0][m]+s1*(e.uv[1][m]-e.uv[0][m])+s2*(e.uv[2][m]-e.uv[0][m]));
    };
    const top=[e.p,e.q,B.at,A.at];
    builder.addQuad(e.key,...top,...top.map(uv),[-e.gx,1,-e.gz],e.rgb,true);
    builder.addQuad(TRIM80,low(A.at),low(B.at),B.at,A.at,...flat,N,tint);
    soffit80(builder,low(e.p),low(e.q),low(B.at),low(A.at),N);
    for(const [T,v,k] of [[A,e.p,-1],[B,e.q,1]]){
      if(!T.free)continue;
      const m=k*Math.sign((e.q[0]-e.p[0])*e.w.t[0]+(e.q[2]-e.p[2])*e.w.t[1]);
      builder.addQuad(TRIM80,low(v),low(T.at),T.at,v,...flat,[e.w.t[0]*m,0,e.w.t[1]*m],tint);
    }
  }
  return list.length;
}
