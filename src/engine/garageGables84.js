// Garages and sheds whose scan section is a plain gable (garageRoofs.js):
// a ridge from end wall to end wall. They used to be closed by a steep tiled
// face at each end; on the photographs the wall goes up to the ridge there.
// Eave and ridge stay as they were read off the scan.
import {roofAt67} from './roofFixes67.js';
import {cover} from './roofs81a.js';

// Gate read off the street view: edge, [middle, width] in metres.
// 2049 has a hipped end on its street view.
const hipped=new Set([2049]);
const gates84={5389:[2,[3.1,4]]};

export function useGables84(models){
  const done=[];
  for(const b of models){
    const k=b.rf?.k;
    if(b.rf?.m!=='mansard'||k?.length!==1||k[0][0].length!==4||k[0][1]?.length||!(b.rise>.3)||b.partOf!=null)continue;
    if(hipped.has(b.i)||b.roofMesh53||b.roof81a||b.roof77||b.ho?.length)continue;
    // The ridge is the 11 cm strip; its two long sides give the direction.
    const r=k[0][0],d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    const s=d(r[0],r[1])<d(r[1],r[2])?[r[0],r[1],r[2],r[3]]:[r[1],r[2],r[3],r[0]];
    if(d(s[0],s[1])>.16)continue;
    const A=[(s[0][0]+s[1][0])/2,(s[0][1]+s[1][1])/2],B=[(s[2][0]+s[3][0])/2,(s[2][1]+s[3][1])/2],L=d(A,B);
    const a=[(B[0]-A[0])/L,(B[1]-A[1])/L];
    const along=b.p.map(([x,z])=>(x-A[0])*a[0]+(z-A[1])*a[1]),side=b.p.map(([x,z])=>(x-A[0])*-a[1]+(z-A[1])*a[0]);
    // Only where the ridge really reaches both ends.
    if(-Math.min(...along)>.8||Math.max(...along)-L>.8)continue;
    const wide=[Math.max(...side),-Math.min(...side)];
    if(Math.min(...wide)<.5)continue;
    const top=b.h+b.rise,q={t:'g',o:A.map(v=>+v.toFixed(3)),a:a.map(v=>+v.toFixed(5)),y:+top.toFixed(3),s:wide.map(w=>+(b.rise/w).toFixed(4))};
    // The order of the two slopes follows from the reader itself.
    const far=side.indexOf(Math.max(...side)),probe=b.p[far];
    if(Math.abs(roofAt67({q:[q]},probe[0]*.98+A[0]*.02,probe[1]*.98+A[1]*.02)-b.h)>.12)q.s.reverse();
    cover(b,{q:[q],h:b.h,src:'garageRoofs'});
    if(gates84[b.i]){b.garageEntries=[gates84[b.i][0]];b.photoGateSpans={[gates84[b.i][0]]:[gates84[b.i][1]]};b.gateCounts={[gates84[b.i][0]]:1};}
    done.push(b.i);
  }
  return done;
}
