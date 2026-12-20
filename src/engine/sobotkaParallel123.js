import {Color} from 'three';

// Two Sobôtka roofs have the same continuous transverse ridge and a
// staggered junction with the north wing. Register the two HRES tiles
// independently. The different finishes and fields belong to each site.
export function parallel123(b){
  if(!b.west||b.c!=='house'||b.rf?.m!=='hip')return;
  if(b.i===6091&&b.west==='bu/12D1ED11-6B96-4F25-A270-D0136E9AD1A6'&&
    b.rf.e?.length===10&&b.p[0][0]===-2274.97&&b.rf.e[9][1]===-461.346)
    return {paint:[4580,5494,4799],width:201,ridge:94,max:192,min:-38};
  if(b.i===6167&&b.west==='bu/44274652-2C90-4581-9D15-90E33360798A'&&
    b.rf.e?.length===11&&b.p[0][0]===-2347.14&&b.rf.e[10][1]===-510.35)
    return {paint:[995,1258,1247],width:199,ridge:89.5,max:189,min:-40};
}

export function parallelGable123(b,builder,top,rise,key,rgb,slope,plan){
  const pale=b.i===6091;
  const {width,ridge,max,min}=plan;
  const ring=b.rf.e,origin=pale?ring[1]:ring[0],end=pale?ring[0]:ring[10];
  const dx=end[0]-origin[0],dz=end[1]-origin[1],len=Math.hypot(dx,dz);
  const tx=dx/len,tz=dz/len;
  const depth=([x,z])=>(z-origin[1])*tx-(x-origin[0])*tz;
  const along=([x,z])=>(x-origin[0])*tx+(z-origin[1])*tz;
  const start=Math.min(...ring.map(depth)),finish=Math.max(...ring.map(depth));
  const size=(finish-start)/(max-min),d=start+size*(ridge-min);
  const ratio=(rise-.11)/(d-start),back=(rise-.11)/(finish-d);
  const height=q=>top+rise-Math.max((d-depth(q))*ratio,(depth(q)-d)*back);
  const at=([x,z],h)=>[x,h,z];
  const roof=q=>at(q,height(q));
  const points=[],peaks=[];
  for(const [j,p] of ring.entries()){
    const q=ring[(j+1)%ring.length];
    points.push(p);
    if((depth(p)-d)*(depth(q)-d)<0){
      const f=(d-depth(p))/(depth(q)-depth(p));
      peaks.push(points.length);
      points.push(p.map((x,k)=>x+f*(q[k]-x)));
    }
  }
  // Start the UV coordinates on the ridge, shared by both slopes.
  const [a,c]=peaks;
  slope(builder,key,[points[c],...points.slice(a,c)].map(roof),rgb);
  slope(builder,key,[points[a],...points.slice(c),...points.slice(0,a)].map(roof),rgb);
  // The standard soffit ends at the eave perimeter. Close each of
  // its edges here, splitting both ends at the roof crest.
  const paint=new Color(b.x).toArray();
  for(const [j,p] of points.entries()){
    const q=points[(j+1)%points.length];
    const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=[(p[1]-q[1])/l,0,(q[0]-p[0])/l];
    const left=height(p)-.085,right=height(q)-.085;
    builder.addQuad('plasterClean',at(p,top),at(q,top),at(q,right),at(p,left),
      [0,0],[l/6,0],[l/6,(right-top)/6],[0,(left-top)/6],n,paint,true);
    builder.addQuad('anthraciteMetal',at(p,left),at(q,right),roof(q),roof(p),
      [0,0],[l/6,0],[l/6,.014],[0,.014],n,[.8,.8,.8],true);
  }
  const left=along(points[a]),scale=(along(points[c])-left)/width;
  const field=(l,r,t,u,h,color)=>{
    const g=t<ridge?-ratio:back;
    const normal=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
    const mark=(x,z)=>{
      const s=left+scale*x,y=start+(z-min)*size;
      const p=[origin[0]+tx*s-tz*y,origin[1]+tz*s+tx*y];
      return at(p,height(p)+h);
    };
    builder.addQuad('plasterClean',mark(l,t),mark(r,t),mark(r,u),mark(l,u),
      [0,0],[.2,0],[.2,.2],[0,.2],normal,color,true);
  };
  // Only surface bands are resolved at the northern junction.
  // No inference of the height of the step from its shadow.
  const joint=pale?[.13,.18,.21]:[.028,.051,.073];
  const light=[.91,.96,1];
  if(pale){
    field(79,136,-3.6,-.6,.035,joint);
    field(137,197,9.3,12.3,.035,joint);
    field(12,95,119,141,.035,[.66,.86,.92]);
    field(12,61,119,122,.056,light);
    field(13,95,138.5,141,.056,light);
    field(9,15,85,90,.045,light);
    field(86,94,84,91,.045,light);
  }else{
    field(78.8,134,-4.5,-1.5,.035,joint);
    field(138,196,6.6,9.6,.035,joint);
    field(25,109,103,126,.035,[.26,.42,.52]);
    field(25,109,103,107,.056,light);
    field(25,109,122.5,126,.056,light);
    field(14,23,81,88.4,.021,light);
    field(96,104,80,88.4,.021,light);
    for(const t of [11,158]){
      field(90.5,101,t,t+18,.035,[.31,.45,.53]);
      field(93,98.8,t+4,t+14,.056,[.052,.085,.118]);
    }
  }
}
