// v55. Whole parking lots measured on the 2024 orthophoto
// (scripts/parking55/build.py, data in parking-lots55.json). Each lot is one
// continuous surface inside its measured outline, laid on the rendered
// ground and kept under the modelled aisles; on it the rows of stalls
// (their own paving where the photo shows it, a line between neighbouring
// stalls at the measured pitch) and the planted islands. Nothing is drawn
// outside a measured outline.
import data from '../data/parking-lots55.json' with {type:'json'};

const KEY={asphalt:'roadPlain',pavers:'sidewalk',concrete:'sidewalk'};
// The road and paving materials blend in the blurred survey raster (parked
// cars and all) wherever the map v coordinate is >= 0; the lot is drawn clean,
// so its v is shifted below zero (the textures repeat).
const V0=2000;
const TILE={roadPlain:11,sidewalk:4.2,parkLawn:8,curbConcrete:2};

function inside(poly,x,z){
  let c=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [xi,zi]=poly[i],[xj,zj]=poly[j];
    if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;
  }
  return c;
}
const boxes=data.lots.map(({outline})=>{
  const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]);
  return [Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
});

// True where a measured lot covers the point: older rectangles drawn for the
// same lot give way to it.
export function inLot55(x,z){
  for(let i=0;i<data.lots.length;i++){
    const b=boxes[i];
    if(x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]&&inside(data.lots[i].outline,x,z))return true;
  }
  return false;
}

export function addParkingLots55(builder,dem,topAt,blocked,roadY,triangulate){
  const ground=(x,z)=>topAt?.(x,z)??dem.heightAt(x,z);
  // the base stays under every modelled road, everything on it stays above
  const at=(x,z,lift)=>{
    let y=ground(x,z)+lift;
    const ry=roadY?.(x,z);
    if(ry!=null){
      if(lift<.12)y=Math.min(y,ry-.03);
      else y=Math.max(y,ry+.012+(lift-.15));
    }
    return [x,y,z];
  };
  // (the road and paving materials take no vertex colour, so the colour read off the
  // photo - `tint` in the data - is recorded but not drawn)
  const fill=(key,poly,lift,maxEdge=4,clip=true,rgb=null)=>{
    const t=TILE[key]||6,lim=maxEdge*maxEdge;
    const tri=(a,b,c,depth)=>{
      const d=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2,ab=d(a,b),bc=d(b,c),ca=d(c,a);
      if(depth<9&&Math.max(ab,bc,ca)>lim){
        if(bc>=ab&&bc>=ca)[a,b,c]=[b,c,a];else if(ca>=ab)[a,b,c]=[c,a,b];
        const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        tri(a,m,c,depth+1);tri(m,b,c,depth+1);return;
      }
      if(clip&&blocked?.((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3))return;
      builder.addTri(key,at(a[0],a[1],lift),at(b[0],b[1],lift),at(c[0],c[1],lift),
        [a[0]/t,a[1]/t-V0],[b[0]/t,b[1]/t-V0],[c[0]/t,c[1]/t-V0],[0,1,0],rgb);
    };
    for(const [i,j,k] of triangulate(poly)){
      let a=poly[i],b=poly[j],c=poly[k];
      // upward-facing winding
      if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0)[b,c]=[c,b];
      tri(a,b,c,0);
    }
  };
  const strip=(key,x1,z1,x2,z2,w,lift)=>{
    const L=Math.hypot(x2-x1,z2-z1);
    if(L<.2)return;
    const dx=(x2-x1)/L,dz=(z2-z1)/L,n=Math.max(1,Math.ceil(L/2));
    for(let i=0;i<n;i++){
      const s0=L*i/n,s1=L*(i+1)/n,cx=x1+dx*(s0+s1)/2,cz=z1+dz*(s0+s1)/2;
      if(blocked?.(cx,cz))continue;
      const P=(s,o)=>at(x1+dx*s-dz*o,z1+dz*s+dx*o,lift);
      builder.addQuad(key,P(s0,-w),P(s0,w),P(s1,w),P(s1,-w),[0,0],[0,1],[.1,1],[.1,0],[0,1,0]);
    }
  };
  let stalls=0;
  for(const lot of data.lots){
    fill(KEY[lot.surface]||'roadPlain',lot.outline,.10,4,true,null);
    for(const p of lot.patches||[])fill(KEY[p.surface]||'sidewalk',p.poly,.15,3,true,null);
    for(const row of lot.rows){
      const [x1,z1]=row.a,[x2,z2]=row.b,[nx,nz]=row.n,L=Math.hypot(x2-x1,z2-z1);
      const dx=(x2-x1)/L,dz=(z2-z1)/L,d=row.depth;
      if(row.surface)fill(KEY[row.surface],[[x1,z1],[x2,z2],[x2+nx*d,z2+nz*d],[x1+nx*d,z1+nz*d]],.15,3,true,null);
      if(!row.lines)continue;
      const mark='bayMark',w=.06;
      // skew: how far the back end of a line is shifted along the row (angled stalls)
      const sk=row.skew||0;
      for(let k=0;k<=row.stalls;k++){
        const s=row.start+k*row.pitch;
        strip(mark,x1+dx*s+nx*.1,z1+dz*s+nz*.1,x1+dx*(s+sk)+nx*(d-.1),z1+dz*(s+sk)+nz*(d-.1),w,.165);
      }
      if(row.back)strip(mark,x1+dx*(row.start+sk)+nx*d,z1+dz*(row.start+sk)+nz*d,
        x1+dx*(row.start+sk+row.stalls*row.pitch)+nx*d,z1+dz*(row.start+sk+row.stalls*row.pitch)+nz*d,w,.165);
      stalls+=row.stalls;
    }
    for(const isl of lot.islands||[]){
      // kerb 0.15 m wide around a planted (or paved) top
      const o=isl.poly,q=isl.inner,n=o.length;
      fill(isl.top==='lawn'?'parkLawn':'sidewalk',q,.24,3,false);
      for(let i=0;i<n;i++){
        const j=(i+1)%n,a=o[i],b=o[j];
        builder.addQuad('curbConcrete',at(a[0],a[1],.24),at(b[0],b[1],.24),at(q[j][0],q[j][1],.24),at(q[i][0],q[i][1],.24),
          [0,0],[1,0],[1,.1],[0,.1],[0,1,0]);
        const a0=at(a[0],a[1],.10),b0=at(b[0],b[1],.10),a1=at(a[0],a[1],.24),b1=at(b[0],b[1],.24);
        a0[1]-=.08;b0[1]-=.08;
        const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
        builder.addQuad('curbConcrete',a0,b0,b1,a1,[0,0],[L/2,0],[L/2,.1],[0,.1],null);
        builder.addQuad('curbConcrete',b0,a0,a1,b1,[0,0],[L/2,0],[L/2,.1],[0,.1],null);
      }
    }
  }
  return stalls;
}
