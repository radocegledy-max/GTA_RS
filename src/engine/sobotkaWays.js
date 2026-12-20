import {driveway138} from './sobotkaDrive138.js';
import {MeshStandardMaterial} from 'three';

// The separately mapped footways and links in the city pass through road
// nodes. Seat them a little below the asphalt so a crossing never creates
// a 3D kerb in a travel lane. Keep mapped traffic islands between crossings.
const up=[0,1,0];
export function addMappedWalks(builder,dem,mats,walks,zebra){
  if (!walks?.length) return;
  if (!mats.westTrail) mats.westTrail=new MeshStandardMaterial({
    color:0xc6bfa9,roughness:0.98,map:mats.roadPlain?.map??null,normalMap:mats.roadPlain?.normalMap??null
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
  // Explicit OSM footbridges rise above the water surface. Share the
  // transverse cut and the height with the matching approach endpoints.
  const decks=new Map();
  for(const {p,width,bridge} of walks)if(bridge&&p.length>=2){
    for(const [a,b] of [[p[0],p[1]],[p.at(-1),p.at(-2)]]){
      const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
      if(L>.01)decks.set(a.join(),[-dz*width/(2*L),dx*width/(2*L)]);
    }
  }
  const earth=new Set(['earth','grass','dirt','ground','unpaved','sand','gravel','fine_gravel','compacted']);
  const paths=dem.west?[...walks,driveway138]:walks;
  for (const {p,width,surface,zebra:marked,bridge} of paths) {
    const field=!bridge&&earth.has(surface);
    const key=field?'westTrail':surface==='asphalt'?'roadPlain':'sidewalk';
    const rise=field ? .042 : .126;
    const at=(x,z,lift=0)=>[x,grade(x,z)+rise+(.24-rise)*lift,z];
    const uv=q=>[q[0]/2.2,q[2]/2.2];
    const length=bridge?p.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-p[i][0],z-p[i][1]),0):0;
    let last,travelled=0;
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[a,b]=p[i],dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
      if(L<.01)continue;
      const nx=-dz*width/(2*L),nz=dx*width/(2*L),steps=Math.ceil(L/(field ? 1.4 : 2.6));
      const start=decks.get(p[i-1].join()),end=decks.get(p[i].join());
      // Crown long spans over the river. Keep both approaches flush and
      // use the same height on the wedge at a change of heading.
      const crown=d=>{
        if(!bridge)return 0;
        const ramp=Math.max(0,Math.min(1,(travelled+d)/6,(length-travelled-d)/6));
        return Math.min(.33,length*.015)*ramp*ramp*(3-2*ramp);
      };
      const cut=(s,t,d,edge)=>{
        const lift=bridge?1:Math.max(0,start?1-d/2.5:0,end?1-(L-d)/2.5:0);
        const dir=edge&&edge[0]*nx+edge[1]*nz<0?-1:1;
        const u=edge?dir*edge[0]:nx,v=edge?dir*edge[1]:nz;
        const left=at(s+u,t+v,lift),right=at(s-u,t-v,lift);
        const extra=crown(d);
        left[1]+=extra;right[1]+=extra;
        return [left,right];
      };
      let [left,right]=cut(x,z,0,start);
      // A bend is made from the two actual corner cuts. Only close the
      // outside wedge. A miter could stick through the next building.
      if(last){
        const o=at(x,z,bridge||start?1:0),positive=last.nx*nz-last.nz*nx>0;
        o[1]+=crown(0);
        const u=positive?last.right:last.left,v=positive?right:left;
        builder.addTri(key,o,u,v,uv(o),uv(u),uv(v),up);
      }
      for(let j=1;j<=steps;j++){
        const s=x+dx*j/steps,t=z+dz*j/steps;
        const [l,r]=cut(s,t,L*j/steps,j===steps?end:null);
        builder.addQuad(key,left,l,r,right,uv(left),uv(l),uv(r),uv(right),up);
        left=l;right=r;
      }
      last={left,right,nx,nz};
      travelled+=L;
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
