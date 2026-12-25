// City-wide ground from the state airborne laser scan (DMR 5.0, ÚGKK SR,
// CC BY 4.0). The original 31.5 m grid only follows the streets that were
// driven by the ground scanner; elsewhere it is a coarse satellite model
// that is metres off. The grid below stores the difference on the nodes of
// the rendered terrain. Regenerate with scripts/aerial/.
import grade from '../data/aerial-ground.json' with {type:'json'};
import levels53 from '../data/road-levels53.json' with {type:'json'};

const {x0,z0,step,cols,rows,deltaCm:cm}=grade;
// Cells where a plane between the four nodes misses the scan by more than
// 80 cm (cuttings, embankments, ditches) carry 5 x 5 samples of their own.
const fineAt=new Int32Array((cols-1)*(rows-1)).fill(-1);
grade.fine.cells.forEach((k,n)=>{fineAt[k]=n*25;});
const fineCm=Int16Array.from(grade.fine.cm);
const zEnd=z0+step*(rows-1),FADE=300;

export function aerialDelta(x,z){
  const u=Math.min(cols-1,Math.max(0,(x-x0)/step));
  const v=Math.min(rows-1,Math.max(0,(z-z0)/step));
  const i=Math.min(cols-2,Math.floor(u)),j=Math.min(rows-2,Math.floor(v));
  const s=u-i,t=v-j,k=j*cols+i;
  const q=fineAt[j*(cols-1)+i];
  if(q>=0){
    const a=s*4,b=t*4,m=Math.min(3,Math.floor(a)),n=Math.min(3,Math.floor(b)),f=a-m,g=b-n,o=q+n*5+m;
    return ((fineCm[o]*(1-f)+fineCm[o+1]*f)*(1-g)+(fineCm[o+5]*(1-f)+fineCm[o+6]*f)*g)/100;
  }
  const d=((cm[k]*(1-s)+cm[k+1]*s)*(1-t)+(cm[k+cols]*(1-s)+cm[k+cols+1]*s)*t)/100;
  // The Kurinec extension south of the survey keeps its own basin.
  return z>zEnd?d*Math.max(0,1-(z-zEnd)/FADE):d;
}

export function aerialFineCell(x,z){
  const i=Math.floor((x-x0)/step),j=Math.floor((z-z0)/step);
  return i>=0&&j>=0&&i<cols-1&&j<rows-1&&fineAt[j*(cols-1)+i]>=0;
}

// Decks of six bridges with 36 m of the approaches. The terrain below them
// is the river, the railway or the road underneath, so the street cannot
// follow it. Fades into the ground at both ends.
// v53: stretches of street and cycle path on narrow embankments, levelled
// to the same scan (scripts/roads53/road_levels53.py).
const decks=[...grade.decks,...levels53.levels].map(({road,p})=>{
  const s=[0];
  for(let i=1;i<p.length;i++)s.push(s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);
  return {road,p,s,box:[Math.min(...xs)-3,Math.min(...zs)-3,Math.max(...xs)+3,Math.max(...zs)+3]};
});
// Footpaths beside a bridge pass their own direction and a wider reach.
export function deckLevel(dem,x,z,reach=1.6,dir=null){
  if(!dem.aerialGround)return null;
  let best=null,near=reach,bestW=-1;
  for(const {p,s,box} of decks){
    if(x<box[0]-reach||z<box[1]-reach||x>box[2]+reach||z>box[3]+reach)continue;
    for(let i=1;i<p.length;i++){
      const [ax,az,ay]=p[i-1],[bx,bz,by]=p[i],dx=bx-ax,dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(x-ax-t*dx,z-az-t*dz);
      if(d>=reach)continue;
      if(dir&&Math.abs(dx*dir[0]+dz*dir[1])<.85*Math.hypot(dx,dz))continue;
      const at=s[i-1]+t*(s[i]-s[i-1]),w=Math.min(1,at/14,(s.at(-1)-at)/14);
      // Overlapping profiles hand over where the stronger one takes hold.
      if(best&&(w<bestW-1e-6||(w<=bestW+1e-6&&d>=near)))continue;
      near=d;bestW=w;
      best=[ay+(by-ay)*t,w*w*(3-2*w)];
    }
  }
  if(!best)return null;
  const g=dem.heightAt(x,z);
  return {y:g+(best[0]-g)*best[1],w:best[1]};
}

// Run after the building survey has been applied. That survey is guarded by
// the original datum of each plan, so it must see the unchanged values.
// Heights of walls and roofs are relative to the street and move along.
export function useAerialGround(dem,models){
  if(dem.aerialGround||dem.res!==129||dem.span!==4032||!dem.west)return false;
  const old=models.map(b=>b.p?.length?b.p.map(([x,z])=>dem.heightAt(x,z)):null);
  dem.aerialGround={delta:aerialDelta,fine:aerialFineCell};
  models.forEach((b,n)=>{
    if(!old[n]||!Number.isFinite(b.yg)||!Number.isFinite(b.y0))return;
    const now=b.p.map(([x,z])=>dem.heightAt(x,z));
    const mean=now.reduce((s,h,i)=>s+h-old[n][i],0)/now.length;
    b.groundShift=mean;
    b.yg+=mean;
    b.y0=Math.min(b.y0+Math.min(...now)-Math.min(...old[n]),b.yg);
  });
  return true;
}

// Draws a detail measured in the old absolute heights on corrected ground.
export function liftedBuilder(builder,dy){
  const up=([x,y,z])=>[x,y+dy,z];
  return {
    addTri:(key,a,b,c,...rest)=>builder.addTri(key,up(a),up(b),up(c),...rest),
    addQuad:(key,a,b,c,d,...rest)=>builder.addQuad(key,up(a),up(b),up(c),up(d),...rest),
    addPanel:(key,positions,...rest)=>builder.addPanel(key,positions.map(up),...rest),
  };
}
