import {Color} from 'three';
import earcut from 'earcut';

// #6432. The two abrupt transitions from shade to sunlight are
// transverse and offset about 30 HRES pixels. The BU outline steps
// south in the same place. Keep the original footprint and height.
export function isReturn124(b){
  return b.i===6432&&b.west==='bu/E39B12C3-ECEC-41E8-BBD6-32696A36C428'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===10&&b.p.length===10&&
    b.p[0][0]===-2305.86&&b.rf.e[9][1]===-252.707;
}
export function return124(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[9],dx=v[0][0]-x,dz=v[0][2]-z;
  const length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
  const depth=([s,,t])=>(t-z)*tx-(s-x)*tz;
  const unit=depth(v[8])/169,h=top+rise-y;
  const along=([s,,t])=>(s-x)*tx+(t-z)*tz;
  const d=q=>depth(q)/unit;
  const extent=Math.max(d(v[5]),d(v[6]));
  const back=t=>h*(extent-t)/(extent-102);
  // Slope changes are visible. Their relative rises are estimates.
  const north=t=>h*(.15+.85*(t-40)/62);
  const point=(s,t,g)=>{
    const l=s*length/157,w=t*unit;
    return [x+l*tx-w*tz,y+g,z+l*tz+w*tx];
  };
  const at=(p,g)=>[p[0],y+g,p[2]];
  const cut=(a,b,t,g)=>{
    const k=(t-d(v[a]))/(d(v[b])-d(v[a]));
    return at(v[a].map((s,j)=>s+k*(v[b][j]-s)),g);
  };
  const A=cut(9,8,40,north(40)),B=cut(0,1,40,north(40));
  const M=cut(9,8,102,h),F=cut(2,3,102,h);
  const G=cut(2,3,72,north(72)),E=cut(0,1,72,north(72));
  const [K,...edge]=v.slice(2,9).map(p=>at(p,back(d(p))));
  slope(builder,key,[v[9],v[0],B,A],rgb);
  slope(builder,key,[A,B,E,G,F,M],rgb);
  slope(builder,key,[G,E,v[1],v[2]],rgb);

  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,
    [0,0],[.5,0],[.25,.25],n,paint,true);
  // Eastern gable on the shorter wing and exterior returns. The
  // edge where the small roof ends is shared by the raised wall.
  const n=[tx,0,tz];
  wall(G,F,K,n);
  wall(G,K,v[2],n);
  const close=(a,b)=>{
    const len=Math.hypot(b[0]-a[0],b[2]-a[2]);
    const n=[(b[2]-a[2])/len,0,(a[0]-b[0])/len];
    if(a[1]>y+.000001)wall(a,at(a,0),b,n);
    if(b[1]>y+.000001)wall(at(a,0),at(b,0),b,n);
  };
  for(const chain of [[v[0],B,E,v[1]],[K,...edge,M,A,v[9]]]){
    for(let i=1;i<chain.length;i++)close(chain[i-1],chain[i]);
  }

  // The valleys stop before the small gable front. Cut out the
  // five-sided opening and close the short side cheeks separately.
  const l=point(37,160,back(160)),r=point(87,160,back(160));
  const tail=point(60,123,back(123)),front=point(60,160,back(123));
  const L=point(37,150,back(150)),R=point(87,147,back(147));
  const highL=point(37,160,back(150)),highR=point(87,160,back(147));
  const q=[M,F,K,...edge,l,r,R,tail,L];
  const triangles=earcut(q.flatMap(([x,,z])=>[x,z]),[q.length-5]);
  const uv=p=>[along(p)/3.2,Math.hypot(depth(p)-102*unit,p[1]-y-h)/3.2];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3).map(k=>q[k]);
    builder.addTri(key,a,c,d,uv(a),uv(c),uv(d),[0,1,0],rgb,true);
  }
  slope(builder,key,[front,tail,L,highL],rgb);
  slope(builder,key,[front,tail,R,highR],rgb);
  wall(l,L,highL,[-tx,0,-tz]);
  wall(r,R,highR,n);
  const outward=[-tz,0,tx];
  wall(l,r,front,outward);
  wall(l,front,highL,outward);
  wall(r,front,highR,outward);

  const field=(l,r,t,u,e,color)=>{
    const g=t<40?.15*h/(40*unit):.85*h/(62*unit);
    const normal=[tz*g,1,-tx*g].map(x=>x/Math.hypot(1,g));
    const corner=(s,v)=>point(s,v,(v<=40?.15*h*v/40:north(v))+e);
    builder.addQuad('plasterClean',corner(l,t),corner(r,t),corner(r,u),corner(l,u),
      [0,0],[.2,0],[.2,.2],[0,.2],normal,color,true);
  };
  // The change across the broad field is clear. Individual
  // divisions along its length are much less reliable.
  field(1.2,102.2,1.3,39.7,.038,[.042,.086,.128]);
  field(1.2,102.2,1.3,2.7,.055,[.84,.93,.97]);
  field(14,101,10.7,18.9,.055,[.128,.175,.205]);
  field(38,45.8,53.8,64.9,.042,[.15,.20,.24]);
  field(69.7,80.5,55,66.6,.042,[.234,.353,.437]);
  field(81.4,91.7,55,66.6,.042,[.202,.266,.337]);
}
