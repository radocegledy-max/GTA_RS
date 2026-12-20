import grade from '../data/narcisova-ground.json' with {type:'json'};

// Local DMR inset at the Narcisová works. The 31.5 m source grid runs
// diagonally through two roofs here. Keep it intact for registering SRF1.
// The render mesh uses 4 x 4 subcells per 15.75 m terrain quad. The new
// heights are deltas above the same bilinear DEM, in millimetres.
const {x0,z0,step,deltaMm:h}=grade;
const nx=h[0].length-1,nz=h.length-1,sub=4;
const x1=x0+nx*step,z1=z0+nz*step;
const coarse=(nx/sub+1)*(nz/sub+1);
const patch={
  vertices:(nx+1)*(nz+1)-coarse,
  replaces(x,z){return x>=x0&&x<x1&&z>=z0&&z<z1},
  delta(x,z){
    if(x<=x0||x>=x1||z<=z0||z>=z1)return 0;
    const a=(x-x0)/step,b=(z-z0)/step;
    const i=Math.min(Math.floor(a),nx-1),j=Math.min(Math.floor(b),nz-1);
    const u=a-i,v=b-j;
    // Match the exact diagonal in city.js. Only the coarse bilinear
    // component differs from the fine triangle, by at most 7 mm here.
    return (h[j][i]*(1-Math.max(u,v))+h[j+1][i+1]*Math.min(u,v)
      +h[j+1][i]*Math.max(0,v-u)+h[j][i+1]*Math.max(0,u-v))/1000;
  },
  append(dem,pos,uv,idx,cols,rows,extra){
    const c0=(x0+dem.half)/(step*sub)+extra,r0=(z0+dem.half)/(step*sub);
    let next=cols*rows;
    const verts=new Uint32Array((nx+1)*(nz+1));
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const n=j*(nx+1)+i;
      if(!(i%sub||j%sub)){
        // Share every original vertex, including all boundary corners.
        verts[n]=(r0+j/sub)*cols+c0+i/sub;
        continue;
      }
      const k=next++,x=x0+i*step,z=z0+j*step;
      verts[n]=k;
      pos.set([x,dem.heightAt(x,z),z],3*k);
      uv.set([(x+dem.half)/dem.span,1-(z+dem.half)/dem.span],2*k);
    }
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const n=j*(nx+1)+i,m=n+nx+1;
      idx.push(verts[n],verts[m],verts[m+1],verts[n],verts[m+1],verts[n+1]);
    }
  },
};

// Activated when the 3D city is assembled. Standalone DemField samplers
// in the scan pipeline continue to see the original registration heights.
export function rebaseNarcisova(models,dem){
  if(dem.res!==grade.res||dem.span!==grade.span||dem.centerMeters!==grade.center_m)return;
  dem.narcisovaGround=patch;
  for(const b of models){
    if(!grade.ids.includes(b.i)||!b.p?.length||b.p.some(v=>!patch.replaces(...v)))continue;
    const heights=b.p.map(v=>dem.heightAt(...v));
    // These seven polygons have no street-tagged edges. Use the same
    // vertex mean as compile_buildings_3d.py and the low corner for BU.
    b.y0=+Math.min(...heights).toFixed(2);
    b.yg=+(heights.reduce((s,v)=>s+v,0)/heights.length).toFixed(2);
    b.narcisovaGrade=true;
    if(b.i===5782&&b.zbgis==='4D0210E0-D27B-48FE-AA66-30DB29D960A9'){
      b.h=+(3-.08-(b.yg-b.y0)).toFixed(2);
      b.calibrated=true;
    }
  }
}
