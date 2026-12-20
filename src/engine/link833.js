// Družstevná 833/5 toward Rožňavská, edge 2485_0. Pass 46 resolves
// an enclosed glazed porch followed by a lower open canopy. The three
// roof cabinets also appear on all three GKÚ/NLC orthophoto cycles.
// The last ~1.4 m of the canopy are in the next wall's shadow. Its end
// and the grille, trim and door details are inferred.
const iron=[.10,.105,.12],silver=[.38,.407,.425],light=[.76,.78,.79];
const dark=[.049,.057,.063],concrete=[.27,.25,.24],membrane=[.30,.31,.32];

export function link833(f,grid,base){
  const {p,at,box}=f;
  const solid=(l,r,d,e)=>grid?.addOrientedBox?.(...at((l+r)/2,(d+e)/2),
    (r-l)/2,(e-d)/2,Math.atan2(-f.c,f.a));
  const pane=(u,d,e,y,t,sign)=>{
    f.builder.addQuad('shopGlass',p(u,y,d),p(u,y,e),p(u,t,e),p(u,t,d),
      [0,0],[1,0],[1,1],[0,1],[f.a*sign,0,f.c*sign]);
  };

  // Match the low sill, transoms and paired doors on both long sides.
  box(15.96,19.24,-1.2,.22,0,8.35,concrete);
  solid(15.96,19.24,0,8.35);
  for(const [u,sign] of [[16.01,-1],[19.19,1]]){
    const cuts=[0,1.56,2.96,3.54,4.41,5.28,6.18,7.44,8.26];
    for(let i=1;i<cuts.length;i++){
      const d=cuts[i-1],e=cuts[i],entry=i===4||i===5;
      const sill=entry?.22:.74;
      if(!entry)box(u-.045,u+.045,.22,sill,d,e,silver);
      pane(u,d,e,sill,2.94,sign);
      pane(u,d,e,2.94,3.72,sign);
      if(entry){
        const edge=i===4?e-.12:d+.12;
        box(u-.074,u+.074,1.33,1.79,edge-.022,edge+.022,silver);
      }
    }
    for(const d of cuts)box(u-.054,u+.054,.21,3.76,Math.max(0,d-.046),d+.046,iron);
    for(const h of [.26,2.94,3.71])box(u-.056,u+.056,h-.041,h+.041,0,8.30,iron);
  }
  f.face(16.03,19.17,.23,3.75,8.26,undefined,'shopGlass');
  for(const u of [16.03,17.04,18.16,19.17])box(u-.05,u+.05,.22,3.77,8.18,8.35,iron);
  box(15.98,19.22,2.88,2.97,8.19,8.34,iron);
  box(15.86,19.32,3.73,4.12,0,8.44,silver);
  box(15.76,19.42,4.12,4.26,0,8.46,light);

  // The units stand on two low rails, not on the host's solar deck.
  for(const u of [16.77,17.83])box(u-.071,u+.071,4.26,4.62,2.91,7.20,iron);
  for(const v of [3.53,5.08,6.63]){
    box(16.59,18.01,4.62,6.08,v-.52,v+.52,light);
    box(16.57,18.03,6.08,6.11,v-.54,v+.54,silver);
    box(16.73,17.87,6.11,6.13,v-.417,v+.417,dark);
    for(let k=0;k<8;k++){
      const x=16.78+.147*k;
      box(x,x+.025,6.13,6.151,v-.42,v+.42,iron);
    }
    for(const x of [16.57,18.03])box(x-.012,x+.012,4.78,5.91,v-.405,v+.405,iron);
  }

  // The covered part is not a second enclosed room. Keep the cross
  // route clear from 12.74 m up to the face of the other building.
  box(15.88,19.31,3.77,3.97,8.44,17.22,membrane);
  for(const u of [15.92,19.27])box(u-.064,u+.064,3.66,4.03,8.44,17.22,iron);
  grid?.addCeiling?.([at(15.85,8.44),at(19.34,8.44),at(19.34,17.22),at(15.85,17.22)],base+3.66);
  for(const [u,d] of [[16.16,11.58],[19.10,11.58]]){
    box(u-.088,u+.088,-1.2,3.77,d-.088,d+.088,iron);
    solid(u-.088,u+.088,d-.088,d+.088);
  }
  box(16.1,16.28,-1.2,.84,8.35,12.74,concrete);
  box(16.11,16.27,2.72,2.94,8.35,12.74,silver);
  solid(16.1,16.28,8.35,12.74);
  const rails=[8.35,9.43,10.51,11.58,12.67];
  for(const [k,d] of rails.entries()){
    if(k>0)pane(16.14,rails[k-1],d,.84,2.72,-1);
    if(k!==3)box(16.12,16.26,.84,2.72,d-.048,d+.048,iron);
  }
}
