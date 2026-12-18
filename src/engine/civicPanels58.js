// Železničná 686/23. GKÚ HRES, registered to the two deck outlines
// independently to allow for displacement of the higher roof in the image.
// U runs south along the building in the SRF1 frame used by reviewedRoofs.
// The dividers, gap and short last row are visible. Panel thickness, the
// nearly level mounting and vent cap heights are estimates, not survey data.
const glass=[.054,.083,.101],rim=[.73,.75,.73];
export function civicPanels58(box,deck,[l,r,n,f,top]){
  const u=(l+r)/2,v=(n+f)/2,w=r-l,d=f-n;
  // Retain the measured 15.45 m parapet. The white deck and two
  // rows on the upper wing sit below its edge.
  const upper=top-.12;
  box(u,v,upper-.01,upper,w,d,'roofFlatWhite');
  for(const s of [-1,1]){
    box(u,v+s*(d/2-.05),upper-.03,top,w+.1,.2,'trimWhite');
    box(u+s*(w/2-.05),v,upper-.03,top,.2,d-.3,'trimWhite');
  }
  const bank=(end,v,level,count)=>{
    const pitch=1.055,x=end-pitch*count/2;
    box(x,v,level-.012,level+.066,pitch*count,2.1,'plasterClean',rim);
    for(let i=0;i<count;i++){
      const centre=end-pitch*(i+.5);
      box(centre,v,level+.06,level+.09,pitch-.045,2.02,'plasterClean',glass);
    }
  };
  bank(u+3.1,v-1.42,upper,6);
  bank(u+3.1,v+1.88,upper,6);
  bank(17.68,4.93,deck,6);
  bank(17.68,7.31,deck,4);
  // Two independent groups of pale caps on the lower roof.
  for(const [x,centres] of [[22,[5.08,6.35,7.62,8.89]],[8.06,[6.35,7.62,8.89]]]){
    for(const z of centres){
      box(x,z,deck-.012,deck+.48,.35,.42,'anthraciteMetal');
      box(x,z,deck+.47,deck+.56,.49,.58,'trimWhite');
    }
  }
}
