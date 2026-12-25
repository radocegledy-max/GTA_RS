import {deckLevel} from './aerialGround.js';
import {driveway138} from './sobotkaDrive138.js';
import {MeshStandardMaterial} from 'three';

// The separately mapped footways and links in the city pass through road
// nodes. Seat them a little below the asphalt so a crossing never creates
// a 3D kerb in a travel lane. Keep mapped traffic islands between crossings.
const up=[0,1,0];
export function addMappedWalks(builder,dem,mats,walks,zebra,roadAt=null,nearCarBridge=null,topAt=null){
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
  // v54: that match holds only on coarse quads. Where the ground is drawn
  // in 3.94 m patches or was cut for a street, ask the mesh itself. In the
  // river channel the path keeps the bank level, as before.
  const ground=(x,z)=>{
    const y=topAt&&!((dem.channelDepth?.(x,z)??0)<-.02)?topAt(x,z):null;
    return y??grade(x,z);
  };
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
    const rise=field ? .085 : .126;
    let dir=null;
    const at=(x,z,lift=0)=>{
      const deck=dir&&deckLevel(dem,x,z,10,dir);
      if(deck&&deck.w>.3)return [x,deck.y+.2,z];
      let y=(bridge?grade(x,z):ground(x,z))+rise+(.24-rise)*lift;
      if(!bridge&&lift<.05&&roadAt){
        const ry=roadAt(x,z);
        if(ry!==null&&y>ry-.035)y=ry-.035;
      }
      return [x,y,z];
    };
    const uv=q=>[q[0]/2.2,q[2]/2.2];
    const length=bridge?p.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-p[i][0],z-p[i][1]),0):0;
    let last,travelled=0;
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],[a,b]=p[i],dx=a-x,dz=b-z,L=Math.hypot(dx,dz);
      if(L<.01)continue;
      dir=[dx/L,dz/L];
      const nx=-dz*width/(2*L),nz=dx*width/(2*L),steps=Math.ceil(L/(field ? 1.4 : 1.4));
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
      const isHeroBridge = bridge && p.length >= 2 && (
        (Math.hypot(p[0][0] + 1244.7, p[0][1] - 6.1) < 3) || // Hojdací most (bespoke suspension bridge in landmarks.js)
        (Math.hypot(p[0][0] + 636.7, p[0][1] - 321.3) < 3)    // Sídlisko Západ Warren truss (landmarks.js)
      );
      const isParallelCarBridge = bridge && nearCarBridge && nearCarBridge((x+a)*.5, (z+b)*.5);
      for(let j=1;j<=steps;j++){
        const s=x+dx*j/steps,t=z+dz*j/steps;
        const [l,r]=cut(s,t,L*j/steps,j===steps?end:null);
        builder.addQuad(key,left,l,r,right,uv(left),uv(l),uv(r),uv(right),up);
        if(bridge){
          const th = 0.34;
          const lb = [left[0], left[1] - th, left[2]], l1b = [l[0], l[1] - th, l[2]];
          const rb = [right[0], right[1] - th, right[2]], r1b = [r[0], r[1] - th, r[2]];
          // Underside soffit + solid side deck beams
          builder.addQuad('stonePlinth', rb, r1b, l1b, lb, [0,0],[1,0],[1,1],[0,1], [0,-1,0]);
          builder.addQuad('stonePlinth', lb, l1b, l, left, [0,0],[1,0],[1,0.3],[0,0.3], [nx/(width*.5||1),0,nz/(width*.5||1)]);
          builder.addQuad('stonePlinth', r1b, rb, right, r, [0,0],[1,0],[1,0.3],[0,0.3], [-nx/(width*.5||1),0,-nz/(width*.5||1)]);
          if(!isHeroBridge && !isParallelCarBridge){
            // Clean 1.05m metallic steel pedestrian bridge railings on both sides
            const onx = nx / (width * 0.5 || 1), onz = nz / (width * 0.5 || 1);
            const emitPost = (pt) => {
              const pr = 0.04;
              const px = pt[0], py0 = pt[1], py1 = pt[1] + 1.06, pz = pt[2];
              builder.addQuad('anthraciteMetal', [px-pr,py0,pz+pr],[px+pr,py0,pz+pr],[px+pr,py1,pz+pr],[px-pr,py1,pz+pr],[0,0],[1,0],[1,1],[0,1],[0,0,1]);
              builder.addQuad('anthraciteMetal', [px+pr,py0,pz-pr],[px-pr,py0,pz-pr],[px-pr,py1,pz-pr],[px+pr,py1,pz-pr],[0,0],[1,0],[1,1],[0,1],[0,0,-1]);
              builder.addQuad('anthraciteMetal', [px+pr,py0,pz+pr],[px+pr,py0,pz-pr],[px+pr,py1,pz-pr],[px+pr,py1,pz+pr],[0,0],[1,0],[1,1],[0,1],[1,0,0]);
              builder.addQuad('anthraciteMetal', [px-pr,py0,pz-pr],[px-pr,py0,pz+pr],[px-pr,py1,pz+pr],[px-pr,py1,pz-pr],[0,0],[1,0],[1,1],[0,1],[-1,0,0]);
            };
            for(const [pA, pB, sgn] of [[left, l, 1], [right, r, -1]]){
              const nVec = [onx * sgn, 0, onz * sgn];
              for(const [y0, y1] of [[0.50, 0.57], [0.98, 1.06]]){
                builder.addQuad('anthraciteMetal',
                  [pA[0], pA[1]+y0, pA[2]], [pB[0], pB[1]+y0, pB[2]],
                  [pB[0], pB[1]+y1, pB[2]], [pA[0], pA[1]+y1, pA[2]],
                  [0,0],[1,0],[1,1],[0,1], nVec
                );
                builder.addQuad('anthraciteMetal',
                  [pB[0], pB[1]+y0, pB[2]], [pA[0], pA[1]+y0, pA[2]],
                  [pA[0], pA[1]+y1, pA[2]], [pB[0], pB[1]+y1, pB[2]],
                  [0,0],[1,0],[1,1],[0,1], [-nVec[0],0,-nVec[2]]
                );
              }
              emitPost(pA);
              if(j === steps) emitPost(pB);
            }
          }
        }
        left=l;right=r;
      }
      last={left,right,nx,nz};
      travelled+=L;
    }
    // Concrete end abutments extending -3.2m down into excavated riverbanks for non-hero standalone footbridges
    const midPt = p.length >= 2 ? p[Math.floor(p.length / 2)] : null;
    const isParallelBridgeEnd = bridge && midPt && nearCarBridge && nearCarBridge(midPt[0], midPt[1]);
    if(bridge && p.length >= 2 && !isParallelBridgeEnd && !(
      (Math.hypot(p[0][0] + 1244.7, p[0][1] - 6.1) < 3) ||
      (Math.hypot(p[0][0] + 636.7, p[0][1] - 321.3) < 3)
    )){
      for(const [ax, az] of [p[0], p.at(-1)]){
        const yT = grade(ax, az) + 0.16, yB = yT - 3.2, r = Math.max(0.85, width * 0.55);
        builder.addQuad('stonePlinth', [ax-r,yB,az+r],[ax+r,yB,az+r],[ax+r,yT,az+r],[ax-r,yT,az+r],[0,0],[1,0],[1,2],[0,2],[0,0,1]);
        builder.addQuad('stonePlinth', [ax+r,yB,az-r],[ax-r,yB,az-r],[ax-r,yT,az-r],[ax+r,yT,az-r],[0,0],[1,0],[1,2],[0,2],[0,0,-1]);
        builder.addQuad('stonePlinth', [ax+r,yB,az+r],[ax+r,yB,az-r],[ax+r,yT,az-r],[ax+r,yT,az+r],[0,0],[1,0],[1,2],[0,2],[1,0,0]);
        builder.addQuad('stonePlinth', [ax-r,yB,az-r],[ax-r,yB,az+r],[ax-r,yT,az+r],[ax-r,yT,az-r],[0,0],[1,0],[1,2],[0,2],[-1,0,0]);
      }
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
