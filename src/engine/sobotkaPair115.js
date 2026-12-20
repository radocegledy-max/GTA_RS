// The south array of #6465 continues onto #6467. Their BU identities
// and footprints are separate. A common model datum is needed to join
// the roof strips. This does not constitute a survey of eave elevation.
export function preparePair115(models){
  const west=models.find(q=>q.i===6465),east=models.find(q=>q.i===6467);
  if(west?.west!=='bu/F858C04B-0774-4A92-AE3B-79C82197D321'||
    east?.west!=='bu/F9DDDB21-3BAF-4DC7-8A0A-6B0E2CEB83A1')return;
  if([west,east].some(b=>b.c!=='house'||b.rf?.m!=='hip'||b.calibrated||b.estimate))return;
  if(west.p.length!==14||east.p.length!==6||west.p[0][0]!==-2428.18||east.p[0][1]!==-489.74)return;
  for(let j=1;j<=4;j++){
    if(west.p[j].some((v,k)=>v!==east.p[6-j][k]))return;
  }
  const top=west.yg+west.h;
  if(!Number.isFinite(top+east.yg)||Math.abs(top-east.yg-east.h)>.5)return;
  east.h=top-east.yg;
  east.rise=2.24;
  for(const b of [west,east]){
    b.orthoRoofRgb=[580,786,856];
    b.sobotkaPair115=true;
  }
}

export function pairedRoof115(b,builder,v,faces,top,key,rgb,slope){
  const west=b.i===6465;
  const [a,c,d]=west?[12,11,10]:[0,1,2];
  const [x,,z]=v[a],dx=14.16,dz=2.44;
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const local=(u,t,y)=>[x+(u*tx-t*tz)/12,y,z+(u*tz+t*tx)/12];
  const depth=([s,,t])=>12*((t-z)*tx-(s-x)*tz);
  const along=([s,,t])=>12*((s-x)*tx+(t-z)*tz);
  const bottom=depth([-2428.18,top,-492.18]);
  const grade=2.95/(bottom+92);
  const roof=(s,t,h=0)=>local(s,t,top+(bottom-t)*grade+h);

  // The right hip of the large triangle crosses the common wall.
  // Compute one seam point in the same frame for each independent mesh.
  const A=roof(-36,-92),B=roof(10,-34),C=roof(55,-34);
  const line=p=>depth(p)+92-(along(p)+36)*58/46;
  const k=line(v[a])/(line(v[a])-line(v[c]));
  const shared=v[a].map((s,j)=>s+k*(v[c][j]-s));
  shared[1]=top+(bottom-depth(shared))*grade;
  v[a][1]=top+bottom*grade;
  v[c][1]=v[d][1]=top+2.24;

  // At the join, the BU wall is about 6 cm behind the straight line
  // between the two outer corners. Fill the narrow gap under the eave.
  const centre=[x,top,z];
  builder.addTri('anthraciteMetal',west?v[13]:centre,west?centre:v[5],v[a],
    [0,0],[1,0],[west?1:0,.01],[-tz,0,tx],[.8,.8,.8],true);

  const planes=west?[
    [...faces[0],A],...faces.slice(1,11),
    [11,shared,A,23,25,17],[12,13,A,shared],[13,0,A]
  ]:[
    [0,shared,B,C,5],[shared,1,8,B],[1,2,7,8],[2,3,6,7],
    [3,4,6],[4,5,C,8,7,6],[C,B,8]
  ];
  for(const face of planes)slope(builder,key,face.map(t=>typeof t==='number'?v[t]:t),rgb);

  // GKÚ/NLC image has a divider near u=149 exactly on the projected
  // shared wall. Split the rows there, with an independent border on
  // each side. Counting from the apex: 2, 3, 3, 6, 6, 13, 13.
  const normal=[-tz*grade*12,1,tx*grade*12].map(q=>q/Math.hypot(1,grade*12));
  function row(start,depth,pitch,height,n){
    for(let i=0;i<n;i++){
      for(const [g,h,col] of [[.095,.035,[.66,.76,.82]],[1.24,.058,[.030,.064,.111]]]){
        const s=start+i*pitch+g,r=start+(i+1)*pitch-g;
        const t=depth+g,d=depth+height-g;
        builder.addQuad('plasterClean',roof(s,t,h),roof(r,t,h),roof(r,d,h),roof(s,d,h),
          [0,0],[.15,0],[.15,.18],[0,.18],normal,col,true);
      }
    }
  }
  if(west){
    row(-46.6,-71.7,8.35,9.45,2);
    row(-54.1,-62.25,10.95,9.45,3);
    row(-54.1,-52.8,10.95,9.45,3);
    row(-75.38,-43.35,10.85,9.45,6);
    row(-75.38,-33.9,10.85,9.45,6);
  }
  for(const t of [-24.45,-14.5])row(west?-87.6:.08,t,10.95,9.95,west?8:5);
}
