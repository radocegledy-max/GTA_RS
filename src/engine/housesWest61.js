import earcut from 'earcut';

// Orthophoto GKÚ/NLC, Sobôtka. Locate the fittings *relative* to each
// roof edge to compensate for the relief displacement in the aerial view.
// Each chimney starts inside its slope, so the collar cannot float when
// the eave moves. Width, finish and cap thickness are interpolated.
function chimney({box},u,v,base,top,w=.42){
  box(u,v,w,w,base,top-.095,'plasterClean',[.66,.61,.53]);
  box(u,v,w+.11,w+.11,top-.095,top-.045,'anthraciteMetal');
  box(u,v,w+.08,w+.08,top-.045,top,'plasterClean',[.59,.58,.54]);
  box(u,v,w*.52,w*.52,top,top+.005,'anthraciteMetal');
}

// House no. 4, side towards the white roof. Two separate dormers 5.16 m
// apart. The triangular shadows place the valleys at the ridge side, not
// on a flat sheet. Set each valley exactly on the .73 main pitch. The
// window division is inherited from the earlier estimate.
export function dormers61(b,builder,top,local){
  const f=local(b,builder,top,.12176,-.99256),{wall,face,box,walls}=f;
  const span=walls[1][1],rise=b.rise??b.westRise??Math.min(3.2,Math.max(1.45,span*.24));
  const front=span-.69,half=.97,edge=rise*.57,tip=rise*.95;
  const join=h=>span*(1-h/(rise*2)), sill=(span-front)*2*rise/span;
  const trim=[.79,.75,.66];
  for(const u of [5.86,11.02]){
    const x=u-half,r=u+half;
    const A=[x,front,edge],B=[r,front,edge],C=[u,front,tip],D=[u,join(tip),tip];
    const E=[x,join(edge),edge],F=[r,join(edge),edge];
    const a=tip-edge,w=Math.hypot(a,half);
    const normal=s=>[s*.12176*a/w,half/w,-s*.99256*a/w];
    face('roofTerra',[A,E,D,C],normal(-1));
    face('roofTerra',[C,D,F,B],normal(1));
    wall([[r,front,sill],[x,front,sill],A,B],trim);
    wall([B,A,C],trim);
    wall([[x,front,sill],E,A],trim);
    wall([F,[r,front,sill],B],trim);
    box(u,front+.04,1.15,.095,sill+.062,edge-.025,'plasterClean',[.91,.90,.86]);
    box(u,front+.09,1,.04,sill+.138,edge-.103,'glassCurtain');
    box(u,front+.115,.06,.05,sill+.127,edge-.096,'plasterClean',trim);
    box(u,front+.10,1.25,.25,sill+.025,sill+.075,'anthraciteMetal');
  }
  // Two upper SRF1 clusters at 10.10 m relative to the 9.66 m ridge in
  // that same pass. Discard its absolute offset, preserve the BU peak.
  chimney(f,.66,span/2,rise-.33,rise+.435);
  chimney(f,12.41,span/2+.63,rise-.84,rise+.435);
}

// East roof of the long T-house. The upper ends of the red cover show
// two light fittings on the crest, and a third on the opposite pitch of
// the south roof. Heights are offsets from the local roof, not the
// unregistered difference between the two separate street passes.
export function chimneys61(b,builder,top,local){
  const [[x,z],[a,c]]=b.p.slice(2,4);
  const f=local(b,builder,top,a-x,c-z);
  const [u,v]=f.walls[2],rise=b.westRise??b.rise;
  if(!Number.isFinite(rise))return;
  const L=Math.hypot(a-x,c-z);
  chimney(f,u+6.48,v-6.49,rise-1.42,rise+.235,.47);
  chimney(f,u+31.25,v-4.83,rise-.40,rise+.445,.50);
  chimney(f,u+L-.76,v-4.83,rise-.40,rise+.445,.47);
}

// The dark last two terraces differ from each other as well as from
// the four northern units. Re-triangulate the six measured steps instead
// of projecting one rectangular skin beyond the registered wall corners.
export function terraceDeck61(b,builder,top){
  if(b.p.length!==24||b.rf?.m!=='flat')return false;
  const tones=['444c5f','727679','c3cdd1','bfc3bc','999492','bfc5c3'];
  const deck=y=>[y[0],top+.08,y[1]],uv=([x,z])=>[x/5,z/5];
  for(let i=0;i<6;i++){
    const indices=i===0?[0,1,2,22,23]:i===5?[14,10,11,12,13]:
      [24-2*i,2*i,2*i+1,2*i+2,22-2*i,23-2*i];
    const p=indices.map(k=>b.p[k]),tri=earcut(p.flat());
    const rgb=tones[i].match(/../g).map(h=>(parseInt(h,16)/255)**2.2);
    for(let n=0;n<tri.length;n+=3){
      const pts=tri.slice(n,n+3).map(k=>p[k]);
      builder.addTri('roofFlatWhite',...pts.map(deck),...pts.map(uv),[0,1,0],rgb,true);
    }
  }
  for(const [i,[x,z]] of b.p.entries()){
    const [u,v]=b.p[(i+1)%b.p.length],d=Math.hypot(u-x,v-z);
    builder.addQuad('trimWhite',[x,top,z],[u,top,v],[u,top+.42,v],[x,top+.42,z],
      [0,0],[d/4,0],[d/4,.2],[0,.2],[(z-v)/d,0,(u-x)/d]);
  }
  return true;
}
