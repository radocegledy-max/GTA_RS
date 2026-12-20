import {Color} from 'three';

// #6444. The red and pale slopes meet along the west ridge and
// the NE valley. The official footprint omits the north part of
// the west overhang. Its depth is estimated from both ortho cycles.
export function isJoin137(b){
  return b.i===6444&&b.west==='bu/EA028D54-E2B2-4AD3-BA6D-632E2AFB78F5'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===12&&b.rf.e?.length===12&&
    b.p[0][0]===-2450.69&&b.p[11][1]===-916.49;
}
const tx=Math.cos(.166),tz=Math.sin(.166);
const pos=(u,t)=>[-2462+(109+tx*u-tz*t)/12,-939+(172+tz*u+tx*t)/12];
export function prepareJoin137(b){
  if(!isJoin137(b))return;
  b.rf.e=[[-4,104],[-4,-30],[45,-30],[45,-124],[195,-124],[195,-30],
    [240,-30],[240,110],[186,110],[186,190],[40,190],[40,104]]
    .map(([u,t])=>pos(u,t)).reverse();
}
export function join137(b,builder,v,top,rise,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=h)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const J=point(116,25);
  const W=point(-4,25),E=point(240,25),N=point(116,-124),S=point(116,190);
  for(const [end,a,c,red] of [[N,2,3,true],[N,5,4,true],[W,2,1,true],
    [W,11,0],[S,11,10],[S,8,9],[E,8,7],[E,5,6]]){
    slope(builder,red?'roofTerra':'roofFlatWhite',[J,end,v[c],v[a]],
      red?[1.040,1.136,1.411]:[.974,1.130,1.187]);
  }
  const paint=new Color(b.x).toArray();
  for(const [a,c,end,n] of [[3,4,N,[tz,0,-tx]],[6,7,E,[tx,0,tz]],
    [9,10,S,[-tz,0,tx]],[0,1,W,[-tx,0,-tz]]]){
    builder.addTri('plasterClean',v[a],v[c],end,[0,0],[1,0],[.5,.4],n,paint,true);
  }
  // HRES is displaced ~25 px north of the earlier image at this
  // junction. Register the fields to the ridges and eaves of each
  // plane. Split the bright mark on the north ridge between slopes.
  const nw=(s,t)=>[116+(s-115)*71/70,25+t];
  const ne=(s,t)=>[116+(s-115)*79/75,25+t];
  const sw=(s,t)=>[116+(s-115)*76/69,25+t*165/151];
  const west=(s,t)=>[116+(s-115)*120/115,25+t*79/77];
  const east=(s,t)=>[116+(s-115)*124/115,25+t*85/77];
  const field=(l,r,t,u,map,col)=>{
    const [a,c]=map(l,t),[d,e]=map(r,u);
    const height=map===nw?(s,t)=>h*(s-45)/71:map===ne?(s,t)=>h*(195-s)/79:
      map===sw?(s,t)=>h*(s-40)/76:map===west?(s,t)=>h*(104-t)/79:(s,t)=>h*(110-t)/85;
    const i=12*(height(a,c)-height(d,c))/(d-a),j=12*(height(a,c)-height(a,e))/(e-c);
    const n=[tx*i-tz*j,1,tz*i+tx*j].map(x=>x/Math.hypot(i,j,1));
    const at=(s,t)=>point(s,t,height(s,t)+.04);
    builder.addQuad('plasterClean',at(a,c),at(d,c),at(d,e),at(a,e),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  };
  const light=[.87,.95,.98];
  field(69,76,-92,-87,nw,[.57,.48,.47]);
  field(112,115,-97,-89,nw,light);
  field(115,119,-97,-89,ne,light);
  field(108,114,-54,-48,nw,light);
  field(107,114,90,98,sw,light);
  field(76,85,6,13,west,[.18,.19,.18]);
  field(174,178,46,57,east,[.17,.16,.15]);
}
