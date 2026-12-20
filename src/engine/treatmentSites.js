import {treatmentWorks} from './treatmentWorks.js';
import {Color} from 'three';
import {band,cap} from './sobotkaUtilities.js';

// ČOV at the bend in the Rimava. C 3783/2, /14 through /18 and /30.
// GKÚ Bratislava and NLC, Ortofoto_hres and Ortofoto_2cyklus. The
// register supplies each ring. Aerial observations provide partitions,
// arm bearings and surface colours. Rotation changes the bearings over
// time. No SRF1 returns. All vertical dimensions here are visual estimates.
export const treatmentSites={
  ...treatmentWorks,
  507:{c:'commercial',h:0.85,render:cells,ring:[
    [703.4,1164.4],[712.9,1178.6],[755.1,1150],[745.5,1135.8]]},
  529:{c:'commercial',h:1.15,render:grid,ring:[
    [788.4,1213.1],[787.1,1214.1],[767.4,1227.4],[810.8,1292.2],[813.4,1294.1],[815.9,1294.3],
    [818.1,1293.3],[867.6,1260.2],[867,1259.4],[869,1258.2],[870.7,1256.4],[871.6,1254.1],
    [870.6,1251.3],[827.5,1186.7]]},
  527:{c:'house',h:0.64,render:round,ring:[
    [707.7,1132.2],[706.6,1135.2],[706.7,1138.3],[708.1,1141.1],[710.5,1143.1],[713.5,1144],
    [716.5,1143.6],[719.4,1141.9],[721.2,1139.2],[721.7,1136],[720.8,1133],[718.8,1130.5],
    [716,1129.1],[712.9,1128.9],[710,1130.1]]},
  530:{c:'house',h:0.64,render:round,ring:[
    [693.6,1141.5],[691.2,1143.7],[689.9,1146.7],[689.9,1149.8],[691.3,1152.7],[693.7,1154.8],
    [696.7,1155.8],[699.8,1155.4],[702.5,1153.8],[704.3,1151.1],[704.9,1148.1],[704.3,1145.1],
    [702.4,1142.6],[699.7,1141],[696.6,1140.6]]},
  532:{c:'house',h:0.8,render:round,ring:[
    [742.7,1169.9],[739.7,1170.6],[737.2,1172.4],[735.6,1175],[735.1,1178.1],[735.8,1181],
    [737.5,1183.4],[740,1185],[743,1185.6],[746,1184.9],[748.5,1183.2],[750.2,1180.6],
    [750.7,1177.6],[750,1174.6],[748.3,1172.1],[745.7,1170.4]]},
  533:{c:'industrial',h:0.8,render:round,ring:[
    [745.7,1190.2],[741.6,1190.3],[738,1191.8],[735,1194.6],[733.3,1198.2],[733,1202.3],
    [734.1,1206.1],[736.5,1209.3],[740.7,1211.8],[744.7,1212.2],[748.6,1211.2],[751.9,1209],
    [754.2,1205.6],[755.1,1201.5],[754.5,1197.5],[752.4,1193.9],[749.4,1191.4]]},
  534:{c:'house',h:0.8,render:round,ring:[
    [724.2,1182],[722.5,1182.6],[720.6,1184.1],[718.9,1186.6],[718.5,1189.6],[719.2,1192.5],
    [721.1,1194.9],[723.8,1196.4],[726.9,1196.6],[729.8,1195.7],[732,1193.7],[733.2,1191],
    [733.3,1187.8],[732.2,1185.1],[730,1183],[727.2,1181.8]]},
};
for(const site of Object.values(treatmentSites)){
  site.source='ortho_proxy';
  site.flag??='open_basin';
}
const concrete='plasterClean',water='basinWater106';
const rim=[.53,.5,.44],steel=[.25,.4,.48],blue=[.075,.154,.223];
const at=([x,z],[a,c],s)=>[x+(a-x)*s,z+(c-z)*s];
const average=p=>[0,1].map(k=>p.reduce((s,v)=>s+v[k],0)/p.length);
const tint=hex=>new Color('#'+hex).toArray();
function box(builder,p,y0,y1,color){
  band(builder,p,y0,y1,concrete,color);
  cap(builder,p,y1,concrete,color);
}
function lined(b,builder,dem,collider,p,inner){
  const level=b.yg+.14+treatmentSites[b.i].h;
  const bottom=Math.min(...p.map(v=>dem.surfaceAt(...v)))-.6;
  band(builder,p,bottom,level,concrete,[.34,.32,.28]);
  band(builder,inner,level-.24,level,concrete,[.16,.14,.12],true);
  cap(builder,p,level,concrete,rim,inner);
  collider.addPolygon(b.p);
  return level;
}

const arms={
  527:[.831,-.556],530:[.499,.867],
  532:[-.995,-.100],533:[-.725,-.689],534:[-.08,.997],
};
function round(b,builder,dem,collider){
  const origin=average(b.p);
  const radius=b.p.reduce((s,[x,z])=>s+Math.hypot(x-origin[0],z-origin[1]),0)/b.p.length;
  const inner=b.p.map(v=>at(v,origin,.43/radius));
  const level=lined(b,builder,dem,collider,b.p,inner);
  const full=b.i===527||b.i===530;
  cap(builder,inner,level-.19,water,full?[.060,.043,.045]:[.009,.013,.024]);
  const [a,c]=arms[b.i];
  const pt=(s,d)=>[origin[0]+s*a+d*c,origin[1]+s*c-d*a];
  const span=(l,r,s,t,y,h,color)=>box(builder,[pt(l,s),pt(r,s),pt(r,t),pt(l,t)],level+y,level+y+h,color);
  const L=radius-.14;
  if(full){
    span(-L,L,-.145,.145,0,.12,steel);
    return;
  }
  span(-.45,L,-.62,.62,.01,.16,blue);
  span(-.48,.46,-.47,.47,-.18,.52,steel);
  for(const d of [-.57,.57]){
    span(-.45,L,d-.045,d+.045,.93,.09,steel);
    for(let i=0;i<=5;i++){
      const s=-.35+(L+.29)*i/5;
      span(s-.04,s+.04,d-.04,d+.04,.17,.76,blue);
    }
  }
}

function cells(b,builder,dem,collider){
  const [a,c,d,e]=b.p;
  const pt=(u,v)=>at(at(a,c,u),at(e,d,u),v);
  const rect=(l,r,s,t)=>[pt(l,s),pt(r,s),pt(r,t),pt(l,t)];
  const inner=rect(.027,.973,.016,.984);
  const level=lined(b,builder,dem,collider,b.p,inner);
  const edges=[.016,.136,.288,.442,.594,.754,.902,.984];
  const colors=['48443e','463d3c','403c36','514849','473f40','453c40','494044'];
  for(let i=0;i<7;i++){
    const s=edges[i],t=edges[i+1];
    cap(builder,rect(.027,.973,s,t),level-.18,water,tint(colors[i]));
    if(i>0)box(builder,rect(.022,.978,s-.0034,s+.0034),level-.2,level+.05,rim);
  }
}

// HRES local metres. The alternating narrow bands sit between the long
// transverse bridges on the middle rows. Do not cover the open rectangles
// with a hall or continue a floor slab over the curved end of the basin.
const rows=[.85,12.1,29,41.2,53,70,82.05];
const cols=[1,9,17,25,33,41,48.5,56.6,64.9,71.35];
const tones=[
  '50494a 4a4447 534c51 4d454a 575851 66756a b0d297 b6cd9e b6d199',
  '544e52 54545a 4f494d 4e484d 555559 575357 97bb89 a9bab1 abca96',
  '514a4c 80a773 544c50 4d4549 6e8764 565053 96c281 a0c38b 9ec288',
  '575053 4f484a 51494c 92a77e c1c9bc 97a483 615d60 524a4d 585154',
  '595256 5b5a5e 565055 c4cfc7 a9b6b3 c8d1c5 585459 56575c 534c4f',
  '87a574 4d4e4d 554c51 e0e6d7 d9e3da e4ece2 5b5255 54524c 52494d',
].map(row=>row.split(' ').map(tint));
function grid(b,builder,dem,collider){
  const outer=[...b.p.slice(2),...b.p.slice(0,2)];
  const [x,z]=outer[0],L=Math.hypot(outer[1][0]-x,outer[1][1]-z);
  const a=(outer[1][0]-x)/L,c=(outer[1][1]-z)/L;
  const pt=(u,v)=>[x+a*u+c*v,z+c*u-a*v];
  const rect=(l,r,s,t)=>[pt(l,s),pt(r,s),pt(r,t),pt(l,t)];
  const end=[[77.68,1],[80.34,2],[81.63,3.54],[82.05,5.6],[82.05,64.5],
    [81.16,65.05],[81.16,67.1],[80.56,69.14],[79.48,70.68],[77.20,71.35]];
  const inner=[[.85,1],...end,[.85,71.35],[.85,25.41],[.85,23.77]].map(p=>pt(...p));
  const level=lined(b,builder,dem,collider,outer,inner);
  const reach=v=>{
    const i=end.findIndex(p=>p[1]>=v);
    if(i<=0)return end[0][0];
    const [u,s]=end[i-1],[r,t]=end[i];
    return u+(r-u)*(v-s)/(t-s);
  };
  const beam=(l,r,s,t,y,h,color)=>box(builder,rect(l,r,s,t),level+y,level+y+h,color);
  for(let i=0;i<6;i++)for(let j=0;j<9;j++){
    const l=rows[i],r=rows[i+1],s=cols[j],t=cols[j+1];
    const limits=i===5?[s,...end.map(v=>v[1]).filter(v=>v>s&&v<t),t]:[s,t];
    for(let k=1;k<limits.length;k++){
      const v=limits[k-1],w=limits[k];
      const p=[pt(l,v),pt(Math.min(r,reach(v)),v),pt(Math.min(r,reach(w)),w),pt(l,w)];
      cap(builder,p,level-.19,water,tones[i][j]);
    }
  }
  for(const u of rows.slice(1,-1))beam(u-.19,u+.19,.85,71.53,-.2,.26,rim);
  for(const v of cols.slice(1,-1)){
    beam(.72,reach(v)+.15,v-.2,v+.2,-.20,.38,blue);
    for(const d of [-.18,.18])beam(.68,reach(v)+.17,v+d-.033,v+d+.033,.18,.065,steel);
  }
  for(const [l,r] of [[12.1,29],[53,70]]){
    beam((l+r)/2-.17,(l+r)/2+.17,.9,71.42,-.19,.33,steel);
    // Two grilles per group, centred over the partition lines.
    // The light crosspieces repeat at approximately 1.2 m in HRES.
    for(const v of [9,17,33,41,56.6,64.9]){
      const light=(v>50&&l<20)||(v>30&&v<45&&l>50);
      beam(l,r,v-2.06,v+2.06,-.18,.19,light?[.64,.69,.66]:[.017,.026,.032]);
      for(const d of [-2.08,2.08])beam(l,r,v+d-.083,v+d+.083,.01,.15,steel);
      for(let i=0;i<13;i++){
        const u=l+1.23+i*1.205;
        beam(u,u+.11,v-2.13,v+2.13,.01,.115,light?rim:steel);
      }
    }
  }
}
