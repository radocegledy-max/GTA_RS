import {landmarkEnvelope} from './landmarkRoofs50.js';

// Čierny orol. Slopes fitted to the 2024 centre flight in the same local
// frame and vertical datum as the three registered SRF1 street fronts.
// The south roof rises from the courtyard to the shared wall. The other
// three wings are pitched on both sides. The west ridge is the highest.
const outside=[[.671,.0022,41.1395],[-.003,.674,27.99],[-.6229,.0163,24.451]];
const inside=[[-.7131,.0051,-3.0228],[.005,-.717,6.37],[.6843,-.0118,10.2614],[-.0282,.6351,8.9227]];
const wings=inside.map(slope=>[...outside,slope]);
// Projected rooflets behind the triangular pediments. Their creases
// continue just behind the plaster face and meet the main pitches.
wings.push([[.269,0,18.75],[-.269,0,10.83],[0,-1.5,-13.6]],
  [[0,.327,17.33],[0,-.327,13.03],[1.35,0,-6.84]]);

// Supported clusters of returns above the slopes. The outlines and the
// longer rows of flues also appear in GKÚ/NLC 2024. [X,Z,W,D,top,flues].
// Tops are observed. Cap mouldings and flue widths are approximations.
const stacks=[
  [-28.19,7.47,1.31,1.99,20.08,1],[-29,1.41,.84,.93,19.81,1],
  [-29.13,-4.99,.61,.64,19.39,1],[-26.34,5.09,.61,.62,17.56,1],
  [-34.56,-16.07,.83,.85,18.94,1],[-23.04,-15.74,.81,.82,18.82,1],
  [-22.62,-12.6,.85,.88,17.18,1],[-19.83,-15.35,.83,.82,18.73,1],
  [-11.76,-15.28,.68,.73,18.74,1],[-9.34,-15.38,1.38,.8,18.76,2],
  [.51,-15.21,2.44,.86,18.79,4],[9.66,-15.53,1.4,.74,18.89,2],
  [11.16,-9.46,.75,.91,19.01,1],[11.5,-3.89,.76,.76,19.03,1],
  [9.32,1.06,.78,.8,19.04,1],[9.45,3.73,.79,1.94,19.06,3],
  [11.81,4.24,.91,1.39,19.18,2],[-4.22,5.16,.85,.85,13.97,1],
  [1.95,5.6,.77,.78,14.22,1]
];
const up=[0,1,0];
export function orolRoof50(poly,box,rim,eave){
  const court=[[.96,1.94],[.96,-6.02],[-19.44,-6.02],[-19.44,1.94]];
  const roof=(points,uv)=>poly('roof',0xffffff,points,up,uv);
  const canopy=(x,z)=>10.56-.036*z;
  const skirt=(a,b,y,normal,tint)=>{
    const A=[a[0],y(a[0],a[2]),a[2]],B=[b[0],y(b[0],b[2]),b[2]];
    if(Math.max(Math.abs(a[1]-A[1]),Math.abs(b[1]-B[1]))>.0001)
      poly('plaster',tint,[A,B,b,a],normal);
  };
  // Split around the opening rather than bridging it with roof tiles.
  for(const [i,a] of rim.entries()){
    const j=(i+1)%4,N=[[1,0,0],[0,0,-1],[-1,0,0],[0,0,1]][i];
    landmarkEnvelope([a,rim[j],court[j],court[i]],10.63,wings,roof,(k,p,q)=>{
      if(k===0)skirt(p,q,()=>eave-.07,N,0xdacdb9);
      if(k===2)skirt(p,q,canopy,N.map(n=>-n),0xe8c98e);
    });
  }
  // Returns on the translucent inner canopy are sparse. Its material
  // and panel divisions follow the light strip in the aerial photograph.
  poly('glass',0x768592,court.map(([x,z])=>[x,canopy(x,z),z]),up);
  for(const x of [-19.44,-15.36,-11.28,-7.2,-3.12,.96]){
    const a=canopy(x,-6.02),b=canopy(x,1.94);
    poly('metal',0x8e999b,[[x-.05,a+.02,-6.02],[x+.05,a+.02,-6.02],
      [x+.05,b+.02,1.94],[x-.05,b+.02,1.94]],up);
  }
  for(const [x,z,w,d,h,n] of stacks){
    const y=Math.min(...outside.map(([a,b,c])=>a*x+b*z+c),
      Math.max(...inside.map(([a,b,c])=>a*x+b*z+c)));
    box(x,y-Math.max(w,d)*.55,h-.13,w,z-d/2,z+d/2,0xd2c3ad,'plaster',true);
    box(x,h-.16,h,w+.15,z-d/2-.075,z+d/2+.075,0xe0d5c3,'plaster',true);
    for(let i=0;i<n;i++){
      const k=(i+.5)/n-.5;
      const X=x+(w>d?w*k:0),Z=z+(w>d?0:d*k);
      const a=(w>d?w/n:w)*.32,b=(w>d?d:d/n)*.32;
      poly('metal',0x343032,[[X-a,h+.003,Z-b],[X+a,h+.003,Z-b],[X+a,h+.003,Z+b],[X-a,h+.003,Z+b]],up);
    }
  }
}
