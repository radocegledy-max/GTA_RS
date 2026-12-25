const L=console.error;console.error=()=>{};
const {dem,models}=await import('./grid.mjs');
import {writeFileSync} from 'node:fs';
const out=[];
for(const b of models){ if(!b.p?.length)continue;
  const s=[];for(let i=0;i<b.p.length;i++){const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],l=Math.hypot(u-x,v-z),n=Math.max(1,Math.ceil(l));
    for(let k=0;k<n;k++){const t=k/n,px=x+(u-x)*t,pz=z+(v-z)*t;s.push([+px.toFixed(2),+pz.toFixed(2),+dem.heightAt(px,pz).toFixed(3)]);}}
  out.push({i:b.i,yg:b.yg,y0:b.y0,h:b.h,c:b.c,s});}
writeFileSync('bld.json',JSON.stringify(out));L(out.length);
