// Cukrovarská 1645/10. Local U follows the cinema wall, V faces the seats.
// References: OSM way 88408129, GKÚ/NLC orthophoto (bench pitch and aisles),
// registered SRF1 returns on the Cukrovarská side and the projection wall.
// Interior heights and finishes are a reconstruction from the wide views.
// https://sobotnik.sk/wp-content/uploads/2025/10/Amfiteater-Rimavska-Sobota.jpg
const buildings={
  4003:[8.76,'scan'],4031:[8.33,'scan'],4014:[5.05,'scan'],
  4028:[6.5,'model'],4001:[4.14,'model'],4034:[4.06,'scan']
};
const theta=Math.atan2(11.9,13.9),tx=Math.cos(theta),tz=Math.sin(theta);
const point=([u,v])=>[-1504.5+tx*u-tz*v,-329.6+tz*u+tx*v];
const circle=(r,degrees)=>{
  const t=degrees*Math.PI/180;
  return [r*Math.sin(t),r*Math.cos(t)];
};
const tint=(color,k)=>color.map(v=>v*k);
const render='plasterClean',metal='anthraciteMetal';
const concrete=[.48,.46,.423],riser=[.254,.247,.237],cream=[.89,.831,.68];
const ochre=[.75,.559,.32],ivory=[.82,.794,.718],charcoal=[.095,.099,.107];
const sectors=[[-78,-65],[-59,-20],[-15,18],[23,57],[63,78]];
const back=49.0,front=19.32,rows=28,pitch=(back-front)/rows;

// Perimeter trees directly observed along the access paths and street.
// The auditorium and approaches must stay clear of arbitrary street trees.
export const amphitheatreTrees=[
  [-1573,-336,12],[-1564,-348,15],[-1550,-357,11],[-1541,-349,13],
  [-1532,-342,10],[-1523.5,-341.5,12],[-1510,-359,13],[-1500,-352,11],
  [-1483.5,-345.5,10.1],[-1481,-336,10],[-1468,-328,12],[-1451,-319,13],
  [-1472,-309,11],[-1481,-314,10],[-1474,-298,11],[-1470,-284,14],
  [-1477,-272,10],[-1490,-266,13],[-1503,-264,9],[-1525.5,-259.5,10.3],
  [-1550.5,-279.5,13],[-1566.5,-295.5,13],[-1569,-314,7.5],[-1565,-326,13]
];

export function prepareAmphitheatre(models){
  for(const b of models){
    const ref=buildings[b.i];
    if(!ref)continue;
    const [h,source]=ref;
    b.amphitheatre=true;
    b.h=h;
    b.estimate={source,h};
    b.calibrated=false;
    b.rf={m:'flat'};
    b.r=b.i===4031?'roofFlatWhite':'roofBitumen';
    delete b.surveyRidge;
    delete b.rise;
  }
}

function geometry(builder,base,grid){
  const pos=(p,h)=>{
    const [x,z]=point(p);
    return [x,base+h,z];
  };
  const block=ring=>grid.addPolygon(ring.map(point));
  function wall(a,b,low,high,color,key=render,uv=null){
    const [x,z]=point(a),[u,v]=point(b),L=Math.hypot(u-x,v-z);
    if(L<1e-5)return;
    const n=[(z-v)/L,0,(u-x)/L];
    builder.addQuad(key,pos(a,low),pos(b,low),pos(b,high),pos(a,high),
      ...(uv??[[0,0],[L/3,0],[L/3,(high-low)/3],[0,(high-low)/3]]),n,color);
  }
  function flat(ring,h,color,key=render,up=1){
    const uv=p=>[p[0]/3,p[1]/3];
    builder.addQuad(key,...ring.map(p=>pos(p,h)),...ring.map(uv),[0,up,0],color);
  }
  // Ring order is clockwise in U,V. Its left normals point outwards.
  function prism(ring,low,high,color,key=render,floor=false){
    flat(ring,high,color,key);
    if(floor)flat(ring,low,color,key,-1);
    for(let i=0;i<4;i++)wall(ring[i],ring[(i+1)%4],low,high,color,key);
  }
  const box=(x0,x1,z0,z1,...args)=>prism(rect(x0,x1,z0,z1),...args);
  function bar(a,b,width,bottom,top,color,key=render){
    const w=width/(2*Math.hypot(b[0]-a[0],b[1]-a[1]));
    const dx=(b[1]-a[1])*w,dz=(a[0]-b[0])*w;
    prism([[a[0]+dx,a[1]+dz],[a[0]-dx,a[1]-dz],[b[0]-dx,b[1]-dz],[b[0]+dx,b[1]+dz]],
      bottom,top,color,key,true);
  }
  return {builder,pos,block,wall,flat,prism,box,bar};
}
const rect=(x0,x1,z0,z1)=>[[x0,z0],[x0,z1],[x1,z1],[x1,z0]];
const wedge=(r,s,a,b)=>[circle(r,a),circle(s,a),circle(s,b),circle(r,b)];

function stage(g,height,projectionMaterial){
  // The curved parcel is the edge of the outdoor stage, not a closed house.
  const {pos,wall,flat,prism,box,block,builder}=g;
  const span=48;
  const arc=(r,i)=>[r*Math.sin(Math.PI*(i/span-.5)),1.54+r*Math.cos(Math.PI*(i/span-.5))];
  const centre=[0,1.54],deck=1.34;
  const outer=Array.from({length:span+1},(_,i)=>arc(13.91,i));
  block([...outer,[12.2,-.68],[-12.2,-.68]]);
  box(-12.2,12.2,-.68,1.54,-1.2,deck,ivory);
  for(let i=0;i<span;i++){
    const a=arc(12.2,i),b=arc(12.2,i+1);
    const tri=[centre,a,b];
    builder.addTri(render,...tri.map(p=>pos(p,deck)),...tri.map(([u,v])=>[u/4,v/4]),[0,1,0],ivory);
    for(let j=0;j<6;j++){
      const r=12.2+j*.285,t=deck-j*.176,h=t-.176;
      const l=arc(r,i),m=arc(r,i+1),n=arc(r+.285,i+1),q=arc(r+.285,i);
      wall(l,m,h,t,tint(cream,.71));
      flat([l,q,n,m],h,cream);
      if(j===5)wall(q,n,-1,h,riser);
      if(i===0)wall(q,l,-1,h,ivory);
      if(i===span-1)wall(m,n,-1,h,ivory);
    }
    flat([outer[i],arc(front,i),arc(front,i+1),outer[i+1]],.245,concrete);
  }
  // A shallow concave screen with a dark base and a continuous weather cap.
  // The registered back surface moves by about 0.9 m towards the ends.
  const face=(u,d)=>[u,.96+.012*u*u+d];
  for(let k=0;k<24;k++){
    const u=-9.61+19.22*k/24,v=-9.61+19.22*(k+1)/24;
    const panel=(a,b)=>[face(u,a),face(u,b),face(v,b),face(v,a)];
    prism(panel(-.64,.1),deck,2.38,charcoal);
    // One uninterrupted projection surface across the curved wall. A
    // verified image can use a material keyed by RS_4003.projectionMaterial.
    const screen=panel(-.64,.1),paper=[.957,.96,.946];
    const l=k/24,r=(k+1)/24;
    wall(screen[1],screen[2],2.38,height-.11,projectionMaterial?null:paper,
      projectionMaterial||render,[[l,0],[r,0],[r,1],[l,1]]);
    wall(screen[3],screen[0],2.38,height-.11,ivory);
    if(k===0)wall(screen[0],screen[1],2.38,height-.11,ivory);
    if(k===23)wall(screen[2],screen[3],2.38,height-.11,ivory);
    prism(panel(-.73,.19),height-.11,height,ivory);
  }
}

function auditorium(g){
  const {wall,prism,flat,block,box}=g;
  const rise=.141,start=.32;
  // Extend the stair treads between sectors. Behind the central rows the
  // projection booth occupies the final two rows, as in the orthophoto.
  const cuts=[-78,-65,-59,-20,-15,-7,8.5,18,23,57,63,78];
  const notch=(a,b)=>a===-7&&b===8.5;
  for(let k=1;k<cuts.length;k++){
    const a=cuts[k-1],b=cuts[k],count=notch(a,b)?26:rows;
    const n=Math.ceil((b-a)/3.45);
    const radii=Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
    block([...radii.map(t=>circle(front,t)),...radii.map(t=>circle(front+pitch*count,t)).reverse()]);
    for(let i=1;i<=n;i++){
      const lo=radii[i-1],hi=radii[i];
      for(let j=0;j<count;j++){
        const r=front+j*pitch,s=r+pitch,y=start+rise*j;
        const ring=wedge(r,s,lo,hi);
        flat(ring,y,tint(concrete,j%3===0?.955:1));
        wall(ring[3],ring[0],j?y-rise:-1.55,y,riser);
        if(j===count-1)wall(ring[1],ring[2],-1.6,y,riser);
        if(i===1&&(a===-78||a===8.5&&j>=26))wall(ring[0],ring[1],-1.6,y,riser);
        if(i===n&&(b===78||b===-7&&j>=26))wall(ring[2],ring[3],-1.6,y,riser);
      }
    }
  }
  // Weathered backless timber planks, broken at the radial aisles. Fixed
  // end posts and intermediate supports sit on the individual treads.
  const boards=[[.171,.157,.129],[.255,.239,.21],[.217,.206,.181],[.308,.29,.26]];
  for(let j=0;j<rows;j++){
    const r=front+(j+.53)*pitch,h=start+j*rise;
    for(const [a,b] of sectors){
      const parts=j>=26&&a===-15?[[a,-7.35],[8.85,b]]:[[a,b]];
      for(const [left,right] of parts){
        const n=Math.ceil((right-left)*r*Math.PI/180/2.5);
        for(let i=0;i<=n;i++){
          const t=left+(right-left)*i/n;
          const [x,z]=circle(r,t);
          box(x-.056,x+.056,z-.059,z+.059,h-.01,h+.401,null,metal);
          if(i===n)continue;
          const end=left+(right-left)*(i+1)/n;
          const color=boards[(j*3+i*5+Math.floor(i/3))%4];
          prism(wedge(r-.188,r+.188,t+.009,end-.009),h+.399,h+.465,color,render,true);
          flat(wedge(r-.008,r+.008,t+.009,end-.009),h+.467,charcoal);
        }
      }
    }
  }
  // The outer aisle edges have short sections of sun-faded pipe rail.
  const rail=[.77,.555,.183];
  for(const angle of [-78,-64,-19,19,58,78]){
    for(let j=0;j<=rows;j+=2){
      const r=front+j*pitch,h=start+j*rise;
      const [x,z]=circle(r,angle);
      box(x-.034,x+.034,z-.034,z+.034,h-.17,h+.91,rail);
      if(j<rows){
        const q=circle(r+2*pitch,angle);
        const dir=angle*Math.PI/180,dx=.032*Math.cos(dir),dz=-.032*Math.sin(dir);
        const slab=[[x-dx,z-dz],[q[0]-dx,q[1]-dz],[q[0]+dx,q[1]+dz],[x+dx,z+dz]];
        const heights=[h+.9,h+.9+2*rise,h+.9+2*rise,h+.9];
        const pts=slab.map((p,k)=>g.pos(p,heights[k]));
        const uv=[[0,0],[1,0],[1,1],[0,1]];
        g.builder.addQuad(render,...pts,...uv,[0,1,0],rail,true);
        for(const [i,m] of [[0,1],[2,3]]){
          const normal=i?[-tx*dx+tz*dz,0,-tz*dx-tx*dz]:[tx*dx-tz*dz,0,tz*dx+tx*dz];
          g.builder.addQuad(render,pts[i],pts[m],g.pos(slab[m],heights[m]-.058),
            g.pos(slab[i],heights[i]-.058),...uv,normal.map(n=>n/.032),rail);
        }
      }
    }
  }
}

// The three outlying structures keep their original four survey corners.
// The two backstage walls use the offset of the principal SRF1 returns.
function pavilion(g,b){
  const {box,bar,prism,flat,block}=g;
  const i=b.i,h=b.h;
  const ring=i===4031?rect(-9.45,9.12,-13.48,-.68):
    i===4014?rect(-14.44,-9.45,-12.86,-2.58):b.p.map(([x,z])=>[
      (x+1504.5)*tx+(z+329.6)*tz,-(x+1504.5)*tz+(z+329.6)*tx
    ]);
  const finish=i===4028?ochre:i===4034?[.32,.287,.251]:
    i===4031?[.635,.55,.416]:[.622,.572,.471];
  block(ring);
  prism(ring,-1.62,.39,[.24,.222,.21]);
  prism(ring,.39,h-.29,finish);
  flat(ring,h-.288,concrete,i===4031?'roofFlatWhite':'roofBitumen');
  for(let k=0;k<4;k++){
    const a=ring[k],c=ring[(k+1)%4],du=c[0]-a[0],dv=c[1]-a[1],L=Math.hypot(du,dv);
    const at=(d,r=0)=>[a[0]+(du*d-dv*r)/L,a[1]+(dv*d+du*r)/L];
    bar(a,c,.185,h-.305,h-.076,finish);
    bar(at(-.1),at(L+.1),.264,h-.076,h,i===4031?ivory:null,i===4031?render:metal);
    if(k===1&&i===4028){
      // A recessed upper projection strip facing the stage.
      const bay=(x,w,low,top,color,depth=.045)=>bar(at(x-w/2,depth),at(x+w/2,depth),depth*2,low,top,color);
      bay(L/2,L-.66,4.52,6.12,[.623,.442,.235]);
      for(const q of [-3.6,-2.38,-1.16,0,1.16,2.38,3.6]){
        const x=L/2+q;
        bay(x,.938,4.62,6.06,[.392,.277,.15],.063);
        for(const y of [5.06,5.51])bay(x,.67,y,y+.227,[.022,.031,.039],.082);
        bay(x,1,4.57,4.67,cream,.115);
      }
      bay(L/2,L-.34,6.1,6.23,cream,.208);
    }
    const back=i===4031&&k===3;
    if(back){
      // Rear service joints and the weather flashing, without applying
      // unverified signs to a wall seen only through the roadside trees.
      for(const d of [.32,L-.32])bar(at(d-.073,.079),at(d+.073,.079),.145,.24,h-.21,null,metal);
      bar(at(-.03,.026),at(L+.03,.026),.081,.41,.483,concrete);
    }
    if(i===4014&&k===0||i===4031&&k===2||i===4028&&k===3||
        i===4001&&k===2||i===4034&&k===2){
      const x=i===4031?2.16:L*.5,w=i===4031?2.36:1.55;
      const jamb=(l,r,s,t,d,color,key=render)=>bar(at(l,d),at(r,d),2*d,s,t,color,key);
      jamb(x-w/2,x+w/2,.01,2.45,.052,null,metal);
      for(const side of [-1,1]){
        const a=x+side*w*.23;
        jamb(a-.208*w,a+.208*w,.112,2.335,.068,[.147,.159,.156]);
        jamb(x+side*.104-.017,x+side*.104+.017,.92,1.25,.092,ivory);
      }
      jamb(x-w/2-.133,x+w/2+.133,2.56,2.65,.298,concrete);
    }
  }
  if(i===4014){
    // Concentrated vertical returns above the service wing.
    box(-10.99,-10.26,-10.64,-9.62,h-.4,10.07,riser);
    box(-11.08,-10.17,-10.73,-9.53,10.07,10.24,concrete);
  }
}

export function renderAmphitheatre(b,builder,base,grid){
  if(!buildings[b.i])return false;
  const g=geometry(builder,base,grid);
  if(b.i===4003){
    stage(g,b.h,b.projectionMaterial);
    auditorium(g);
  }else pavilion(g,b);
  return true;
}
