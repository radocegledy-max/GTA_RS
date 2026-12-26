// Garages of the town by rows. src/data/garages78.json keeps
//   rows   what the street photograph of a row shows: wall, plinth, eave
//   gates  the leaf of one garage: [kind, colour, foto|odhad, view]
//   walls  the paint of one garage
//   roofs  one roof over a run of garages, fitted on the airborne scan:
//          planes y = a + b·u + c·v (the lowest counts), u along the row
//          and v inwards from o; ids: a letter for every wall,
//          f gate side, o outside, n another garage, s same roof
// Kinds of leaf: V up-and-over with upright ribs, H sectional or rolling
// with level slats, P plain, D two plain leaves, K two leaves with pressed
// diamonds, C two leaves glazed at the top, W boarded with a brace,
// B boarded; 0 the wall has no gate.
import * as THREE from 'three';
import earcut from 'earcut';
import data from '../data/garages78.json' with {type:'json'};
import {linear69,settled69,tint69} from './wallColors69.js';

const rowOf=new Map(),roofOf=new Map();
for(const r of data.rows)for(const i of r.ids)rowOf.set(i,r);
for(const r of data.roofs)for(const [i,sides] of Object.entries(r.ids))roofOf.set(+i,{roof:r,sides});

const paint=hex=>tint69('#'+hex);
const level=(p,u,v)=>p[0]+p[1]*u+p[2]*v;
function heights(roof){
  const [ox,oz]=roof.o,[nx,nz]=roof.n;
  const at=([x,z])=>[(x-ox)*-nz+(z-oz)*nx,-((x-ox)*nx+(z-oz)*nz)];
  return q=>{const [u,v]=at(q);return Math.min(...roof.p.map(p=>level(p,u,v)));};
}

export function useGarages78(models){
  for(const b of models){
    if(b.c!=='garage')continue;
    const row=rowOf.get(b.i),own=data.walls[b.i]??row?.wall;
    if(own){b.wall78=own;settled69.add(b.i);}
    if(row)b.row78=row;
    if(data.gates[b.i])b.gate78=data.gates[b.i];
    const q=roofOf.get(b.i);
    if(!q||q.sides.length!==b.p.length||b.ho?.length)continue;
    const at=heights(q.roof),top=b.p.map(at),low=Math.min(...top),high=Math.max(...top);
    // The levels of the scan hold only on the surveyed ground.
    if(low-b.yg-.14<1.75)continue;
    b.roof78=q;
    b.h=+(low-b.yg-.14).toFixed(3);
    b.sectionEave=b.h;
    b.rise=high-low;
    b.surveyRidge=b.h+b.rise;
    b.rf={m:'shed'};
    b.estimate={source:'scan',h:b.h};
    for(const k of ['garageSlope','garageGable','roofMesh53','slopePaint','roof46'])delete b[k];
    if(row?.cover){
      const [kind,colour]=row.cover;
      if(kind==='tile'&&b.r!=='roofTerra'&&b.r!=='roofBrownTile'){b.r='roofTerra';delete b.photoRoof;}
      if(kind==='bitumen')b.r='roofBitumen';
      if(kind==='sheet')b.sheet78=linear69('#'+colour).map(v=>v/1.1);
    }
  }
}

// Paint of the walls and height of the wall over the gate.
// [colour, its edges, colour of the others] when the paint ends at a corner.
export function wall78(b,i){
  const q=b.wall78;
  if(!q)return undefined;
  if(typeof q==='string')return paint(q);
  return paint(q[1].includes(i)?q[0]:q[2]);
}
export function gateTop78(b,i){
  if(!b.roof78)return null;
  const at=heights(b.roof78.roof);
  return Math.min(at(b.p[i]),at(b.p[(i+1)%b.p.length]));
}

function clip(poly,f){
  const out=[];
  poly.forEach((a,i)=>{
    const c=poly[(i+1)%poly.length],p=f(a),q=f(c);
    if(p<=1e-9)out.push(a);
    if(p*q<-1e-16){const t=p/(p-q);out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]);}
  });
  return out;
}

// The roof reaches over the outer walls; over a wall shared with the next
// garage it runs on without a seam.
function spread(ring,sides,over){
  const n=ring.length,lines=ring.map((a,i)=>{
    const c=ring[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1])||1,m=[-(c[1]-a[1])/L,(c[0]-a[0])/L];
    return {m,d:m[0]*a[0]+m[1]*a[1]+(over[sides[i]]??0)};
  });
  return ring.map((q,i)=>{
    const a=lines[(i+n-1)%n],b=lines[i],D=a.m[0]*b.m[1]-a.m[1]*b.m[0];
    if(Math.abs(D)<.2)return [q[0]+b.m[0]*(over[sides[i]]??0),q[1]+b.m[1]*(over[sides[i]]??0)];
    return [(a.d*b.m[1]-b.d*a.m[1])/D,(b.d*a.m[0]-a.d*b.m[0])/D];
  });
}

const DARK=[.045,.043,.043];
export function renderRoof78(b,builder,yTop,key,rgb,walls,wallRgb){
  const q=b.roof78;
  if(!q)return false;
  const {roof,sides}=q,row=b.row78,at=heights(roof),lift=yTop-(b.yg+.14+b.h);
  const [ox,oz]=roof.o,[nx,nz]=roof.n;
  const uv=(x,z)=>[(x-ox)*-nz+(z-oz)*nx,-((x-ox)*nx+(z-oz)*nz)];
  const y=(x,z)=>at([x,z])+lift;
  const over={f:.13,o:.06},ring=spread(b.p,sides,over);
  const material=b.sheet78?'sheet53':key,colour=b.sheet78??rgb;
  const planes=roof.p,deck=.02;
  planes.forEach((p,k)=>{
    let part=ring;
    planes.forEach((o,m)=>{if(m!==k)part=clip(part,([x,z])=>{const [u,v]=uv(x,z);return level(p,u,v)-level(o,u,v);});});
    if(part.length<3)return;
    const ids=earcut(part.flat());
    const pt=([x,z])=>{const [u,v]=uv(x,z);return [x,level(p,u,v)+lift+deck,z];};
    const st=([x,z])=>{const [u,v]=uv(x,z);return b.sheet78?[u/4.2,v/4.2]:[u/3,v/3];};
    for(let t=0;t<ids.length;t+=3){
      const [a,c,d]=[part[ids[t]],part[ids[t+1]],part[ids[t+2]]];
      builder.addTri(material,pt(a),pt(d),pt(c),st(a),st(d),st(c),[0,1,0],colour,true);
    }
  });
  const edge=row?.fascia?paint(row.fascia):row?.cover||row?DARK:null,eave=row?.fascia?.14:.07;
  const gutter=row?.gutter?paint(row.gutter):null;
  b.p.forEach((a,i)=>{
    const side=sides[i];
    if(side==='s')return;
    const n=b.p.length,c=b.p[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    if(L<.02)return;
    const out=[-(c[1]-a[1])/L,0,(c[0]-a[0])/L],tone=walls?.[i]?.tint??wallRgb;
    // Break the line where two planes of the roof meet.
    const cuts=[0,1];
    for(let k=0;k<planes.length;k++)for(let m=k+1;m<planes.length;m++){
      const f=p=>{const [u,v]=uv(...p);return level(planes[k],u,v)-level(planes[m],u,v);},s=f(a),t=f(c);
      if(s*t<0)cuts.push(s/(s-t));
    }
    cuts.sort((p,r)=>p-r);
    const A=ring[i],C=ring[(i+1)%n],mix=(p,r,t)=>[p[0]+(r[0]-p[0])*t,p[1]+(r[1]-p[1])*t];
    for(let k=0;k+1<cuts.length;k++){
      const [s,t]=[cuts[k],cuts[k+1]];
      if(t-s<1e-4)continue;
      const p=mix(a,c,s),r=mix(a,c,t),yp=y(...p)+deck,yr=y(...r)+deck;
      builder.addQuad('plasterClean',[p[0],yTop,p[1]],[r[0],yTop,r[1]],[r[0],yr,r[1]],[p[0],yp,p[1]],
        [s*L/4.2,0],[t*L/4.2,0],[t*L/4.2,(yr-yTop)/4.2],[s*L/4.2,(yp-yTop)/4.2],out,side==='o'&&row?.gable?paint(row.gable):tone);
      if(side==='n')continue;
      const verge=side==='o'&&b.sheet78&&!row.fascia,drop=verge?.14:eave,e=verge?paint(row.cover[1]):edge??tone;
      const P=mix(A,C,s),Q=mix(A,C,t),hp=y(...P)+deck,hq=y(...Q)+deck;
      builder.addQuad('plasterClean',[P[0],hp-drop,P[1]],[Q[0],hq-drop,Q[1]],[Q[0],hq,Q[1]],[P[0],hp,P[1]],
        [0,0],[1,0],[1,.03],[0,.03],out,e);
      builder.addQuad('plasterClean',[p[0],hp-drop,p[1]],[r[0],hq-drop,r[1]],[Q[0],hq-drop,Q[1]],[P[0],hp-drop,P[1]],
        [0,0],[1,0],[1,.03],[0,.03],[0,-1,0],e.map(v=>v*.7));
    }
    // A gutter hangs only along the low, level eave.
    if(!gutter||cuts.length>2||(side!=='f'&&side!=='o'))return;
    const ya=y(...A),yc=y(...C),mid=y((a[0]+c[0])/2-out[0],(a[1]+c[1])/2-out[2]);
    if(Math.abs(ya-yc)>.05*L||mid<(ya+yc)/2+.015)return;
    const w=.1,g=(p,d,h)=>[p[0]+out[0]*d,h,p[1]+out[2]*d];
    const [h0,h1]=[ya+deck-.03,yc+deck-.03];
    const face=(p,r,s,t,m,c)=>builder.addQuad('plasterClean',p,r,s,t,[0,0],[1,0],[1,.03],[0,.03],m,c);
    face(g(A,w,h0-.09),g(C,w,h1-.09),g(C,w,h1),g(A,w,h0),out,gutter);
    face(g(A,0,h0-.09),g(C,0,h1-.09),g(C,w,h1-.09),g(A,w,h0-.09),[0,-1,0],gutter);
    // The pipe at the end of the row where the photograph shows it.
    if(row.pipe===b.i&&side==='f')for(const [p,k] of [[a,(i+n-1)%n],[c,(i+1)%n]]){
      if(sides[k]!=='o')continue;
      const s=p===a?1:-1,u=[(c[0]-a[0])/L*s,(c[1]-a[1])/L*s],bot=yTop-b.h,q=(d,o,h)=>[p[0]+u[0]*d+out[0]*o,h,p[1]+u[1]*d+out[2]*o];
      for(const [d,m] of [[.02,-1],[.1,1]])face(q(d,.01,bot),q(d,.09,bot),q(d,.09,h0),q(d,.01,h0),[u[0]*m,0,u[1]*m],gutter);
      face(q(.02,.09,bot),q(.1,.09,bot),q(.1,.09,h0),q(.02,.09,h0),out,gutter);
    }
    face(g(A,0,h0-.02),g(C,0,h1-.02),g(C,w,h1-.02),g(A,w,h0-.02),[0,1,0],gutter.map(v=>v*.45));
  });
  return true;
}

// A smooth painted plinth where the photograph shows one.
export function plinth78(b,i,builder,yStreet,dem){
  const q=b.row78?.plinth;
  if(!q)return;
  const sides=b.roof78?.sides;
  if(sides&&(sides[i]==='s'||sides[i]==='n'))return;
  const a=b.p[i],c=b.p[(i+1)%b.p.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
  if(L<.3)return;
  const n=[-(c[1]-a[1])/L,0,(c[0]-a[0])/L],k=Math.max(1,Math.ceil(L/3)),d=.012,rgb=paint(q[0]);
  const at=t=>{
    const x=a[0]+(c[0]-a[0])*t+n[0]*d,z=a[1]+(c[1]-a[1])*t+n[2]*d;
    return [x,Math.max(yStreet,dem.surfaceAt(x+n[0]*.1,z+n[2]*.1)),z];
  };
  for(let j=0;j<k;j++){
    const p=at(j/k),r=at((j+1)/k);
    builder.addQuad('plasterClean',[p[0],p[1]-.5,p[2]],[r[0],r[1]-.5,r[2]],[r[0],r[1]+q[1],r[2]],[p[0],p[1]+q[1],p[2]],
      [0,0],[L/k/4.2,0],[L/k/4.2,.1],[0,.1],n,rgb);
  }
}

// Leaves: a small map of light and shadow per kind, tinted per gate.
const W=256,H=208;
function leaf(kind){
  const px=new Uint8Array(W*H*4);
  const line=(d,w)=>Math.abs(d)<w;
  for(let y=0,k=0;y<H;y++)for(let x=0;x<W;x++,k+=4){
    let g=.9;
    const edge=Math.min(x,W-1-x),v=y/H,half=x%(W/2),two='DKCWB'.includes(kind);
    if(kind==='V'){const r=x%9;g=r===0?.72:r===1?.97:.91;if(line(y-H*.5,1))g*=.86;}
    if(kind==='H'){const r=y%(H/5);g=r<1?.62:r<2.5?.99:.91-.03*(r/(H/5));if(r>H/10-1&&r<H/10+1)g*=.95;}
    if(kind==='K'){
      const s=half/(W/2),t=v,cx=Math.abs(s-.5)*2,cy=Math.abs((t*2)%1-.5)*2,m=cx+cy;
      g=line(m-.92,.035)?.7:m<.88?(s<.5?.96:.86)+((t*2)%1>.5?.03:-.03):.9;
      if(half<5||half>W/2-6||t<.025||t>.975)g=.88;
    }
    if(kind==='C'&&v>.72&&v<.93&&half>14&&half<W/2-14)g=line((half-W/4),2)||line(v-.825,.008)?.8:.2+.12*(v-.72);
    if(kind==='W'){
      g=x%16<1?.62:.88+.05*Math.sin(Math.floor(x/16)*4.3);
      const s=half/(W/2);if(line(v-.12,.04)||line(v-.86,.04)||line(v-.12-(x<W/2?s:1-s)*.74,.045))g=1;
    }
    if(kind==='B')g=x%14<1?.58:.87+.07*Math.sin(Math.floor(x/14)*5.1);
    if(two){
      if(line(x-W/2,1.2))g=.34;else if(x>W/2+1&&x<W/2+4)g=.97;
      if((edge<4)&&(line(v-.2,.03)||line(v-.8,.03)))g=.5;
    }
    // handle and shadow of the lintel and jambs
    const hx=two?W/2+9:W/2;
    if(line(x-hx,two?2.5:6)&&line(v-(kind==='V'||kind==='P'?.36:.45),.014))g=.2;
    g*=y>H-7?.6+.05*(H-1-y):1;
    if(edge<2||y<2)g*=.55;
    if(v<.05)g*=.93;
    const c=Math.round(255*Math.min(1,Math.max(0,g)));
    px[k]=px[k+1]=px[k+2]=c;px[k+3]=255;
  }
  const map=new THREE.DataTexture(px,W,H);
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true;
  return new THREE.MeshStandardMaterial({name:'gate78'+kind,map,roughness:'WB'.includes(kind)?.85:.55,metalness:.08});
}

export function createGates78(Pool){
  const pools=new Map(),frames=new Pool(),tints=new Map(),frameTints=[];
  return {
    // True when the gate is drawn here (or the wall is known to have none).
    push(b,i,x0,z0,tx,tz,along,width,height,base){
      const q=b.gate78;
      if(!q)return false;
      const [kind,colour]=q;
      if(kind==='0')return true;
      if(!pools.has(kind)){pools.set(kind,new Pool());tints.set(kind,[]);}
      // Without a measured opening the pier takes its share of the bay as on
      // the photographs: 27 % beside single leaves, 18 % beside double ones.
      if(!b.surveyGates?.[i]&&!b.photoGateSpans?.[i]){
        const single='VHP'.includes(kind);
        width=Math.min(width,(width+.34)*(single?.73:.82));
        if(single)height=Math.min(height,2.2);
      }
      const nx=-tz,nz=tx,x=x0+tx*along,z=z0+tz*along,y=base+height/2,angle=Math.atan2(nx,nz);
      const rgb=linear69('#'+colour);
      pools.get(kind).pushBox(x+.02*nx,y,z+.02*nz,width,height,.05,angle);
      tints.get(kind).push(rgb.map(v=>v));
      const f=rgb.map(v=>v*.62),t=.05;
      for(const s of [-1,1]){
        const u=s*(width/2+t/2);
        frames.pushBox(x+.02*nx+tx*u,y,z+.02*nz+tz*u,t,height,.075,angle);frameTints.push(f);
      }
      frames.pushBox(x+.02*nx,base+height+t/2,z+.02*nz,width+2*t,t,.075,angle);frameTints.push(f);
      return true;
    },
    addTo(root,box){
      const c=new THREE.Color(),add=(pool,mat,list)=>{
        // Cells of the large pool would lose the order of the tints: one mesh.
        const mesh=pool.buildMesh(box,mat,true,true);
        if(!mesh)return;
        list.forEach((v,k)=>mesh.setColorAt(k,c.setRGB(...v)));
        mesh.name=mat.name;
        root.add(mesh);
      };
      for(const [kind,pool] of pools)add(pool,leaf(kind),tints.get(kind));
      add(frames,new THREE.MeshStandardMaterial({name:'gateFrame78',roughness:.6}),frameTints);
    }
  };
}
