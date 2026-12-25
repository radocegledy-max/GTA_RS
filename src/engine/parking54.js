// v54. Rows of parking stalls measured on the 2024 orthophoto
// (scripts/roads54/parking54.py). Each row is drawn as one continuous band
// on the rendered ground: the aisle surface from the edge of the modelled
// aisle to the stalls, the stalls in their own paving, and a line between
// neighbouring stalls. Nothing is drawn where a row was not measured.
import data from '../data/parking54.json' with {type:'json'};

export function addParking54(builder,dem,topAt,blocked){
  const ground=(x,z)=>topAt?.(x,z)??dem.heightAt(x,z);
  let stalls=0;
  for(const row of data.rows){
    const [nx,nz]=row.n,L=Math.hypot(row.x2-row.x1,row.z2-row.z1);
    if(L<2)continue;
    const dx=(row.x2-row.x1)/L,dz=(row.z2-row.z1)/L;
    const P=(s,d,lift)=>{
      const x=row.x1+dx*s+nx*d,z=row.z1+dz*s+nz*d;
      return [x,ground(x,z)+lift,z];
    };
    const band=(key,d0,d1,lift,tile)=>{
      const n=Math.max(1,Math.ceil(L/2)),m=Math.max(1,Math.ceil((d1-d0)/2));
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const s0=L*i/n,s1=L*(i+1)/n,a=d0+(d1-d0)*j/m,b=d0+(d1-d0)*(j+1)/m;
        const c=P((s0+s1)/2,(a+b)/2,0);
        if(blocked?.(c[0],c[2]))continue;
        builder.addQuad(key,P(s0,a,lift),P(s1,a,lift),P(s1,b,lift),P(s0,b,lift),
          [s0/tile,a/tile],[s1/tile,a/tile],[s1/tile,b/tile],[s0/tile,b/tile],[0,1,0]);
      }
    };
    const pavers=row.surface==='pavers';
    // aisle: from under the edge of the modelled aisle to the stalls
    if(row.inner>1.2)band('roadPlain',1.2,row.inner,.118,11);
    band(pavers?'sidewalk':'roadPlain',row.inner,row.outer,.128,pavers?4.2:11);
    // lines between stalls, centred in the row
    const count=Math.max(1,Math.floor(L/row.pitch)),start=(L-count*row.pitch)/2;
    for(let k=0;k<=count;k++){
      const s=start+k*row.pitch,w=pavers?.05:.06,m=3;
      for(let j=0;j<m;j++){
        const a=row.inner+.15+(row.outer-row.inner-.3)*j/m,b=row.inner+.15+(row.outer-row.inner-.3)*(j+1)/m;
        const c=P(s,(a+b)/2,0);
        if(blocked?.(c[0],c[2]))continue;
        builder.addQuad(pavers?'curbConcrete':'bayMark',P(s-w,a,.142),P(s+w,a,.142),P(s+w,b,.142),P(s-w,b,.142),[0,0],[.1,0],[.1,1],[0,1],[0,1,0]);
      }
    }
    stalls+=count;
  }
  return stalls;
}
