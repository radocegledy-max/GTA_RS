import {Color,Vector3} from 'three';
import {localFacade47} from './retail47.js';

// Four industrial BU records, C 2730, physically joined at /115–/58
// and /58–/57. The register measures top of construction from the
// lowest ground. The GKÚ/NLC orthophoto resolves all four ridges.
// SRF1 is sparse at /115 and absent at /57. Only /116 has a usable
// gable section. Rise on the other roofs is an estimate based on
// span and nearby slopes. No unsupported doors, windows or signs.
const halls=[
  {i:6541,ref:'3A946611-EF84-4EC0-BF72-0E8CEE5F363A',height:6,rise:1.28,
    p:[[-1132.1426,-789.0147],[-1073.5776,-787.1918],[-1073.1845,-800.1878],[-1131.7497,-802.0106]],
    gables:[1,3],f:[0,0,2,0]},
  {i:6542,ref:'43DD2B4D-FE62-49C7-882D-E9757C4CBF39',height:7,rise:1.58,
    p:[[-1131.6649,-835.0107],[-1130.6856,-822.7837],[-1095.1043,-825.6665],[-1096.094,-837.9029]],
    gables:[0,2],f:[0,2,2,2]},
  {i:4119,ref:'21BF6AA2-2E78-4A1F-B50D-81CE15C1C0DD',height:7,rise:1.45,
    p:[[-1073.5776,-787.1918],[-1056.6499,-786.527],[-1044.7362,-786.0566],
      [-1045.413,-800.1587],[-1073.1845,-800.1878]],gables:[2,4],f:[0,0,2,2,0]},
  {i:4121,ref:'F9CF12BE-D0EE-4E1D-98D2-9C5E6C1A40A5',height:7,rise:1.36,
    p:[[-1056.6499,-786.527],[-1054.7605,-740.4199],[-1041.3688,-741.5779],[-1044.7362,-786.0566]],
    gables:[1,3],f:[0,0,2,0]}
];

export function addHalls2730(models,raw,dem){
  if(raw.length<6541 || halls.some(r=>raw[r.i]?.zbgis && raw[r.i].zbgis!==r.ref))return;
  const old=models.find(b=>b.i===4119),wing=models.find(b=>b.i===4121);
  if(!old||!wing||old.p.length!==8||wing.p.length!==4||old.p[0][0]!==-1071.4||wing.p[0][0]!==-1056.9)return;
  if(raw[6541]||raw[6542]||models.some(b=>b.i===6541||b.i===6542||halls.some(q=>q.ref===b.zbgis)))return;
  for(const entry of halls){
    const {i,ref,height,rise,gables}=entry;
    const p=entry.p.map(q=>q.slice()),g=p.map(q=>dem.heightAt(...q));
    const yg=g.reduce((s,n)=>s+n,0)/p.length,y0=Math.min(...g);
    const top=height-(yg-y0),h=top-rise;
    const b=i===4119?old:i===4121?wing:null;
    const patch={i,p,yg,y0,h,rise,surveyRidge:top,calibrated:true,halls2730:gables,
      zbgis:ref,c:'industrial',f:entry.f.slice(),l:0,rf:{m:'hip',e:p},
      w:'industrialWall',r:'roofSoffit',x:'#ced1d2'};
    if(b)Object.assign(b,patch,{buFootprint:b.p});
    else models.push(patch);
    raw[i]={...raw[i],...(b?{buFootprint:raw[i].p}:{}),p,t:'industrial',
      n:raw[i]?.n??'',h:height,zbgis:ref};
  }
}

const paint=s=>new Color(s).toArray();
const pale=paint('#dae0e1'),white=paint('#e9eff0'),steel=paint('#b6c3c6');
const oxide=paint('#95796a'),dark=paint('#825f53'),wall=paint('#ced1d2');
const mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);

// Median colour changes per slope, sampled on the two halves of /58.
// Use the measured patches without introducing guessed panel geometry.
const oxidation=[
  [[.30,oxide],[.49,paint('#a09288')],[.75,steel],[1,paint('#a8aca9')]],
  [[.33,dark],[.52,steel],[.91,oxide],[1,paint('#a39b95')]]
];

export function drawHalls2730(b,builder){
  const y=b.yg+.14,p=b.p,n=p.length;
  const tops=p.map(([x,z])=>[x,y+b.h,z]);
  const ridge=j=>{
    const point=mid(tops[j],tops[(j+1)%n]);point[1]+=b.rise;
    return point;
  };
  const [a,c]=b.halls2730,first=ridge(a),last=ridge(c);
  function tri(A,B,C,color,key='roofSoffit'){
    const v=new Vector3(...A),r=new Vector3(...B).sub(v),s=new Vector3(...C).sub(v);
    const N=r.cross(s).normalize().toArray();
    builder.addTri(key,A,B,C,[0,0],[1,0],[0,1],N,color);
  }
  for(let i=0;i<n;i++){
    const f=localFacade47(b,i,builder,y);
    f.face(0,f.L,-2,b.h,0,wall);
    if(i===a||i===c)tri(tops[i],tops[(i+1)%n],i===a?first:last,wall,'plasterClean');
  }
  for(const [j,k,left,right]of [[a,c,first,last],[c,a,last,first]]){
    const start=(j+1)%n,A=tops[start],B=tops[k];
    const bands=b.i===4119?oxidation[j===c?0:1]:[[1,b.i===6542?white:pale]];
    // Preserve the extra BU corner of /58 at its junction with /57.
    const extra=(start+1)%n,point=extra===k?null:tops[extra];
    const split=point?Math.hypot(point[0]-A[0],point[2]-A[2])/Math.hypot(B[0]-A[0],B[2]-A[2]):null;
    const eave=t=>!point?mix(A,B,t):t<=split?mix(A,point,t/split):mix(point,B,(t-split)/(1-split));
    let l=0;
    for(const [end,color]of bands){
      for(const r of split>l && split<end?[split,end]:[end]){
        const x=eave(l),z=eave(r),u=mix(left,right,l),v=mix(left,right,r);
        tri(x,z,v,color);tri(x,v,u,color);l=r;
      }
    }
  }
}
