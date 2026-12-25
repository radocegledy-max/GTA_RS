import earcut from 'earcut';
import {Vector3} from 'three';
import {rod} from './mastRod91.js';
import {band,cap} from './sobotkaUtilities.js';

// ČOV, west bank of the installation. GKÚ/NLC Ortofoto_hres and
// Ortofoto_2cyklus show the circular vessels, open ring, roof breaks and
// metal strips. The C plan defines collision. Dimensions in Y are proxies,
// including the diameter of the two short overhead connections. There is
// no evidence for the stock commercial fronts or residential windows.
const common={category:'industrial',flag:'technical'};
export const treatmentWorks={
  517:{...common,c:'commercial',h:6.2,render:station,ring:[
    [742.2,1266.3],[751.5,1260.3],[753,1262.4],[756.3,1260.4],[754.2,1257.1],[749.9,1259.8],
    [745.8,1253.4],[749,1255.4],[753.3,1256.5],[757.8,1256],[761.8,1254],[764.8,1250.5],
    [766.5,1246.3],[766.5,1241.8],[765,1237.5],[762,1234],[758,1231.9],[753.4,1231.3],
    [749,1232.3],[745.3,1234.8],[742.7,1238.5],[741.5,1242.8],[742,1247.3],[737.2,1239.9],
    [739.2,1238.6],[737.5,1236.1],[735.6,1237.3],[733.6,1234.1],[731.4,1235.5],[729.4,1232.5],
    [725.3,1235.1],[726.2,1236.4],[725.5,1237],[726,1237.7],[726.8,1237.3],[727.3,1238.1],
    [725.2,1239.5],[730.2,1247.3],[728.9,1248.2],[730.3,1250.3],[731.6,1249.5]]},
  524:{...common,c:'house',h:3.9,render:annex,ring:[
    [735.2,1264.8],[739.5,1262],[734.6,1254.2],[730.1,1257]]},
  528:{...common,c:'house',h:4.14,render:vessel,ring:[
    [731.3,1217],[729.2,1218.1],[727.8,1219.9],[727.5,1222.2],[728.3,1224.6],[730.6,1226.5],
    [732.8,1226.8],[735.1,1226.2],[736.7,1224.6],[737.4,1222.3],[737.1,1220.1],[735.8,1218.1],
    [733.7,1217]]},
  531:{...common,c:'house',h:4.14,render:vessel,ring:[
    [714.7,1229.4],[711.7,1229.6],[709.6,1231.1],[708.6,1233.6],[709,1236.3],[710.7,1238.3],
    [712.9,1239.1],[715.3,1238.9],[717.4,1237.4],[718.4,1235.2],[718.2,1232.7],[716.9,1230.5]]},
  556:{...common,c:'commercial',h:6.2,render:blueHall,ring:[
    [768.3,1275.8],[780.9,1295.1],[799.5,1282.9],[786.9,1263.6]]},
  522:{...common,c:'commercial',h:8.6,render:hipHall,ring:[
    [873.5,1121.8],[837.5,1157.9],[839.6,1159.9],[837.1,1162.5],[836.4,1161.8],[834.3,1163.8],
    [835,1164.5],[832.6,1166.9],[837.2,1171.6],[836.7,1172],[837.5,1173],[838.1,1172.4],
    [846.6,1181.1],[889.4,1137.9],[889.7,1137.5],[873.8,1121.4]]},
};
const neutral=[.47,.45,.42],metal=[.41,.46,.49],light=[.56,.59,.56];
const k='plasterClean';
const at=([x,z],[a,c],s)=>[x+(a-x)*s,z+(c-z)*s];
const average=p=>[0,1].map(j=>p.reduce((s,v)=>s+v[j],0)/p.length);
const ground=(b,dem)=>Math.min(...b.p.map(p=>dem.surfaceAt(...p)))-.57;
const roof=b=>b.yg+.14+treatmentWorks[b.i].h;
function frame(p){
  const [[x,z],[a,c]]=p,L=Math.hypot(a-x,c-z);
  const u=(a-x)/L,v=(c-z)/L;
  return (s,t)=>[x+u*s+v*t,z+v*s-u*t];
}
const plate=(builder,p,heights,color,key=k)=>{
  const map=p.map(([x,z])=>[x/3,z/3]);
  const points=p.map(([x,z],i)=>[x,heights[i],z]);
  builder[p.length===3?'addTri':'addQuad'](key,...points,...map,[0,1,0],color,true);
};
function slab(builder,p,y,color){
  const indices=earcut(p.flat());
  for(let j=0;j<indices.length;j+=3)
    plate(builder,indices.slice(j,j+3).map(i=>p[i]),[y,y,y],color);
}
function pad(builder,p,y,h,col){
  band(builder,p,y,y+h,k,col);
  cap(builder,p,y+h,k,col);
}
function station(b,builder,dem,grid){
  const y=roof(b),p=b.p,base=ground(b,dem);
  grid.addPolygon(p);
  // One parcel has both the dark service wing and a large open ring.
  // Close the cadastral chord on both pieces, without bridging the ring.
  const body=[...p.slice(0,7),...p.slice(22)];
  const circle=p.slice(6,23),origin=average(circle);
  const inside=circle.map(q=>at(q,origin,.054));
  const edge=b.yg+.14+1.1;
  band(builder,circle,base,edge,k,[.37,.32,.27]);
  band(builder,inside,edge-.5,edge,k,[.19,.17,.13],true);
  cap(builder,circle,edge,k,[.56,.49,.39],inside);
  // The interior is green in both cycles. No water is inferred.
  cap(builder,inside,edge-.48,'grass',[.94,1,.89]);
  band(builder,body,base,y,k,neutral);
  slab(builder,body,y,[.122,.120,.128]);
  const pt=frame(p);
  const rect=(l,r,s,t)=>[pt(l,s),pt(r,s),pt(r,t),pt(l,t)];
  pad(builder,rect(.15,9.87,.11,10.22),y,.055,light);
  pad(builder,rect(4.19,6.1,.35,31.42),y,.115,[.225,.31,.32]);
  pad(builder,rect(2.85,7.44,31.84,35.27),y,.10,light);
}
function annex(b,builder,dem,grid){
  grid.addPolygon(b.p);
  band(builder,b.p,ground(b,dem),roof(b),k,neutral);
  cap(builder,b.p,roof(b),k,light);
}
function vessel(b,builder,dem,grid){
  grid.addPolygon(b.p);
  const centre=average(b.p);
  const circle=r=>b.p.map(point=>at(centre,point,r/Math.hypot(
    point[0]-centre[0],point[1]-centre[1])));
  const y=roof(b),p=b.p;
  band(builder,p,ground(b,dem),y,k,[.62,.65,.66]);
  cap(builder,p,y,k,[.64,.66,.68],circle(4.72));
  const rings=[[4.72,0],[4.32,.42],[3.58,.82],[2.65,1.12],[1.68,1.27]];
  for(let j=1;j<rings.length;j++){
    const [r,h]=rings[j-1],[s,t]=rings[j],outer=circle(r),inner=circle(s);
    for(let i=0;i<p.length;i++){
      const n=(i+1)%p.length;
      plate(builder,[outer[i],outer[n],inner[n],inner[i]],[y+h,y+h,y+t,y+t],metal);
    }
  }
  pad(builder,circle(1.68),y+1.27,.23,[.33,.23,.19]);
  pad(builder,circle(.84),y+1.5,.32,[.22,.19,.16]);
  // One radial connection from each top cap to the small pale roof.
  // Station base is -9.78 game metres on the current terrain.
  const dock=frame(treatmentWorks[517].ring)(b.i===528?6.84:3.57,34.8);
  rod(builder,new Vector3(centre[0],y+1.65,centre[1]),
    new Vector3(dock[0],-9.78+treatmentWorks[517].h+.14,dock[1]),.34,[.5,.4,.32]);
}
function blueHall(b,builder,dem,grid){
  grid.addPolygon(b.p);
  const y=roof(b),high=y+1.66;
  const [a,c,d,e]=b.p,left=at(a,e,.49),right=at(c,d,.49);
  band(builder,b.p,ground(b,dem),y,k,neutral);
  plate(builder,[a,c,right,left],[y,y,high,high],[.092,.147,.219]);
  plate(builder,[left,right,d,e],[high,high,y,y],[.068,.103,.155]);
  for(const [u,v,w] of [[c,d,right],[e,a,left]])
    builder.addTri(k,[u[0],y,u[1]],[v[0],y,v[1]],[w[0],high,w[1]],
      [0,0],[5,0],[2.45,.54],[u[1]-v[1],0,v[0]-u[0]],neutral,true);
}
// Súp. č. 1843. The airborne scan (DMP 1.0, ÚGKK SR, 2019–2020) replaces the
// 6.2 m proxy and the invented hip: along edge 0 (s) and into the plan (t)
// it gives a lean-to against the north-west wall (t < 3.1, s < 47.5,
// 4.2 → 4.8 m), the main hall (s < 41.5: eaves 8.6 m, ridge 10.9 m at
// t = 13.1) and a taller bay beyond it (eaves 9.85 m, ridge 12.1 m), both
// with gable ends. No ground survey reaches the walls: they stay blank.
function hipHall(b,builder,dem,grid){
  grid.addPolygon(b.p);
  const base=b.yg+.14,low=ground(b,dem),pt=frame(b.p);
  band(builder,b.p,low,base+4.2,k,neutral);
  slab(builder,b.p,base+4.2,[.45,.57,.65]);
  const lean=[pt(-.69,-.22),pt(47.5,-.22),pt(47.5,3.1),pt(-.69,3.1)];
  plate(builder,lean,[base+4.2,base+4.2,base+4.8,base+4.8],[.45,.57,.65]);
  for(const [l,r] of [[lean[1],lean[2]],[lean[3],lean[0]]])
    builder.addTri(k,[l[0],base+4.2,l[1]],[r[0],base+4.2,r[1]],
      l===lean[1]?[r[0],base+4.8,r[1]]:[l[0],base+4.8,l[1]],
      [0,0],[1.1,0],[l===lean[1]?1.1:0,.2],[r[1]-l[1],0,l[0]-r[0]],neutral,true);
  for(const [s0,s1,eave,crest] of [[-.69,41.5,8.6,10.9],[41.5,61.72,9.85,12.1]]){
    const y=base+eave,high=base+crest;
    const a=pt(s0,3.1),c=pt(s1,3.1),d=pt(s1,23.05),e=pt(s0,23.05);
    const start=pt(s0,13.1),end=pt(s1,13.1);
    band(builder,[a,c,d,e],low,y,k,neutral);
    plate(builder,[a,c,end,start],[y,y,high,high],[.45,.57,.65]);
    plate(builder,[start,end,d,e],[high,high,y,y],[.59,.70,.74]);
    for(const [u,v,w] of [[c,d,end],[e,a,start]])
      builder.addTri(k,[u[0],y,u[1]],[v[0],y,v[1]],[w[0],high,w[1]],
        [0,0],[6.65,0],[3.33,(crest-eave)/3],[u[1]-v[1],0,v[0]-u[0]],neutral,true);
    band(builder,[a,c,d,e],y-.09,y,k,metal);
  }
}
