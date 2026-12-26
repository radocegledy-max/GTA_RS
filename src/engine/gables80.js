// v80: closes walls that end below their own roof. Some renderers put a
// pitched roof on a wall and left the gable (or the strip up to the eave)
// open, so that the sky showed below the tiles. When a building is
// finished, every free roof edge above an outer wall is compared with the
// wall faces that were drawn. Where nothing covers the space between the
// wall head and the roof, the wall is continued up to the roof line, 6 mm
// behind its own plane, in the paint of that wall.
import {Color} from 'three';

const IN=.006,NEAR=.35;
const lining=key=>/^(rs_)?roof|^trim80$|^burgundy|glass|^plinth/i.test(key);

// faces: triangles of the building on the wall w, in wall coordinates
export function wallFaces80(builder,from,w){
  const out=[];
  for(const [key,k] of builder.buckets){
    if(lining(key))continue;
    const {pos,idx,col}=k;
    for(let j=from.get(key)??0;j<idx.length;j+=3){
      const t=[0,1,2].map(m=>{
        const q=3*idx[j+m],dx=pos[q]-w.x,dz=pos[q+2]-w.z;
        return [dx*w.t[0]+dz*w.t[1],pos[q+1],dx*w.n[0]+dz*w.n[1]];
      });
      if(t.some(p=>Math.abs(p[2])>NEAR))continue;
      const area=(t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[2][0]-t[0][0])*(t[1][1]-t[0][1]);
      if(Math.abs(area)<1e-4)continue;
      const c=3*idx[j];
      out.push({t,key,area:Math.abs(area),rgb:k.hasCol&&key.startsWith('plaster')?[col[c],col[c+1],col[c+2]]:null});
    }
  }
  return out;
}
export const covered80=(faces,u,y)=>faces.some(({t})=>{
  let a=0,b=0;
  for(let m=0;m<3;m++){
    const p=t[m],q=t[(m+1)%3],s=(q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(u-p[0]);
    if(s>1e-7)a++;else if(s<-1e-7)b++;
  }
  return !(a&&b);
});

// edges: free roof edges {p,q} with their wall w; returns the closed area
export function closeWalls80(b,builder,from,edges){
  const byWall=new Map();
  for(const e of edges){if(!byWall.has(e.w))byWall.set(e.w,[]);byWall.get(e.w).push(e);}
  let area=0;
  for(const [w,list] of byWall){
    let faces=null;
    for(const e of list){
      const at=v=>(v[0]-w.x)*w.t[0]+(v[2]-w.z)*w.t[1];
      let l=[at(e.p),e.p[1]],r=[at(e.q),e.q[1]];
      if(l[0]>r[0])[l,r]=[r,l];
      const L=r[0]-l[0];
      if(L<.25)continue;
      faces??=wallFaces80(builder,from,w);
      // Only a wall that exists is continued: photographs and scans of
      // open sheds, passages and yards have no face on that edge at all.
      if(!faces.length)continue;
      const n=Math.max(2,Math.ceil(L/.8)),top=t=>l[1]+(r[1]-l[1])*(t-l[0])/L;
      const head=t=>{
        // Highest covered point below the roof line at t.
        const y1=top(t);
        for(let y=y1-.12;y>y1-9;y-=.1)if(covered80(faces,t,y))return y;
        return null;
      };
      for(let i=0;i<n;i++){
        const u=l[0]+L*i/n,v=l[0]+L*(i+1)/n,m=(u+v)/2,h=head(m);
        if(h==null||top(m)-h<.3)continue;
        const seat=Math.min(h-.05,top(u)-.02,top(v)-.02);
        const near=faces.filter(f=>f.rgb).sort((p,q)=>q.area-p.area)[0];
        const rgb=near?.rgb??new Color(b.x||'#eae2d2').toArray();
        const pt=(t,y)=>[w.x+w.t[0]*t-w.n[0]*IN,y,w.z+w.t[1]*t-w.n[1]*IN];
        const uv=(t,y)=>[t/4.2,y/4.2];
        builder.addQuad('plasterClean',pt(u,seat),pt(v,seat),pt(v,top(v)),pt(u,top(u)),
          uv(u,seat),uv(v,seat),uv(v,top(v)),uv(u,top(u)),[w.n[0],0,w.n[1]],rgb,true);
        area+=(v-u)*(top(m)-h);
      }
    }
  }
  return area;
}
