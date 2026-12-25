// v54. The rendered ground is a triangle mesh of 15.75 m quads, 3.94 m
// where it is subdivided. Streets, pavements and lots are designed on the
// bilinear height field and on the level cross-section of each street, so
// the two disagree between the mesh nodes: v53 left 1 056 m2 of pavement
// under the grass. This module answers the height of the mesh that is
// actually drawn and, once every paved surface exists, trims the mesh
// below each of them. Only ground that covers a paved surface moves.

// Flat surfaces a person walks or drives on. Lawns, ballast and water
// belong to other parts of the model and keep their own rules.
const PAVED=['sidewalk','roadPlain','roadMarked','parkingLot','westTrail','cycleway','cobble',
  'hlavneRoadGranite','hlavnePlazaGranite','bayMark','roadGravel54','roadEarth54','roadSett54','roadLight54','lotAsphalt54','lotPavers54','bayLine54'];
const DETECT=.025;  // ground closer than this below a surface shows through
const CLEAR=.05;    // where it does, it is taken this far below
const DEEP=1.6;     // a surface this far under the ground is not a street on it

export function terrainFit54({pos,idx,cols,qCols,qRows,extra,half,step,SUB,quadPatch,insetRange,lock,seamSnaps,count}){
  // The three local insets have their own triangles. Everything else is
  // two triangles per quad on the diagonal 00-11, coarse or 4 x 4.
  const insetTris=new Map();
  for(let i=insetRange[0];i<insetRange[1];i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    const x=(pos[3*a]+pos[3*b]+pos[3*c])/3,z=(pos[3*a+2]+pos[3*b+2]+pos[3*c+2])/3;
    const q=Math.floor((z+half)/step)*qCols+Math.floor((x+half)/step+extra);
    if(!insetTris.has(q))insetTris.set(q,[]);
    insetTris.get(q).push(i);
  }
  const V=new Int32Array(3),L=new Float64Array(3);
  function locate(x,z){
    const fc=(x+half)/step+extra,fr=(z+half)/step,c=Math.floor(fc),r=Math.floor(fr);
    if(c<0||r<0||c>=qCols||r>=qRows)return false;
    const q=r*qCols+c,k=quadPatch[q];
    let u=fc-c,v=fr-r,a,b,d,e;
    if(k===-2){
      for(const i of insetTris.get(q)||[]){
        const A=idx[i],B=idx[i+1],C=idx[i+2];
        const ax=pos[3*A],az=pos[3*A+2],bx=pos[3*B],bz=pos[3*B+2],cx=pos[3*C],cz=pos[3*C+2];
        const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
        if(!det)continue;
        const l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det,l3=1-l1-l2;
        if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;
        V[0]=A;V[1]=B;V[2]=C;L[0]=l1;L[1]=l2;L[2]=l3;
        return true;
      }
      return false;
    }
    if(k<0){a=r*cols+c;b=a+1;d=a+cols;e=d+1;}
    else{
      const su=Math.min(SUB-1,Math.floor(u*SUB)),sv=Math.min(SUB-1,Math.floor(v*SUB));
      u=u*SUB-su;v=v*SUB-sv;
      a=k+sv*(SUB+1)+su;b=a+1;d=a+SUB+1;e=d+1;
    }
    if(v>=u){V[0]=a;V[1]=d;V[2]=e;L[0]=1-v;L[1]=v-u;L[2]=u;}
    else{V[0]=a;V[1]=b;V[2]=e;L[0]=1-u;L[1]=u-v;L[2]=v;}
    return true;
  }
  const topAt=(x,z)=>locate(x,z)?L[0]*pos[3*V[0]+1]+L[1]*pos[3*V[1]+1]+L[2]*pos[3*V[2]+1]:null;

  // Patches repeat the nodes on their shared edges, and a patch beside a
  // coarse quad hangs its edge on that quad's two corners. Move every copy
  // of a node together and every hanging node with its corners, so the
  // trimmed mesh stays closed.
  function fitUnder(root,mats,log=null){const T0=Date.now();
    const paved=new Set(PAVED.map(k=>mats[k]).filter(Boolean));
    const snapOf=new Int32Array(count).fill(-1);
    for(let i=0;i<seamSnaps.length;i+=4)snapOf[seamSnaps[i]]=i;
    const rep=new Int32Array(count),first=new Map();
    for(let k=0;k<count;k++){
      if(lock[k]){rep[k]=k;continue;}
      const key=Math.round(pos[3*k]*16)*2097152+Math.round(pos[3*k+2]*16);
      const f=first.get(key);
      if(f===undefined){first.set(key,k);rep[k]=k;}else rep[k]=f;
    }
    const cv=[],cl=[],cs=[0],cy=[];
    const terms=new Map();
    const add=(k,l)=>{
      if(l<=1e-9)return;
      const s=snapOf[k];
      if(s>=0){
        const t=seamSnaps[s+3];
        add(seamSnaps[s+1],l*(1-t));add(seamSnaps[s+2],l*t);
        return;
      }
      const r=rep[k];
      terms.set(r,(terms.get(r)||0)+l);
    };
    let samples=0,deep=0;
    const deepAt=[];
    root.traverse(m=>{
      if(!m.isMesh||!paved.has(m.material)||!m.geometry?.index)return;
      const p=m.geometry.attributes.position.array,id=m.geometry.index.array;
      for(let t=0;t<id.length;t+=3){
        const a=3*id[t],b=3*id[t+1],c=3*id[t+2];
        const ax=p[a],ay=p[a+1],az=p[a+2],bx=p[b],by=p[b+1],bz=p[b+2],cx=p[c],cy0=p[c+1],cz=p[c+2];
        const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy0-ay,vz=cz-az;
        const ny=Math.abs(uz*vx-ux*vz);
        // Kerb faces and steps are walls, not surfaces.
        if(ny<.8*Math.hypot(uy*vz-uz*vy,ny,ux*vy-uy*vx)||ny<1e-4)continue;
        const size=Math.max(Math.hypot(ux,uz),Math.hypot(vx,vz),Math.hypot(cx-bx,cz-bz));
        const n=Math.min(48,Math.max(1,Math.ceil(size/.8)));
        for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
          const s=i/n,w=j/n,x=ax+ux*s+vx*w,z=az+uz*s+vz*w,y=ay+uy*s+vy*w;
          if(!locate(x,z))continue;
          samples++;
          const g=L[0]*pos[3*V[0]+1]+L[1]*pos[3*V[1]+1]+L[2]*pos[3*V[2]+1];
          if(g<=y-DETECT)continue;
          if(g>y+DEEP){deep++;if(deepAt.length<400)deepAt.push([x,z,g-y]);continue;}
          terms.clear();
          add(V[0],L[0]);add(V[1],L[1]);add(V[2],L[2]);
          for(const [k,l] of terms){cv.push(k);cl.push(l);}
          cs.push(cv.length);cy.push(y-CLEAR);
        }
      }
    });
    const N=cy.length;
    let moved=0;
    const before=log?new Map():null;
    for(let round=0;round<12;round++){
      let worst=0;
      for(let n=0;n<N;n++){
        let g=0,q=0;
        for(let i=cs[n];i<cs[n+1];i++){g+=cl[i]*pos[3*cv[i]+1];q+=cl[i]*cl[i];}
        const over=g-cy[n];
        if(over<=1e-4)continue;
        if(over>worst)worst=over;
        // The last rounds lower the whole triangle, which always suffices.
        const all=round>=9;
        for(let i=cs[n];i<cs[n+1];i++){
          if(before&&!before.has(cv[i]))before.set(cv[i],pos[3*cv[i]+1]);
          pos[3*cv[i]+1]-=all?over:over*cl[i]/q;
        }
        moved++;
      }
      if(worst<=1e-4)break;
    }
    for(let k=0;k<count;k++)if(rep[k]!==k)pos[3*k+1]=pos[3*rep[k]+1];
    for(let i=0;i<seamSnaps.length;i+=4){
      const t=seamSnaps[i+3];
      pos[3*seamSnaps[i]+1]=pos[3*seamSnaps[i+1]+1]*(1-t)+pos[3*seamSnaps[i+2]+1]*t;
    }
    if(log){
      let nodes=0,sum=0,max=0;
      for(const [k,y] of before){const d=y-pos[3*k+1];if(d>.005){nodes++;sum+=d;if(d>max)max=d;}}
      log({ms:Date.now()-T0,samples,covered:N,deep,deepAt,nodes,mean:nodes?sum/nodes:0,max,
        lowered:[...before].map(([k,y])=>[pos[3*k],pos[3*k+2],y-pos[3*k+1]]).filter(q=>q[2]>.005)});
    }
    return N>0;
  }
  return {topAt,fitUnder};
}
