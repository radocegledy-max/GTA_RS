// Pass 40, t_-7_7. A continuous suspended line clears the roof of
// the small pavilion at 3039. Its far end starts at corner 0 of 3032.
// 250 SRF1 returns at Z=580..629, omitting +/-1 m at the shorter pole.
// Apply the same 16 cm local pavement shift as in pavilions48.js.
const originY=-5.04-.16;
export function pavilionSpan(z){
  const u=z-610;
  return [-514.56554+.207247*u,originY+7.63928-.022186*u+.00285768*u*u,z];
}

// Measured axes and top elevations. Radii, sections and finish estimated
// from the 16 cm voxels. Keep the two posts out of the building mesh.
const posts=[[-515.07,608.59,7.04],[-510.55,629.21,8.48]];
export function nearPavilionPost(x,z){
  return posts.some(([a,c])=>Math.hypot(x-a,z-c)<1.2);
}

export function addPavilionLine(builder,grid,dem){
  const key='anthraciteMetal',tint=[.44,.45,.48],up=[0,1,0];
  const quad=(p,q,r,s,n)=>builder.addQuad(key,p,q,r,s,[0,0],[1,0],[1,1],[0,1],n,tint,true);
  for(const [x,z,height] of posts){
    const base=dem.heightAt(x,z)-.1,top=originY+height;
    const ring=(y,r)=>Array.from({length:8},(_,i)=>[x+r*Math.cos(i*Math.PI/4),y,z+r*Math.sin(i*Math.PI/4)]);
    const foot=ring(base,.116),tip=ring(top,.076);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      quad(foot[i],foot[j],tip[j],tip[i],[foot[i][0]-x,0,foot[i][2]-z]);
      builder.addTri(key,tip[i],tip[j],[x,top,z],[0,0],[1,0],[.5,1],up,tint);
    }
    grid.addPolygon(foot.map(([a,,c])=>[a,c]));
  }
  // Sweep one continuous six-sided section. No vertical collision wall
  // under the suspended cable. Its ends are embedded in masonry and post.
  const normals=Array.from({length:6},(_,i)=>{
    const a=i*Math.PI/3;
    return [.9792*Math.cos(a),Math.sin(a),-.20294*Math.cos(a)];
  });
  let before;
  for(let k=0;k<=24;k++){
    const p=pavilionSpan(578.28+(629.21-578.28)*k/24);
    const ring=normals.map(n=>p.map((x,j)=>x+n[j]*.024));
    if(before)for(let i=0;i<6;i++){
      const j=(i+1)%6;
      quad(before[i],ring[i],ring[j],before[j],normals[i]);
    }
    before=ring;
  }
}
