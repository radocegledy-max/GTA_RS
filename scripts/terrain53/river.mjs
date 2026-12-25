const L=console.error;console.error=()=>{};const {dem,osm}=await import('./grid.mjs');import {writeFileSync} from 'node:fs';
const {createRimavaChannel}=await import('/tmp/claude-0/s/895844480482/scratchpad/ag/teren/src/engine/rimavaRiver.js');
const p=osm.waterways.find(w=>w.t==='river'&&w.n==='Rimava').p;const ch=createRimavaChannel(p);
const d=[0];for(let i=1;i<p.length;i++)d.push(d[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
const pos=s=>{let i=1;while(i<p.length-1&&d[i]<s)i++;const t=(s-d[i-1])/(d[i]-d[i-1]);return [p[i-1][0]+t*(p[i][0]-p[i-1][0]),p[i-1][1]+t*(p[i][1]-p[i-1][1])]};
const out=[];
for(let s=0;s<d.at(-1);s+=25){const [x,z]=pos(s);if(x<-1900||x>1700||z<-1700||z>1500)continue;
 const [a,b]=pos(s-10),[c,e]=pos(s+10),l=Math.hypot(c-a,e-b),nx=(b-e)/l,nz=(c-a)/l;const row=[];
 for(let u=-40;u<=40;u+=1){const px=x+nx*u,pz=z+nz*u;row.push([px,pz,dem.heightAt(px,pz),ch.depthAt(px,pz)]);}
 out.push({s,x,z,nx,nz,row});}
writeFileSync('river.json',JSON.stringify(out));L(out.length,d.at(-1));
