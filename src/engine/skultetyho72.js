// Škultétyho 1162/5 and 362/3. GKÚ ZBGIS/INSPIRE Buildings (CC BY 4.0)
// provides two heights above the LOWEST ground and publicServices for
// both. Their combined survey area covers both street footprints. The
// seam is offset 2–3 m vs OSM. Keep separate IDs and the original seam.
// GKÚ/NLC orthophoto and DMP 1.0 resolve a metal gable, narrow connecting
// strip and a terra cotta ridge with a short street hip. Eaves and window
// grid remain estimates. The 8 and 24 interior returns alone are inadequate.
const sites={
  4539:{key:'BC91283D-9FB5-4D2C-8572-3B0C1E814244',height:14,rise:2.52,roof:'roofFlatWhite',
    p:[[-458.2,-232.6],[-443.6,-244.4],[-451.9,-254.1],[-466,-242.1],[-465.8,-241.7]]},
  5347:{key:'141949C4-CB43-4D61-A92B-5582F1A13F1B',height:11,rise:3.47,roof:'roofTerra',
    p:[[-458.2,-232.6],[-465.8,-241.7],[-475.4,-233.7],[-467.8,-224.6]]}
};
const original=(b,s)=>s&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.west&&!b.square&&!b.sectionEave&&
  b.rf?.m==='hip'&&b.p?.length===s.p.length&&s.p.every(([x,z],k)=>b.p[k][0]===x&&b.p[k][1]===z);
const peak=(b,s)=>+(s.height-(b.yg-b.y0)).toFixed(3);
export function prepareSkultetyho72(models,survey){
  for(const b of models){
    const s=sites[b.i],src=survey?.[b.i];
    if(!original(b,s)||b.c!=='house'||b.h!==3.8||b.surveyRidge||src?.ref!==s.key||
       src.h!==s.height||src.use!=='publicServices'||src.iou<.67)continue;
    const top=peak(b,s),h=+(top-s.rise).toFixed(3);
    Object.assign(b,{skultetyho72:true,c:'civic',w:'plasterClean',r:s.roof,h,
      rf:{m:'hip'},rise:s.rise,surveyRidge:top,estimate:{source:'partial',h,ref:s.key}});
  }
}
const mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
const pos=([x,z],y)=>[x,y,z];
export function skultetyho72Roof(b,builder,y,pitch,tint){
  const s=sites[b.i];
  if(!b.skultetyho72||!original(b,s)||b.c!=='civic'||b.surveyRidge!==peak(b,s)||b.r!==s.roof||
      Math.abs(b.h+s.rise-b.surveyRidge)>.0001)return false;
  function end(a,c,t){
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
    builder.addTri('plasterClean',pos(a,y),pos(c,y),t,[0,0],[L/4,0],[L/8,(t[1]-y)/4],[-dz/L,0,dx/L],tint);
  }
  const quad=(p,q,r,t)=>{pitch(p,q,r);pitch(p,r,t);};
  const [a,c,d,e,g]=b.p,top=y+s.rise;
  if(b.i===4539){
    // Left 2.43 m of the 18.77 m street frontage is the low link.
    const l=mix(a,c,.1294),r=mix(e,d,.135);
    const x=pos(mix(a,c,.547),top),z=pos(mix(e,d,.556),top);
    quad(pos(a,y),pos(l,y),pos(r,y),pos(g,y));
    pitch(pos(g,y),pos(r,y),pos(e,y));
    quad(pos(l,y),x,z,pos(r,y));
    quad(x,pos(c,y),pos(d,y),z);
    end(l,c,x);end(d,r,z);
  }else{
    // Ridge runs from the rear gable down to a 1.55 m clipped hip.
    const l=mix(e,a,.495),r=mix(c,d,.505);
    const x=pos(mix(l,r,.131),top),z=pos(r,top);
    const g0=mix(e,l,.741),g1=mix(a,l,.741);
    const h0=pos(g0,y+s.rise*.741),h1=pos(g1,y+s.rise*.741);
    quad(pos(e,y),pos(d,y),z,x); // subdivide the street edge below
    quad(pos(a,y),x,z,pos(c,y));
    end(c,d,z);
    end(e,a,h0);
    const dx=a[0]-e[0],dz=a[1]-e[1],L=Math.hypot(dx,dz);
    builder.addTri('plasterClean',pos(a,y),h1,h0,[0,0],[1,.64],[2,.64],[-dz/L,0,dx/L],tint);
    pitch(pos(e,y),x,h0);pitch(h0,x,h1);pitch(h1,x,pos(a,y));
  }
  return true;
}
