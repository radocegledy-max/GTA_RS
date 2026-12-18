// Župný dom, square-facing central bays. Atlas photos 2408_5, _7, _9,
// _11, _15 and _18. Edge 13 is measured independently in SRF1 run 30.
// Align this whole elevation to the main door threshold, preserving the
// measured string courses across the sloping game terrain. Run 30 shows
// pavement at -.71 m and the top cornice at 15.01 m on the door axis.
// The game has .97 m and 16.78 m respectively. Do not mix the +2 m
// vertically displaced observations of run 47 into these dimensions.
const shift=1.68;
const axes={5:2.47,7:2.55,9:1.75,11:2.56,13:1.68,15:2.26,18:2.05};
export function countyGatePlan82(plan,i){
  const x=axes[i];
  if(x==null)return plan;
  const tower=i===7||i===15,outer=i===5||i===18,gate=i===11;
  const row=(b,t,w,type='window',recess=.30,divisions=2)=>({
    bottom:b+shift,top:t+shift,openings:w?[{x,w,type,recess,divisions}]:[]
  });
  const floors=[
    gate?row(-.71,3.24,2.61,'portal',.52):row(1.37,3.41,tower?.89:1.07,tower?'arch':'window'),
    outer?row(5.55,7.92,1.66,'window',.39,3):row(5.06,8.57,tower?0:2.5,'window',.47,3),
    outer?row(9.84,10.98,1.02,'arch'):row(9.48,11.56,tower?0:2.48,'arch',.42)
  ];
  return {...plan,floors,balcony:null,pilasters:false,woodenPortal:gate,countyGate82:true};
}

const stone=[.77,.613,.409],pale=[.915,.809,.621],shadow=[.375,.234,.135];
const recess=[.453,.315,.21],wood=[.145,.044,.035];
const ivory='plasterClean';
export function drawCountyGate82({i,L,at,band,n,builder,ground,scale}){
  const x=axes[i],tower=i===7||i===15,outer=i===5||i===18;
  // Sill, hood and baluster profiles interpolate the visible silhouette.
  // Distances are local to the plaster, heights are in pass 30 coordinates.
  const p=(u,y,v)=>at(x+u,y+shift,v);
  const tangent=[n[2],0,-n[0]];
  const q=(col,a,b,c,d,normal=n)=>builder.addQuad(ivory,a,b,c,d,
    [0,0],[1,0],[1,1],[0,1],normal,col);
  const rect=(l,r,b,t,d,col)=>band(x+l,x+r,b+shift,t+shift,d,col);
  function block(l,r,b,t,d,col=pale,back=.002){
    const a=p(l,b,d),e=p(r,b,d),f=p(r,t,d),g=p(l,t,d);
    const A=p(l,b,back),E=p(r,b,back),F=p(r,t,back),G=p(l,t,back);
    q(col,a,e,f,g);q(col,g,f,F,G,[0,1,0]);q(shadow,A,E,e,a,[0,-1,0]);
    q(col,e,E,F,f,tangent);q(col,A,a,g,G,tangent.map(a=>-a));
    if(back>.02)q(stone,E,A,G,F,n.map(a=>-a));
  }
  function disk(s,y,w,h,d,col){
    const point=j=>p(s+w*Math.cos(j*Math.PI/8),y+h*Math.sin(j*Math.PI/8),d);
    for(let j=0;j<16;j++)builder.addTri(ivory,p(s,y,d),point(j),point(j+1),
      [.5,.5],[1,0],[1,1],n,col);
  }
  block(-x,L-x,4.43,4.54,.18,stone);
  block(-x,L-x,4.58,4.73,.26);
  block(-x,L-x,12.85,13.01,.185);
  if(tower){
    // Wide pilasters and a suspended stone ornament in the blind central
    // recess. There is only one window on this face, below the cornice.
    for(const dir of [-1,1]){
      const u=dir*1.35;
      block(u-.355,u+.355,5.31,12.15,.22);
      block(u-.46,u+.46,4.74,5.56,.31,stone);
      block(u-.45,u+.45,5.56,5.76,.325);
      block(u-.45,u+.45,11.87,12.45,.31,stone);
      block(u-.49,u+.49,12.42,12.56,.36);
      disk(u,12.16,.22,.21,.33,pale);
    }
    rect(-.89,.89,5.41,11.84,.104,stone);
    block(-.12,.12,6.32,8.83,.166,shadow);
    for(let j=0;j<11;j++)block(-.105,.105,6.39+j*.21,6.45+j*.21,.19,stone);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      disk(.43*Math.cos(a),9.07+.42*Math.sin(a),.28,.25,.23,recess);
      disk(.43*Math.cos(a),9.07+.42*Math.sin(a),.21,.18,.256,stone);
    }
    disk(0,9.07,.39,.39,.277,pale);
    disk(0,9.07,.27,.25,.294,shadow);
    for(const u of [-.16,0,.16])rect(u-.022,u+.022,8.89,9.24,.311,stone);
    return;
  }
  const sill=outer?5.55:5.06,head=outer?7.92:8.57;
  const width=outer?.83:1.25;
  // Dark red fenestration under the transom, visible on both wings.
  rect(-width,width,head-.266*(head-sill)-.087,head-.266*(head-sill)+.087,outer?-.286:-.366,wood);
  for(const s of [-1,1]){
    const u=s*(width+.17);
    block(u-.084,u+.084,sill-.04,head+.21,.174);
    block(u-.14,u+.14,head-.06,head+.22,.217,stone);
  }
  const z=head+.255;
  // Broken curvilinear pediment. The raised centre covers only the bottom
  // of the arched fanlight. Retain the glazed lunette behind the moulding.
  block(-width-.35,width+.35,z-.112,z+.02,.21,stone);
  const profile=[[0,1.69],[.22,1.65],[.42,1.51],[.54,1.33],[.64,1.02],
    [.76,.77],[.94,.63],[1.21,.62],[1.36,.71]];
  for(const s of [-1,1]){
    const v=(j,dy,d)=>p(s*profile[j][0]*(outer?.87:1),z+profile[j][1]+dy,d);
    for(let j=0;j<profile.length-1;j++){
      const a=s<0?j+1:j,b=s<0?j:j+1;
      q(stone,v(a,-profile[a][1],.205),v(b,-profile[b][1],.205),v(b,0,.205),v(a,0,.205));
      q(pale,v(a,-.117,.244),v(b,-.117,.244),v(b,.018,.244),v(a,.018,.244));
      q(stone,v(a,.018,.244),v(b,.018,.244),v(b,.018,-.015),v(a,.018,-.015),[0,1,0]);
    }
  }
  disk(0,z+.91,.395,.427,.261,shadow);
  disk(0,z+.91,.312,.345,.283,pale);
  if(outer){
    // Dark cellar opening below the single ground-floor window.
    const bottom=Math.max(-.49,ground(x)/scale-shift+.025);
    if(bottom<.3)rect(-.46,.46,bottom,.43,.075,wood);
    block(-1.06,1.06,5.36,5.51,.241);
    return;
  }
  const main=i===11,r=main?1.54:1.299;
  const depth=u=>main?1.04-.42*(u/r)**2:.142;
  // In the central bay the balcony bows out. The two flanking stone
  // rails sit flush with the shallow reveals. Leave air between spindles.
  const rail=(b,t,overhang,back)=>{
    for(let j=0;j<12;j++){
      const l=-r+2*r*j/12,h=l+2*r/12;
      const section=(u,y,rear)=>p(u,y,rear?(back??depth(u)-.174):depth(u)+overhang);
      const a=section(l,b),c=section(h,b),d=section(h,t),e=section(l,t);
      const A=section(l,b,true),C=section(h,b,true),D=section(h,t,true),E=section(l,t,true);
      q(pale,a,c,d,e);q(stone,C,A,E,D,n.map(a=>-a));
      q(shadow,A,C,c,a,[0,-1,0]);q(pale,e,d,D,E,[0,1,0]);
      if(!j)q(stone,A,a,e,E,tangent.map(a=>-a));
      if(j===11)q(stone,c,C,D,d,tangent);
    }
  };
  rail(4.76,4.965,.057,-.02);rail(5.44,5.583,.043);
  for(const u of [-r+.078,r-.078])block(u-.078,u+.078,4.955,5.45,depth(u),stone);
  const count=main?10:8;
  for(let j=0;j<count;j++){
    const u=(2*(j+.5)/count-1)*(r-.164);
    for(const [b,t,w] of [[4.965,5.04,.082],[5.04,5.139,.066],[5.139,5.33,.038],[5.33,5.44,.075]])
      block(u-w,u+w,b,t,depth(u)-.02,pale,depth(u)-.135);
  }
}
