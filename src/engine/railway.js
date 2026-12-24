// Track bed, sleepers and rails along the OSM tracks. Heights follow the
// airborne scan (DMR 5.0, ÚGKK SR, CC BY 4.0); standard gauge 1435 mm.
import {Color} from 'three';

const bedRgb=new Color('#b9b0a4').toArray(),sleeperRgb=new Color('#8d877e').toArray();
const steelTop=new Color('#a9a7a3').toArray(),rust=new Color('#5b4538').toArray();
const HALF=1.435/2;

export function addRailways(lines,builder,dem,inWorld,{crossing=()=>null}={}){
  for(const {p} of lines){
    if(!p||p.length<2)continue;
    const s=[0];
    for(let i=1;i<p.length;i++)s.push(s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
    const total=s.at(-1);
    if(total<2)continue;
    const n=Math.max(1,Math.round(total/3)),pts=[];
    for(let k=0,j=1;k<=n;k++){
      const d=total*k/n;
      while(j<p.length-1&&s[j]<d)j++;
      const t=(d-s[j-1])/(s[j]-s[j-1]||1);
      const x=p[j-1][0]+(p[j][0]-p[j-1][0])*t,z=p[j-1][1]+(p[j][1]-p[j-1][1])*t;
      pts.push({x,z,d,g:dem.heightAt(x,z)});
    }
    pts.forEach((q,k)=>{
      const a=pts[Math.max(0,k-1)],b=pts[Math.min(n,k+1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1;
      q.nx=-(b.z-a.z)/l;q.nz=(b.x-a.x)/l;
      // A track has no short bumps: mean of the ground over 24 m, never
      // below the ground between the rails.
      let sum=0,c=0;
      for(let m=Math.max(0,k-4);m<=Math.min(n,k+4);m++){sum+=pts[m].g;c++;}
      q.road=crossing(q.x,q.z);
      const side=Math.max(dem.heightAt(q.x+q.nx*1.5,q.z+q.nz*1.5),dem.heightAt(q.x-q.nx*1.5,q.z-q.nz*1.5));
      q.y=q.road??Math.max(sum/c,q.g-.1,side-.15)+.27;
    });
    const at=(q,off,dy)=>[q.x+q.nx*off,q.y+dy,q.z+q.nz*off];
    const foot=(q,off)=>{const x=q.x+q.nx*off,z=q.z+q.nz*off;return [x,Math.min(dem.heightAt(x,z)-.12,q.y-.1),z];};
    for(let k=1;k<=n;k++){
      const a=pts[k-1],b=pts[k];
      if(!inWorld(a.x,a.z,20)||!inWorld(b.x,b.z,20))continue;
      const v0=a.d/2.4,v1=b.d/2.4,up=[0,1,0];
      if(a.road==null||b.road==null){
        builder.addQuad('railBallast',at(a,-1.65,0),at(b,-1.65,0),at(b,1.65,0),at(a,1.65,0),[0,v0],[0,v1],[1.4,v1],[1.4,v0],up,bedRgb);
        for(const o of [-1,1])builder.addQuad('railBallast',at(a,o*1.65,0),at(b,o*1.65,0),foot(b,o*2.7),foot(a,o*2.7),[0,v0],[0,v1],[.5,v1],[.5,v0],[a.nx*o*.35,.94,a.nz*o*.35],bedRgb);
        const m=Math.max(1,Math.round((b.d-a.d)/.65));
        for(let j=0;j<m;j++){
          const c0=(j+.3)/m,c1=(j+.7)/m,mix=(t,off)=>{const u=at(a,off,.035),w=at(b,off,.035);return u.map((x,i)=>x+(w[i]-x)*t);};
          builder.addQuad('plasterClean',mix(c0,-1.25),mix(c1,-1.25),mix(c1,1.25),mix(c0,1.25),[0,0],[.1,0],[.1,1],[0,1],up,sleeperRgb);
        }
      }
      const h=q=>q.road==null?.19:.012,l=q=>q.road==null?.02:-.1;
      for(const o of [-HALF,HALF]){
        builder.addQuad('plasterClean',at(a,o-.036,h(a)),at(b,o-.036,h(b)),at(b,o+.036,h(b)),at(a,o+.036,h(a)),[0,0],[1,0],[1,.1],[0,.1],up,steelTop);
        for(const e of [-1,1])builder.addQuad('plasterClean',at(a,o+e*.036,l(a)),at(b,o+e*.036,l(b)),at(b,o+e*.036,h(b)),at(a,o+e*.036,h(a)),[0,0],[1,0],[1,.1],[0,.1],[a.nx*e,0,a.nz*e],rust);
      }
    }
  }
}
