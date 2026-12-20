import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Tržná 993/6. The grey disc is seen from behind in 1776946636.788964.
// Adjacent panoramas 1776946634.590333 and 1776946633.091265 show the
// no-parking sign facing along the street. On the SRF1 section the pole
// lies near (8.02,1.18) from corner 10. Plate depth spans 0.80..1.59 m.
const colour=hex=>new Color('#'+hex).toArray();
const steel=colour('aaaeb4'),bracket=colour('62616c'),rim=colour('e6e5e3');
const red=colour('bf2032'),blue=colour('113579');
export function trznaSign93(b,i,builder,base,grid){
  if(b.i!==2751 || i!==10 || b.c!=='house' || b.west || b.zbgis || b.square ||
     b.p[i]?.[0]!==212.2 || b.p[i]?.[1]!==500 ||
     b.p[i+1]?.[0]!==221.2 || b.p[i+1]?.[1]!==483.7)return;
  const f=localFacade47(b,i,builder,base);
  const [x,z]=f.at(8.02,1.18);
  grid?.addCircle?.(x,z,.035);
  f.box(7.987,8.053,-.32,2.50,1.147,1.213,steel);
  for(const y of [2.14,2.46])f.box(8.023,8.078,y-.017,y+.017,1.02,1.34,bracket);
  const point=(d,u,v)=>f.p(8.076+d,2.30+v,1.18-u);
  const N=[f.a,0,f.c],back=N.map(t=>-t);
  const uv=[[0,0],[1,0],[1,1],[0,1]];
  const quad=(a,b,c,d,n,tint)=>builder.addQuad('plasterClean',a,b,c,d,...uv,n,tint);
  const fan=(a,b,c,n,tint)=>builder.addTri('plasterClean',a,b,c,...uv.slice(0,3),n,tint,true);
  for(let j=0;j<32;j++){
    const a=j*Math.PI/16,b=(j+1)*Math.PI/16,t=(a+b)/2;
    const edge=(angle,r=.37,depth=.022)=>point(depth,r*Math.cos(angle),r*Math.sin(angle));
    fan(point(0,0,0),edge(b,.37,0),edge(a,.37,0),back,steel);
    quad(edge(a,.37,0),edge(b,.37,0),edge(b),edge(a),
      [f.c*Math.cos(t),Math.sin(t),-f.a*Math.cos(t)],steel);
    quad(edge(a,.355),edge(a),edge(b),edge(b,.355),N,rim);
    quad(edge(a,.29),edge(a,.355),edge(b,.355),edge(b,.29),N,red);
    fan(point(.022,0,0),edge(a,.29),edge(b,.29),N,blue);
  }
  quad(point(.025,-.235,.185),point(.025,.185,-.235),
    point(.025,.235,-.185),point(.025,-.185,.235),N,red);
}
