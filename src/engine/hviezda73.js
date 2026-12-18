// Orthophoto GKÚ/NLC, DMP 1.0 and ZBGIS/INSPIRE Buildings (CC BY 4.0).
// The BU numbers are measured heights from the lowest ground to the top
// (vertical accuracy 1 m). Roof breaks and materials follow the two rasters.
// These three roofs have insufficient mobile returns to recover their eaves.
// Keep eaves, exact pitch, curvature and street elevations marked partial.
const sites={
  4381:{key:'CAAEBC55-3FDC-487C-8C64-F3C5D51BA674',height:13,rise:4.54,roof:'roofTerra',kind:'publicServices',
    p:[[-275.7,-368],[-287.6,-352.9],[-271.2,-335.3],[-260.5,-348.1],[-262.7,-350],[-262.1,-350.8],[-264.5,-353.4],[-263.3,-354.4]]},
  4349:{key:'31EB7439-5A58-45E4-9790-F8A16AFABA87',height:5,rise:.87,roof:'roofBitumen',kind:'industrial',
    p:[[-420,-760.4],[-412.3,-772.1],[-428.1,-782.4],[-435.8,-770.7]]},
  4391:{key:'575C8A6B-334C-4405-B2C3-2E765E80FC40',height:5,rise:1.55,roof:'roofBitumen',kind:'industrial',
    p:[[-544.2,-796.4],[-554.3,-804.8],[-563.8,-793.4],[-553.7,-784.9]]}
};
const original=(b,s)=>s&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.west&&!b.square&&!b.sectionEave&&
  b.p?.length===s.p.length&&s.p.every(([x,z],k)=>b.p[k][0]===x&&b.p[k][1]===z);
const peak=(b,s)=>+(s.height-(b.yg-b.y0)).toFixed(3);
export function prepareHviezda73(models,survey){
  for(const b of models){
    const s=sites[b.i],src=survey?.[b.i],civic=b.i===4381;
    if(!original(b,s)||b.c!==(civic?'commercial':'industrial')||b.h!==(civic?4.6:5.6)||
       b.rf?.m!==(civic?'flat':'hip')||b.surveyRidge||b.calibrated||b.estimate||
       src?.ref!==s.key||src.h!==s.height||src.use!==s.kind||!(src.iou>=.7))continue;
    const top=peak(b,s),h=+(top-s.rise).toFixed(3);
    if(!(h>2.6))continue;
    if(civic)b.c='civic';
    // Yard paving is along edge 3 on both orthophotos. The individual
    // opening position on that side is still inferred by the renderer.
    else b.garageEntry??=3;
    Object.assign(b,{hviezda73:true,w:'plasterClean',r:s.roof,h,rf:{m:'hip'},rise:s.rise,
      surveyRidge:top,estimate:{source:'partial',h,ref:s.key}});
  }
}
const mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
export function hviezdaRoof73(b,builder,y,pitch,tint){
  const s=sites[b.i];
  if(!b.hviezda73||!original(b,s)||b.rf?.m!=='hip'||b.rf.e||b.c!==(b.i===4381?'civic':'industrial')||
     b.surveyRidge!==peak(b,s)||b.r!==s.roof||Math.abs(b.h+s.rise-b.surveyRidge)>.0001)return false;
  const pos=([x,z],rise=0)=>[x,y+rise,z];
  const quad=(p,q,r,t)=>{pitch(p,q,r);pitch(p,r,t);};
  function wall(a,c,ha,hc){
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz),n=[-dz/L,0,dx/L];
    const p=pos(a),q=pos(c),u=pos(a,ha),v=pos(c,hc);
    const uv=([x,h,z])=>[(x*dx+z*dz)/(L*4),(h-y)/4];
    const tri=(a,c,d)=>builder.addTri('plasterClean',a,c,d,uv(a),uv(c),uv(d),n,tint);
    if(hc>0)tri(p,q,v);
    if(ha>0)tri(p,v,u);
  }
  const [a,c,d,e,g,k,l,m]=b.p;
  if(b.i===4381){
    // Hviezdoslavova 449/26. The ridge runs parallel to the street,
    // 9.18 m behind it. The pale rear skirt begins at 14.7 m. The darker
    // side strip runs the full 16.5 m from the street to the first step.
    const side=mix(c,d,.862),left=mix(c,a,.483),right=mix(side,g,.565);
    const rear=mix(c,a,.774),seam=mix(a,m,.617),join=mix(rear,mix(side,g,.905),.638);
    const low=1.61,crest=pos(left,s.rise),end=pos(right,s.rise),r=pos(rear,low),j=pos(join,low);
    quad(pos(c),pos(side),end,crest);
    quad(crest,end,j,r);
    pitch(end,pos(g),j);
    pitch(j,pos(g),pos(k));pitch(j,pos(k),pos(l));pitch(j,pos(l),pos(m));pitch(j,pos(m),pos(seam));
    function sheet(p,q,v,t){
      const uv=([x,,z])=>[x/4,z/4];
      for(const [a,b,c] of [[p,q,v],[p,v,t]])
        builder.addTri('roofFlatWhite',a,b,c,uv(a),uv(b),uv(c),[0,1,0],undefined,true);
    }
    sheet(r,j,pos(seam),pos(a));
    sheet(pos(side),pos(d),pos(e),pos(g));
    wall(a,rear,0,low);wall(rear,left,low,s.rise);wall(left,c,s.rise,0);
    wall(side,right,0,s.rise);wall(right,g,s.rise,0);
  }else{
    // #4349 has a sharp longitudinal seam 7.7 m from the yard side.
    // #4391 has a broad curved profile and successive transverse ribs.
    const count=b.i===4349?2:12;
    let u=a,v=e,h=0;
    for(let i=1;i<=count;i++){
      const t=i===1&&count===2 ? .55 : i/count;
      const rise=s.rise*4*(i/count)*(1-i/count);
      const x=mix(a,c,t),z=mix(e,d,t);
      quad(pos(u,h),pos(x,rise),pos(z,rise),pos(v,h));
      wall(u,x,h,rise);wall(z,v,rise,h);
      u=x;v=z;h=rise;
    }
  }
  return true;
}
