// Only the visible paved approaches in Ortofotomozaika SR (GKÚ/NLC).
// Skip the wooded back of 5260, the adjoining sheds along 5267 and
// the northern annex on 5273. Widths are estimates inside the paving.
const widths={
  5260:{3:3,4:3.5,7:3.5,8:3.5},
  5267:{0:3,2:2,4:2.5,6:2.5,13:3},
  5273:{0:2,1:2.5,3:2},
};

function clip(p,dist){
  const out=[];
  for(const [i,a]of p.entries()){
    const b=p[(i+1)%p.length],u=dist(a),v=dist(b);
    if(u>=0)out.push(a);
    if((u>0&&v<0)||(u<0&&v>0))out.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)));
  }
  return out;
}

// Clip each strip against the same triangles that are visible in city.js.
// A single quad over a long wall cuts through a change in grade.
export function narcisovaApron(builder,dem,id,edge,mat,a,b,nx,nz,len){
  const width=widths[id]?.[edge];
  if(!width)return;
  const shift=([x,z])=>[x+width*nx,z+width*nz];
  const strip=[a,b,shift(b),shift(a)];
  const xs=strip.map(p=>p[0]),zs=strip.map(p=>p[1]);
  const uv=([x,z])=>[((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/(5*len),
                     ((x-a[0])*nx+(z-a[1])*nz)/5];
  const step=dem.span/(dem.res-1)/2;
  const floor=v=>Math.floor(v/step)*step;
  function cell(x,z,s,p){
    const q=clip(clip(clip(clip(p,([u])=>u-x),([u])=>x+s-u),([,v])=>v-z),([,v])=>z+s-v);
    if(q.length<3)return;
    const h00=dem.heightAt(x,z),h11=dem.heightAt(x+s,z+s);
    for(const sign of [-1,1]){
      const poly=clip(q,([u,v])=>sign*(u-x-v+z));
      if(poly.length<3)continue;
      const middle=sign>0?dem.heightAt(x+s,z):dem.heightAt(x,z+s);
      const points=poly.map(([u,v])=>{
        const i=(u-x)/s,j=(v-z)/s;
        const y=h00*(1-Math.max(i,j))+h11*Math.min(i,j)+middle*Math.abs(i-j);
        return [u,y+.036,v];
      });
      for(let k=2;k<points.length;k++){
        builder.addTri(mat,points[0],points[k-1],points[k],uv(poly[0]),uv(poly[k-1]),uv(poly[k]),[0,1,0],null,true);
      }
    }
  }
  for(let x=floor(Math.min(...xs));x<Math.max(...xs);x+=step){
    for(let z=floor(Math.min(...zs));z<Math.max(...zs);z+=step){
      const sub=dem.narcisovaGround.replaces(x,z)?4:1,s=step/sub;
      for(let j=0;j<sub;j++)for(let i=0;i<sub;i++)cell(x+i*s,z+j*s,s,strip);
    }
  }
}
