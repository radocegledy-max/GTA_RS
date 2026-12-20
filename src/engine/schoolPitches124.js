import {schoolSurface} from './schoolTracks122.js';

// Metric frames fitted to the actual GKÚ/NLC HRES paint, independent
// of the OSM polygon centres. The OSM boundary at Športová describes
// only the middle court and misses about half the paved surface.
const red=[.59,.195,.133],salmon=[.73,.34,.217];
const clay=[.59,.278,.175],pale=[.254,.408,.279],faded=[.481,.547,.508];
const white=[.934,.93,.87],steel=[.065,.08,.07],meshPost=[.052,.101,.072];
const sites=[
  // OSM centre, measured centre and heading, measured limits,
  // base, inset surfaces from the outside in, layout and fence.
  {osm:[-711.425,147.475],x:-714.319,z:146.352,a:-43.238,u:[-22.35,22.35],v:[-11.94,11.94],
    pad:[.585,.595,.445],zones:[[20,10,red]],tennis:true,volley:true,end:20,box:'arc',h:4,gate:-1},
  {osm:[-739.125,1011.325],x:-739.237,z:1011.143,a:21.869,u:[-18.1,18.05],v:[-10.14,9.91],
    pad:[.173,.245,.144],zones:[[11.885,5.485,[.456,.227,.16]]],tennis:true,end:17.95,box:14.94,h:3.4,gate:1},
  {osm:[-1592.6,-10],x:-1594.438,z:-9.826,a:-47.492,u:[-16.83,17.67],v:[-9.05,8.17],
    pad:[.22,.362,.246],volley:true,end:16.5,box:13.6,h:3.7,gate:1},
  {osm:[-26.2,619.475],x:-25.589,z:619.429,a:32.31,u:[-20.22,19.73],v:[-10.02,10.02],
    pad:[.065,.103,.096],end:19.47,box:14,soccer:true,h:4,gate:-1},
  {osm:[11,158.9],x:10.994,z:158.703,a:26.55,u:[-16.72,16.28],v:[-9.28,8.92],
    pad:[.111,.215,.153],volley:true,end:16.14,box:13.53,h:4.07,gate:-1},
  {osm:[478.25,111.7],x:477.939,z:111.633,a:35.801,u:[-20.30,19.78],v:[-10.22,9.82],
    pad:pale,zones:[[11.885,5.485,clay]],tennis:true,volley:true,end:19.68,box:17,h:4.16,gate:1},
  {osm:[-205.85,-521.925],x:-206.031,z:-521.912,a:-51.616,u:[-21.51,21.51],v:[-11.31,11.31],
    pad:[.395,.65,.694],zones:[[20,10,salmon],[11.885,5.485,red]],tennis:true,volley:true,end:20,box:'arc',h:3.7,gate:-1}
];

// Reuse six instances. The old positions on Šrobárova put two stems
// in the playing area. The shaded southwestern axes are estimates.
// Pass 24 shows the line of stems outside the Športová enclosure.
export function pitchTree124(x,z){
  if(x===-702.5&&z===151.5)return [-704.75,159.66,6.20,1.08,.72];
  if(x===-697.5&&z===156.5)return [-699.58,154.66,5.56,1.14,.72];
  if(x===-691.5&&z===141.5)return [-689.25,145.5,5.57,1.12,.72];
  if(x===-4.5&&z===161.5)return [-5.39,164.54,17.315,.545,.735];
  if(x===15.5&&z===169.5)return [-12.64,166.29,17.10,.535,.735];
  if(x===27.5&&z===159.5)return [36,153,5.2,1.12,.63];
  return null;
}

function lines(site,line){
  function rect(l,r,b,t,ink=white){
    line(l,b,r,b,.104,ink);line(l,t,r,t,.104,ink);
    line(l,b,l,t,.104,ink);line(r,b,r,t,.104,ink);
  }
  if(site.tennis){
    rect(-11.885,11.885,-5.485,5.485);
    for(const v of [-4.115,4.115])line(-11.885,v,11.885,v,.092,white);
    for(const u of [-6.4,6.4])line(u,-4.115,u,4.115,.092,white);
    line(-6.4,0,6.4,0,.092,white);
  }
  if(site.volley){
    const ink=site.tennis?faded:white;
    rect(-9,9,-4.5,4.5,ink);
    for(const u of [-3,0,3])line(u,-4.5,u,4.5,.098,ink);
  }
  if(site.soccer){
    rect(-19.68,19.60,-9.60,9.60);
    line(0,-9.6,0,9.6,.12,white);
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20,b=(i+1)*Math.PI/20;
      line(3.12*Math.cos(a),3.12*Math.sin(a),3.12*Math.cos(b),3.12*Math.sin(b),.10,white);
    }
  }
  for(const sign of [-1,1]){
    const end=sign*site.end;
    if(site.box==='arc'){
      line(end-sign*6,-1.5,end-sign*6,1.5,.113,faded);
      for(const side of [-1,1])for(let i=0;i<16;i++){
        const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
        line(end-sign*6*Math.cos(a),side*(1.5+6*Math.sin(a)),
          end-sign*6*Math.cos(b),side*(1.5+6*Math.sin(b)),.112,faded);
      }
    } else {
      const v=site.soccer?7.97:4.02;
      line(sign*site.box,-v,sign*site.box,v,.125,white);
      for(const y of [-v,v])line(sign*site.box,y,end,y,.125,white);
    }
  }
}

// Opaque kick boards and a permeable wire mesh, all sites share
// one material. The SRF1 returns at Športová, Šrobárova and Družstevná
// support heights near 4 m. Post spacing and gate positions are inferred.
function surround(site,point,builder,grid,box){
  const [l,r]=site.u,[b,t]=site.v;
  const c=Math.cos(site.a*Math.PI/180),s=Math.sin(site.a*Math.PI/180);
  function wall(u,v,w,d,asEnd){
    const length=Math.hypot(w-u,d-v),count=Math.ceil(length/3.3);
    const DU=(w-u)/length,DV=(d-v)/length;
    const P=(m,h)=>point(u+DU*m,v+DV*m,h);
    const [x,,z]=P(0,0),[X,,Z]=P(length,0);
    const nx=(Z-z)/length,nz=(x-X)/length;
    const corners=[[x+.043*nx,z+.043*nz],[X+.043*nx,Z+.043*nz],
      [X-.043*nx,Z-.043*nz],[x-.043*nx,z-.043*nz]];
    grid?.addPolygon(corners);
    for(let i=0;i<count;i++){
      const a=i*length/count,c=(i+1)*length/count;
      if(i||!asEnd)box(u+DU*a,v+DV*a,-.03,site.h+.08,.087,.087,meshPost);
      const quad=(key,lo,hi,ink)=>builder.addQuad(key,P(a,lo),P(c,lo),P(c,hi),P(a,hi),
        [a,lo],[c,lo],[c,hi],[a,hi],[nx,0,nz],ink);
      quad('plasterClean',.045,.77,[.272,.335,.283]);
      quad('plasterClean',.77,.828,meshPost);
      quad('schoolWire124',.828,site.h,null);
      quad('plasterClean',site.h,site.h+.062,meshPost);
    }
    if(!asEnd)box(w,d,-.03,site.h+.08,.087,.087,meshPost);
  }
  for(const v of [b,t]){
    if(Math.sign(v)===site.gate){
      wall(l,v,l+2.35,v,false);
      wall(l+4.18,v,r,v,false);
    }else wall(l,v,r,v,false);
  }
  for(const [u,sign] of [[l,-1],[r,1]]){
    wall(u,b,u,-1.55,true);
    wall(u,1.55,u,t,true);
    const goal=sign*site.end;
    // The goals set back into the end fence. Heights, steel sections
    // and net depth follow the usual small-field proportions.
    const back=sign*Math.max(Math.abs(u),site.end+.80);
    for(const side of [-1,1]){
      const v=side*1.55;
      box(goal,v,.03,2.1,.10,.10,white);
      box(back,v,-.03,2.05,.076,.076,steel);
      box((goal+back)/2,v,1.97,2.06,Math.abs(goal-back),.068,steel);
      const [x,,z]=point(goal,v,0);
      grid?.addCircle(x,z,.083);
      builder.addQuad('schoolWire124',point(goal,v,.055),point(back,v,.055),point(back,v,2),point(goal,v,2),
        [0,0],[1,0],[1,2],[0,2],[-side*s,0,side*c]);
    }
    box(goal,0,2,2.10,.10,3.2,white);
    const A=point(back,-1.55,.055),B=point(back,1.55,.055);
    const C=point(goal,1.55,.055),D=point(goal,-1.55,.055);
    grid?.addPolygon([A,B,C,D].map(([x,,z])=>[x,z]));
    builder.addQuad('schoolWire124',A,B,point(back,1.55,2),point(back,-1.55,2),
      [0,0],[3.1,0],[3.1,2],[0,2],[sign*c,0,sign*s]);
    builder.addQuad('schoolWire124',point(u,-1.55,2.10),point(u,1.55,2.10),
      point(u,1.55,site.h),point(u,-1.55,site.h),[0,0],[3.1,0],[3.1,site.h-2.1],[0,site.h-2.1],[sign*c,0,sign*s]);
    box(u,0,site.h,site.h+.061,.067,3.1,meshPost);
    for(const v of [-1.55,1.55])box(u,v,2.05,site.h+.08,.08,.08,meshPost);
  }
}

export function schoolPitch124(cx,cz,builder,dem,grid,addBox){
  const site=sites.find(p=>Math.hypot(cx-p.osm[0],cz-p.osm[1])<.75);
  if(!site)return false;
  const {x,z,a,u,v,pad,zones}=site;
  const {point,line}=schoolSurface(builder,dem,x,z,a,...u,...v,pad,zones);
  const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);
  function box(U,V,b,t,w,d,ink){
    const [X,y,Z]=point(U,V,0);
    addBox(builder,'plasterClean',X,Z,y+b,y+t,w,d,c,s,-s,c,ink);
  }
  lines(site,line);
  surround(site,point,builder,grid,box);
  return true;
}
