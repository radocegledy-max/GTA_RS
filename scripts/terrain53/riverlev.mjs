const L=console.error;console.error=()=>{};const {dem,osm}=await import('./grid.mjs');import {writeFileSync} from 'node:fs';
const p=osm.waterways.find(w=>w.t==='river'&&w.n==='Rimava').p;
const d=[0];for(let i=1;i<p.length;i++)d.push(d[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
const pos=s=>{let i=1;while(i<p.length-1&&d[i]<s)i++;const t=(s-d[i-1])/(d[i]-d[i-1]);return [p[i-1][0]+t*(p[i][0]-p[i-1][0]),p[i-1][1]+t*(p[i][1]-p[i-1][1])]};
const out=[];
for(let s=0;s<d.at(-1);s+=12.5){const [x,z]=pos(s);if(x<-3250||x>2300||z<-2010||z>2500)continue;
 const [a,b]=pos(s-10),[c,e]=pos(s+10),l=Math.hypot(c-a,e-b),nx=(b-e)/l,nz=(c-a)/l;const row=[];
 for(let u=-15;u<=15;u+=1)row.push([x+nx*u,z+nz*u]);
 out.push({s,x,z,h:dem.heightAt(x,z),row});}
writeFileSync('riverlev.json',JSON.stringify(out));L(out.length);
