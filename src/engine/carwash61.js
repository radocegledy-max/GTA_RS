// v61: details of the car wash (building 4270) read from the photo crops of
// the v60 run and a second pass over the ground scan. Drawn with the helpers
// of stationRoofs.js; numbers and sources in carwash61.json.
import {Color} from 'three';
import data from '../data/carwash61.json' with {type:'json'};

export const carwash61=data;
const tone=hex=>new Color(hex).toArray();
export const washWall61=tone(data.east.wall.hex),washPost61=tone(data.east.post.hex),washKiosk61=tone(data.east.kiosk.hex);

// point(u,v,h) -> [x,y,z]; box(u,v,lo,hi,w,d,key,colour); floorAt(u,v).
export function washDetails61(builder,{point,box,floorAt}){
  const e=data.east,s=e.stripes,red=tone(s.red),white=tone(s.white),blue=tone(e.signs.blue);
  const east=point(1,0,0).map((c,i)=>c-point(0,0,0)[i]),north=point(0,1,0).map((c,i)=>c-point(0,0,0)[i]);
  // A disc in the plane U = const (facing ±U) or V = const.
  const disc=(u,v,h,r,rgb,n,axis)=>{
    const ring=Array.from({length:16},(_,i)=>{
      const a=i/16*Math.PI*2,c=Math.cos(a)*r;
      return axis==='u'?point(u,v+c,h+Math.sin(a)*r):point(u+c,v,h+Math.sin(a)*r);
    });
    const mid=point(u,v,h);
    for(let i=0;i<16;i++)builder.addTri('plasterClean',mid,ring[i],ring[(i+1)%16],[.5,.5],[0,0],[1,0],n,rgb);
  };
  const sign=(u,v,h,r,kind,dir)=>{
    const n=east.map(c=>c*dir);
    if(kind==='arrow')disc(u+dir*.02,v,h,r,blue,n,'u');
    else{
      disc(u+dir*.02,v,h,r,red,n,'u');
      disc(u+dir*.03,v,h,r*.74,white,n,'u');
    }
  };
  s.posts.forEach((v,i)=>{
    const fl=floorAt(s.u,v);
    for(let k=0,y=fl;y<s.top-.01;k++,y+=s.band)box(s.u,v,y,Math.min(s.top,y+s.band),.29,.31,'plasterClean',k%2?white:red);
    for(const dir of [1,-1])sign(s.u+dir*.15,v,e.signs.h,e.signs.r,e.signs.kinds[i],dir);
  });
  // Kiosk between the bays: door and payment terminal on the face to the east.
  const k=e.kiosk,u0=29.0,v0=3.9;
  const panel=(va,vb,lo,hi,rgb,out=.02)=>builder.addQuad('plasterClean',point(u0+out,va,lo),point(u0+out,vb,lo),point(u0+out,vb,hi),point(u0+out,va,hi),
    [0,0],[1,0],[1,1],[0,1],east,rgb);
  panel(k.doorU[0]+v0-.3,k.doorU[1]+v0-.3,floorAt(u0,20.75)+.05,2.15,tone(k.door));
  panel(k.terminalV[0],k.terminalV[1],1.1,1.75,tone(k.terminal),.04);
  // Boards of the north end wall.
  const nv=e.partitions.v.at(-1)+.125;
  for(const q of [e.north.board,e.north.info,e.north.mats])builder.addQuad('plasterClean',point(q.u[1],nv,q.h[0]),point(q.u[0],nv,q.h[0]),point(q.u[0],nv,q.h[1]),point(q.u[1],nv,q.h[1]),
    [0,0],[1,0],[1,1],[0,1],north,tone(q.hex));
  // Height-limit discs on the fascia of the west canopy.
  const w=data.west.signs;
  for(const v of w.v){
    disc(14.25+.045,v,3.41,w.r,red,east,'u');
    disc(14.25+.055,v,3.41,w.r*.74,white,east,'u');
  }
  return s.posts.length;
}
