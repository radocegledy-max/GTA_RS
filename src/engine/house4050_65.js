// v65: the corner house 4050, drawn by itself. The owner described what it
// is – render with horizontal banded rustication, white window surrounds,
// straight walls, a hipped tiled roof – and every number and colour here is
// read from the wall cut-outs, the 2026 ground scan, the 2024 orthophoto
// and the lidar (house4050_65.json names the source of each).
// The 28-point source ring stays the editable ground plan: the house is
// drawn on its four straight corners only while that ring is unchanged.
import {Color} from 'three';
import data from '../data/house4050_65.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';
import {buildingApron53} from './apron53.js';

const PLASTER=[.882,.855,.795];
const tint=hex=>{
  const c=new Color(hex);
  return [c.r,c.g,c.b].map((v,i)=>Math.min(1.6,v/PLASTER[i]));
};
const RUSTIC='rustic65',FAINT='rusticFaint65',WHITE='trimWhite',PLAIN='plasterClean',TILE='tile65';

export const has4050_65=b=>b?.i===data.id&&b.p?.length===data.ring.n&&
  Math.hypot(b.p[0][0]-data.ring.p0[0],b.p[0][1]-data.ring.p0[1])<.35;

// The four walls in plan order with their openings, in wall metres.
export function layout4050_65(){
  const p=data.plan,win=data.window;
  const cx=p.reduce((s,q)=>s+q[0],0)/4,cz=p.reduce((s,q)=>s+q[1],0)/4;
  return data.walls.map((w,i)=>{
    const a=p[i],c=p[(i+1)%4],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const t=[(c[0]-a[0])/L,(c[1]-a[1])/L];
    let n=[-t[1],t[0]];
    if((a[0]-cx)*n[0]+(a[1]-cz)*n[1]<0)n=[-n[0],-n[1]];
    const cells=[];
    for(const row of ['lower','upper'])for(const u of w[row]){
      const [lo,hi]=win[row];
      cells.push({l:u-win.w/2,r:u+win.w/2,b:lo,t:hi,u,row,unverified:!!w.unverified?.[row]?.includes(u)});
    }
    return {i,a,c,L,t,n,street:!!w.street,cells,door:w.door??null};
  });
}

// Eaves ring and ridge of the hip, in plan metres and metres above the base.
export function roof4050_65(){
  const walls=layout4050_65(),o=data.roof.overhang;
  const eave=walls.map((w,i)=>{
    const v=walls[(i+3)%4];
    return [w.a[0]+w.n[0]*o[i]+v.n[0]*o[(i+3)%4],w.a[1]+w.n[1]*o[i]+v.n[1]*o[(i+3)%4]];
  });
  const mid=(a,c)=>[(a[0]+c[0])/2,(a[1]+c[1])/2];
  const half=Math.hypot(eave[2][0]-eave[1][0],eave[2][1]-eave[1][1])/2,t=walls[0].t;
  const s=mid(eave[0],eave[3]),e=mid(eave[1],eave[2]);
  return {eave,ridge:[[s[0]+t[0]*half,s[1]+t[1]*half],[e[0]-t[0]*half,e[1]-t[1]*half]],half,top:data.roof.ridge};
}

export function renderHouse4050_65(b,builder,dem,grid,addDoor,mats){
  if(!has4050_65(b))return false;
  const base=b.yg+.14,h=b.h,low=(b.y0??b.yg)-2.5-base;
  const paint=tint(data.wall.hex),stone=tint(data.plinth.hex),trim=tint(data.trimHex),win=data.window,c=win.casing;
  const {h:ph,out:po}=data.plinth,[c0,c1,cd]=data.cordon,[k0,k1,kd]=data.crown;
  const walls=layout4050_65();
  grid.addPolygon?.(data.plan.map(q=>[...q]));
  // Paving along the walls as for any house of this class, not towards the neighbour.
  buildingApron53(b,b.i,b.c,data.plan,data.walls.map(w=>w.party?1:0),null,dem,builder,null);

  for(const w of walls){
    const {a,t,n,L}=w,N=[n[0],0,n[1]],T=[t[0],0,t[1]],B=[-t[0],0,-t[1]];
    const P=(u,y,d)=>[a[0]+t[0]*u+n[0]*d,base+y,a[1]+t[1]*u+n[1]*d];
    const quad=(key,A,C,D,E,nn,w2,h2,color)=>builder.addQuad(key,A,C,D,E,[0,0],[w2/4,0],[w2/4,h2/4],[0,h2/4],nn,color);
    // A block standing on the wall face between d0 and d1.
    const box=(key,u0,u1,y0,y1,d0,d1,color)=>{
      quad(key,P(u0,y0,d1),P(u1,y0,d1),P(u1,y1,d1),P(u0,y1,d1),N,u1-u0,y1-y0,color);
      quad(key,P(u0,y1,d0),P(u1,y1,d0),P(u1,y1,d1),P(u0,y1,d1),[0,1,0],u1-u0,d1-d0,color);
      quad(key,P(u0,y0,d0),P(u1,y0,d0),P(u1,y0,d1),P(u0,y0,d1),[0,-1,0],u1-u0,d1-d0,color);
      quad(key,P(u0,y0,d0),P(u0,y0,d1),P(u0,y1,d1),P(u0,y1,d0),B,d1-d0,y1-y0,color);
      quad(key,P(u1,y0,d0),P(u1,y0,d1),P(u1,y1,d1),P(u1,y1,d0),T,d1-d0,y1-y0,color);
    };
    const groundAt=u=>dem.surfaceAt(a[0]+t[0]*u+n[0]*.4,a[1]+t[1]*u+n[1]*.4)-base;
    const door=w.door&&{l:w.door[0]-w.door[1]/2,r:w.door[0]+w.door[1]/2,g:groundAt(w.door[0])};
    if(door)door.t=door.g+w.door[2];

    // Stone plinth, left open at the door.
    for(const [l,r] of door?[[-po,door.l],[door.r,L+po]]:[[-po,L+po]]){
      quad(PLAIN,P(l,low,po),P(r,low,po),P(r,ph,po),P(l,ph,po),N,r-l,ph-low,stone);
      quad(PLAIN,P(l,ph,0),P(r,ph,0),P(r,ph,po),P(l,ph,po),[0,1,0],r-l,po,stone);
    }
    const lower=w.cells.filter(q=>q.row==='lower'),upper=w.cells.filter(q=>q.row==='upper');
    const joints=phase=>(x,y)=>[x/4.2,(y-phase)/data.wall.joint];
    const opening=door?[door.l,door.r,door.t]:null;
    if(w.street){
      perforatedWall(builder,a,t,N,L,base,ph,c0,lower,paint,RUSTIC,joints(data.wall.phase[0]),opening);
      // String course: ochre with a pale ledge on top.
      box(PLAIN,-cd*.5,L+cd*.5,c0,c1-.12,0,cd*.5,paint);
      box(PLAIN,-cd,L+cd,c1-.12,c1,0,cd,trim);
      perforatedWall(builder,a,t,N,L,base,c1,k0,upper,paint,FAINT,joints(data.wall.phase[1]));
      const step=k0+(k1-k0)*.6;
      box(PLAIN,-kd*.4,L+kd*.4,k0,k0+.1,0,kd*.4,trim);
      box(PLAIN,-kd*.3,L+kd*.3,k0+.1,step,0,kd*.3,paint);
      box(PLAIN,-kd,L+kd,step+.12,k1,0,kd,trim);
      box(PLAIN,-kd*.6,L+kd*.6,step,step+.12,0,kd*.6,paint);
      const {w:dw,gap,h:dh,out}=data.dentil,count=Math.floor((L-gap)/(dw+gap)),lead=(L-count*(dw+gap)+gap)/2;
      for(let k=0;k<count;k++){const u=lead+k*(dw+gap);box(PLAIN,u,u+dw,step-dh,step,kd*.3,out,trim);}
      // Corner blocks of the upper floor, long and short in turn.
      const Q=data.quoin,rows=Math.floor((k0-c1)/Q.h),rh=(k0-c1)/rows;
      for(let k=0;k<rows;k++){
        const len=k%2===w.i%2?Q.long:Q.short,y0=c1+k*rh+.02,y1=c1+(k+1)*rh-.03;
        box(PLAIN,-Q.out,len,y0,y1,0,Q.out,paint);
        box(PLAIN,L-(Q.long+Q.short-len),L+Q.out,y0,y1,0,Q.out,paint);
      }
      quad(PLAIN,P(0,k1,0),P(L,k1,0),P(L,h,0),P(0,h,0),N,L,h-k1,paint);
    }else{
      // The rear walls are smooth: the wall over the roof of the neighbour shows no joints (view 4050_1).
      perforatedWall(builder,a,t,N,L,base,ph,h,w.cells,paint,PLAIN,joints(data.wall.phase[0]),opening);
    }

    const depth=.14,bar=.05;
    for(const [j,q] of w.cells.entries()){
      const {l,r,b:lo,t:hi}=q,seed=w.i*40+j;
      builder.addQuad('sashPane',P(l,lo,-depth),P(r,lo,-depth),P(r,hi,-depth),P(l,hi,-depth),
        [seed,0],[seed+.999,0],[seed+.999,1],[seed,1],N,[.05,.085,.115]);
      // White reveals, sash frame, mullion and transom.
      quad(WHITE,P(l,lo,-depth),P(l,lo,0),P(l,hi,0),P(l,hi,-depth),T,depth,hi-lo);
      quad(WHITE,P(r,lo,-depth),P(r,lo,0),P(r,hi,0),P(r,hi,-depth),B,depth,hi-lo);
      quad(WHITE,P(l,hi,-depth),P(r,hi,-depth),P(r,hi,0),P(l,hi,0),[0,-1,0],r-l,depth);
      quad(WHITE,P(l,lo,-depth),P(r,lo,-depth),P(r,lo,0),P(l,lo,0),[0,1,0],r-l,depth);
      const cross=lo+(hi-lo)*win.transom,mid=(l+r)/2,d0=-depth,d1=-depth+.045;
      box(WHITE,l,l+bar,lo,hi,d0,d1);box(WHITE,r-bar,r,lo,hi,d0,d1);
      box(WHITE,l+bar,r-bar,lo,lo+bar,d0,d1);box(WHITE,l+bar,r-bar,hi-bar,hi,d0,d1);
      box(WHITE,mid-bar/2,mid+bar/2,lo+bar,hi-bar,d0,d1);
      box(WHITE,l+bar,r-bar,cross-bar/2,cross+bar/2,d0,d1);
      // Surround: jambs, head and sill.
      box(WHITE,l-c,l,lo,hi+c,0,.05);box(WHITE,r,r+c,lo,hi+c,0,.05);
      box(WHITE,l,r,hi,hi+c,0,.05);
      box(WHITE,l-c-.04,r+c+.04,lo-.1,lo,0,.1);
      if(!w.street||q.row!=='upper')continue;
      // Upper street windows: frieze, cornice and a low segmental pediment.
      const {w:pw,frieze,rise}=win.pediment,y0=hi+c+frieze,y1=y0+.06,cx=q.u,out=.1;
      box(WHITE,l-c,r+c,hi+c,y0,0,.05);
      box(WHITE,cx-pw/2,cx+pw/2,y0,y1,0,out+.02);
      const arc=k=>{const s=k/8*2-1;return [cx+s*pw/2,y1+rise*(1-s*s)];};
      for(let k=0;k<8;k++){
        const [xa,ya]=arc(k),[xb,yb]=arc(k+1);
        builder.addTri(WHITE,P(cx,y1,out),P(xa,ya,out),P(xb,yb,out),[.5,0],[k/8,.2],[(k+1)/8,.2],N);
        builder.addQuad(WHITE,P(xa,ya,0),P(xb,yb,0),P(xb,yb,out),P(xa,ya,out),[0,0],[.1,0],[.1,.05],[0,.05],[0,1,0],null,true);
      }
    }
    if(door){
      addDoor?.(...P(w.door[0],door.g,0),n[0],n[1],t[0],t[1],Math.atan2(n[0],n[1]),w.door[1],w.door[2]);
      box(WHITE,door.l-c,door.l,door.g,door.t+c,0,.05);box(WHITE,door.r,door.r+c,door.g,door.t+c,0,.05);
      box(WHITE,door.l,door.r,door.t,door.t+c,0,.05);
    }
  }

  // Hip roof on the eaves ring; the soffit takes the colour of the wall.
  const {eave,ridge,top}=roof4050_65();
  const tile=tint(data.roof.hex),at=([x,z],y)=>[x,base+y,z];
  const E=eave.map(q=>at(q,h)),R=ridge.map(q=>at(q,top));
  const slope=(p,q,...up)=>{
    const dx=q[0]-p[0],dz=q[2]-p[2],len=Math.hypot(dx,dz);
    const uv=v=>{
      const s=((v[0]-p[0])*dx+(v[2]-p[2])*dz)/len,run=((v[0]-p[0])*dz-(v[2]-p[2])*dx)/len;
      return [s/3.2,Math.hypot(run,v[1]-p[1])/data.roof.course];
    };
    const ring=[p,q,...up];
    for(let k=1;k+1<ring.length;k++)builder.addTri(TILE,ring[0],ring[k],ring[k+1],uv(ring[0]),uv(ring[k]),uv(ring[k+1]),[0,1,0],tile,true);
  };
  slope(E[0],E[1],R[1],R[0]);
  slope(E[1],E[2],R[1]);
  slope(E[2],E[3],R[0],R[1]);
  slope(E[3],E[0],R[0]);
  for(let i=0;i<4;i++){
    const j=(i+1)%4,p=data.plan;
    builder.addQuad(PLAIN,at(p[i],h),at(p[j],h),E[j],E[i],[0,0],[1,0],[1,.2],[0,.2],[0,-1,0],paint);
  }
  const [dx,dz]=walls[0].t,stack=tint(data.chimneyHex);
  for(const {at:[x,z],top:crest,size:[sw,sd]} of data.chimneys){
    roofBox(builder,{x,z,dx,dz},0,0,base+h+1,base+crest-.12,sw,sd,PLAIN,stack);
    roofBox(builder,{x,z,dx,dz},0,0,base+crest-.12,base+crest,sw+.12,sd+.12,PLAIN,stack);
  }
  const {at:[hx,hz],top:hatch,size:[hw,hd],hex}=data.hatch;
  roofBox(builder,{x:hx,z:hz,dx,dz},0,0,base+h+1,base+hatch,hw,hd,PLAIN,tint(hex));
  return true;
}

// Neutral maps tinted through vertex colours like the plain render:
// the wall with one joint per unit of v, the roof with one course of tiles.
export function house4050Materials65(THREE,anisotropy){
  const strip=stops=>{
    const cv=document.createElement('canvas');
    cv.width=8;cv.height=64;
    const ctx=cv.getContext('2d'),g=ctx.createLinearGradient(0,0,0,64);
    for(const [s,k] of stops)g.addColorStop(s,k);
    ctx.fillStyle=g;
    ctx.fillRect(0,0,8,64);
    const map=new THREE.CanvasTexture(cv);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=anisotropy;
    return new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,roughness:.85});
  };
  return {
    [RUSTIC]:strip([[0,'#dcdcdc'],[.06,'#f4f4f4'],[.84,'#f0f0f0'],[.9,'#bcbcbc'],[.93,'#5e5e5e'],[.985,'#6c6c6c'],[1,'#a8a8a8']]),
    // Upper floor: a fine line where the ground floor has a deep joint.
    [FAINT]:strip([[0,'#e4e4e4'],[.9,'#e6e6e6'],[.95,'#b4b4b4'],[1,'#d8d8d8']]),
    [TILE]:strip([[0,'#f2f2f2'],[.7,'#e2e2e2'],[.9,'#cfcfcf'],[.94,'#9a9a9a'],[1,'#b4b4b4']])
  };
}
