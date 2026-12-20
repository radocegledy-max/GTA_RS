// Sobôtka #6209. Keep the end of the east wing and the SRF1 pitch.
// In HRES the north hip meets the long western ridge at the level
// of the east ridge, considerably further north than the automatic
// footprint skeleton would place it. Mounting heights are visual.
export function isHip111(b) {
  return b.i===6209&&b.west==='bu/5E031C77-6EA6-484A-B670-0C761C2223E0'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===14&&b.p[0][0]===-2385.88&&
    b.p[12][1]===-876.28;
}
export function hip111(builder,v,top,rise,key,rgb,slope) {
  const [x,,z]=v[11];
  const dx=v[1][0]-v[2][0],dz=v[1][2]-v[2][2];
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const local=(u,d,y)=>[x+(u*tx-d*tz)/12,y,z+(u*tz+d*tx)/12];
  const joint=local(69.95,33.6,top+rise);
  const branch=local(99.6,33.6,v[18][1]);
  const start=v[13].map((c,k)=>c+.55*(v[0][k]-c));
  for(const face of [[0,1,19],[1,2,branch,19],[2,3,4,branch],
    [4,5,24,joint,branch],[5,6,17,24],[6,7,14,15,16,17],[7,8,14],
    [8,9,15,14],[9,10,16,15],[10,11,joint,24,17,16],
    [11,12,13,start,joint],[start,0,19,branch],[start,branch,joint]]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }
  // Opposite faces have their own HRES registrations. The short south
  // hip is kept separate from the two larger south-facing planes.
  function bank(edge,u,d,w,h,nx,ny){
    const [x0,,z0]=v[edge],[x1,,z1]=v[edge+1];
    const len=Math.hypot(x1-x0,z1-z0),a=(z0-z1)/len,c=(x1-x0)/len;
    const gradient=rise/5.819;
    const normal=[-a*gradient,1,-c*gradient].map(q=>q/Math.hypot(1,gradient));
    const point=(s,t,y)=>{
      const p=local(s,t,top+y);
      p[1]+=gradient*((p[0]-x0)*a+(p[2]-z0)*c);
      return p;
    };
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      for(const [g,y,col] of [[.06,.04,[.40,.48,.52]],[.78,.06,[.024,.049,.093]]]){
        const l=u+w*i+g,r=u+w*(i+1)-g,b=d+h*j+g,f=d+h*(j+1)-g;
        builder.addQuad('plasterClean',point(l,b,y),point(r,b,y),point(r,f,y),point(l,f,y),
          [0,0],[.15,0],[.15,.2],[0,.2],normal,col,true);
      }
    }
  }
  bank(10,33.2,26.45,15,10.16,1,6);
  bank(10,33.2,90,15,10.16,1,4);
  bank(4,85,58,14,10.22,1,6);
  bank(1,147.2,39.4,11.1,16.9,5,1);
  bank(1,158.3,56.3,11.1,16.9,5,1);
  bank(5,48.7,136.9,11.55,18.6,4,1);
  bank(5,70,155.5,11.55,18.6,3,1);
  bank(7,20.2,191.3,10.25,11.4,3,1);
}
