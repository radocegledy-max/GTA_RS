import {MeshStandardMaterial} from 'three';

// The separately mapped footways and links on Sobôtka pass through road
// nodes. Seat them a little below the asphalt so a crossing never creates
// a 3D kerb in a travel lane. Keep mapped traffic islands between crossings.
const up=[0,1,0];
export function addMappedWalks(builder,dem,mats,walks,zebra){
  if (!walks?.length) return;
  if (!mats.westTrail) mats.westTrail=new MeshStandardMaterial({
    color:0xb39c77,roughness:1,map:mats.roadPlain?.map??null,normalMap:mats.roadPlain?.normalMap??null
  });
  // Match the triangular ground rendered by city.js. On the hillside a
  // bilinear DEM sample can sit several centimetres beneath this diagonal.
  const step=dem.span/(dem.res-1)*.5;
  function grade(x,z){
    const a=step*Math.floor(x/step),b=step*Math.floor(z/step);
    const u=(x-a)/step,v=(z-b)/step;
    const mid=u>v?dem.heightAt(a+step,b):dem.heightAt(a,b+step);
    return (1-Math.max(u,v))*dem.heightAt(a,b)+Math.min(u,v)*dem.heightAt(a+step,b+step)
      +Math.abs(u-v)*mid;
  }
  for (const {p,width,surface,zebra:marked} of walks) {
    const field=surface==='earth'||surface==='grass';
    const key=field?'westTrail':surface==='asphalt'?'roadPlain':'sidewalk';
    const rise=field ? .038 : .126;
    const at=(x,z)=>[x,grade(x,z)+rise,z];
    const uv=q=>[q[0]/2.2,q[2]/2.2];
    let last;
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[a,b]=p[i],dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
      if(L<.01)continue;
      const nx=-dz*width/(2*L),nz=dx*width/(2*L),steps=Math.ceil(L/(field ? .85 : 1.5));
      let left=at(x+nx,z+nz),right=at(x-nx,z-nz);
      // A bend is made from the two actual corner cuts. Only close the
      // outside wedge. A miter could stick through the next building.
      if(last){
        const o=at(x,z),positive=last.nx*nz-last.nz*nx>0;
        const u=positive?last.right:last.left,v=positive?right:left;
        builder.addTri(key,o,u,v,uv(o),uv(u),uv(v),up);
      }
      for(let j=1;j<=steps;j++){
        const s=x+dx*j/steps,t=z+dz*j/steps;
        const l=at(s+nx,t+nz),r=at(s-nx,t-nz);
        builder.addQuad(key,left,l,r,right,uv(left),uv(l),uv(r),uv(right),up);
        left=l;right=r;
      }
      last={left,right,nx,nz};
    }
    if(marked){
      const [x,z]=p[0],[a,b]=p.at(-1),dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
      const cx=(x+a)/2,cz=(z+b)/2;
      if(L>1)zebra(cx,cz,dz/L,-dx/L,L,dem.heightAt(cx,cz)+.204);
    }
  }
}

export function addTurningSurface(builder,dem,road,triangulate){
  let outline=road.apron;
  if(road.turningArea){
    const p=road.p,[x,z]=p.at(-1);
    const start=p.findIndex(([a,b])=>a===x&&b===z);
    if(start<0||start+3>=p.length)return;
    outline=p.slice(start,-1);
  }
  if(!outline)return;
  // Extend below the edge of the road ribbon, stopping before a possible
  // adjacent frontage. The same geometry is used for tyre contacts.
  const at=([x,z])=>[x,dem.heightAt(x,z)+.142,z];
  const uv=([x,,z])=>[x/6,z/6];
  for(const tri of triangulate(outline)){
    const q=tri.map(i=>at(outline[i]));
    builder.addTri('roadPlain',...q,...q.map(uv),up);
  }
}
