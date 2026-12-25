import {drawSection} from './industrialRoofs.js';
import {roofBox} from './rimava.js';

// Registered SRF1 profiles. U along the long edge and V perpendicular,
// both measured from the minimum projected coordinate. Y above yg+.14.
// Where a higher feature covers only part of the roof the existing main
// section is preserved. Isolated returns from aerials are excluded.
const profiles={
  908:{angle:27.282,category:'commercial',edges:24},
  1123:{angle:-137.262,category:'industrial',edges:11,h:4.08,peak:9.83},
  2803:{angle:29.481,category:'industrial',edges:16,h:3.72,peak:6.48},
  3220:{angle:45.606,category:'commercial',edges:6},
  4501:{angle:50.13,category:'commercial',edges:43,h:4.29,peak:7.77},
  4801:{angle:-52.074,category:'historic',edges:100},
  5778:{angle:-142.651,category:'hall',edges:6},
};

// Both levels are modelled by schoolFronts, including measured openings.
// Do not fill the upper openings with the default vertical roof skirt.
export const courtyard4501=new Set([3,4,5,6,7,8,9,13,14,15,16,21,26,38,42]);

// I. Hatvaniho 13, run 36. Both floors of the garden wings lie on
// continuous lines (V=35.8 and 35.6), including behind the former
// cadastral projections. Position the intermediate vertices on solid
// piers so the two rows of glazing can cross the old corners. The
// parcel, editor and survey IDs retain their original unmodified ring.
export const gardenAxes45={5:0,6:5.45,7:11.46,8:30.02,9:42.05,10:47.30,
  13:60.51,14:66.95,15:79.04,16:84.39};

export function hatvanihoShell45(b){
  if(b.i!==4501||!b.publicRoof45||b.garden45)return b;
  const {x,z,dx,dz}=frame(b,profiles[4501].angle);
  const p=b.p.map((pt,i)=>{
    const u=gardenAxes45[i];
    if(u==null)return pt;
    const v=i<11?35.85-.0014*u:35.61-.004*(u-60.51);
    return [x+dx*u-dz*v,z+dz*u+dx*v];
  });
  return {...b,p,garden45:true};
}

export function preparePublicRoofs45(models) {
  for(const b of models) {
    const plan=profiles[b.i];
    if(!plan||b.c!==plan.category||b.p.length!==plan.edges||b.ho?.length||!b.rf||b.airborneRoof)continue;
    b.publicRoof45=true;
    if(plan.h===undefined)continue;
    b.h=plan.h;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    b.surveyRidge=plan.peak;
    b.rise=Math.round((plan.peak-b.h)*100)/100;
  }
}

function frame(b,angle){
  const dx=Math.cos(angle*Math.PI/180),dz=Math.sin(angle*Math.PI/180);
  const a=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const c=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  return {x:a*dx-c*dz,z:a*dz+c*dx,dx,dz};
}

export function renderPublicRoof45(b,builder,yTop,key,rgb){
  if(!b.publicRoof45)return false;
  const {angle}=profiles[b.i];
  const F=frame(b,angle),{x,z,dx,dz}=F;
  const base=yTop-b.h;
  const point=([u,v,h])=>[x+dx*u-dz*v,base+h,z+dz*u+dx*v];
  const section=(points,a=angle+90,p=b.p)=>drawSection({...b,p},builder,yTop,key,rgb,{angle:a,points});
  if(b.i===2803){
    // Offset parallel red-tile ridges above the yellow workshops.
    // 2803_12 is on the taller one. Only the narrow link spans V=14–18.
    return section([[0,3.72],[7.54,5.63],[13.46,4.07],[15.1,4.07],
      [15.1,4.95],[18.19,4.95],[23.43,6.48],[28.91,4.92]]);
  }
  if(b.i===1123){
    // The high end span ends at the notch 17.4 m from the end wall.
    // Cut on the line of the notch so the 9.83 m ridge stops there.
    const tip=b.p[7],a=b.p[10],c=b.p[0];
    const f=((tip[0]-a[0])*dx+(tip[1]-a[1])*dz)/((c[0]-a[0])*dx+(c[1]-a[1])*dz);
    if(!(f>0&&f<1))return false;
    const joint=[a[0]+(c[0]-a[0])*f,a[1]+(c[1]-a[1])*f];
    section([[0,4.08],[1.24,4.08],[4.93,6.9],[8.93,4.08]],angle+90,[...b.p.slice(0,8),joint]);
    section([[-1,4.08],[0,5.46],[4.55,9.83],[8.53,5.52]],angle+90,[...b.p.slice(7),joint]);
    return true;
  }
  if(b.i===4501){
    // Five slender uprights above the two parapets. Run 36 resolves
    // heights but not the diameters. Exclude isolated foliage returns.
    for(const [u,v,h] of [[.13,22.54,8.76],[.09,35.69,8.88],[11.32,35.56,8.65],
      [23.82,35.54,8.54],[84.28,22.43,8.76]]){
      const y=base+7.77;
      roofBox(builder,F,u,v,y-.01,y+.09,.15,.15,'anthraciteMetal');
      roofBox(builder,F,u,v,y+.09,base+h,.047,.047,'anthraciteMetal');
    }
    // The low single-storey link lies between the two painted wings.
    // Ground bias +0.3 to +0.4 m, roof traces at 4.65 and 8.09 m.
    return drawSection(b,builder,yTop,key,rgb,{angle,fullHeightFaces:courtyard4501,
      points:[[0,7.77],[47.28,7.77],[47.28,4.29],[60.40,4.29],
        [60.40,7.77],[84.42,7.77]]});
  }

  const box=(k,l,r,v,w,s,t,col)=>roofBox(builder,F,(l+r)/2,(v+w)/2,base+s,base+t,r-l,w-v,k,col);
  const quad=(k,pts,normal,u,v,color)=>builder.addQuad(k,...pts.map(point),
    [0,0],[u,0],[u,v],[0,v],normal,color);
  // A local volume above the existing deck, optionally with battered sides.
  const cap=(l,r,s,t,lo,L,R,S,T,h0,h1,material,color)=>{
    const lower=[[l,s,lo],[r,s,lo],[r,t,lo],[l,t,lo]];
    const upper=[[L,S,h0],[R,S,h1],[R,T,h1],[L,T,h0]];
    const normals=[[dz,0,-dx],[dx,0,dz],[-dz,0,dx],[-dx,0,-dz]];
    const offsets=[S-s,r-R,t-T,L-l];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const height=upper[i][2]-lo;
      const len=Math.hypot(height,offsets[i]);
      const normal=normals[i].map((c,k)=>(k===1?offsets[i]:height*c)/len);
      quad(material,[lower[i],lower[j],upper[j],upper[i]],normal,
        (i%2?t-s:r-l)/3,len/3,color);
    }
    const slope=(h0-h1)/(R-L);
    const normal=[slope*dx,1,slope*dz].map(v=>v/Math.hypot(1,slope));
    quad(key,upper,normal,(R-L)/4,(T-S)/4,rgb);
  };
  if(b.i===908){
    // Pool: the sloped fascia runs along the entire 42 m strip of glazing
    // (908_15). Both side returns stop at V=21, before the service wing.
    cap(7.86,50.22,20.95,45.68,b.h,7.86,50.22,20.95,45.68,
      10.64,12.32,'plasterClean',[.82,.83,.83]);
  }
  if(b.i===4801){
    // Daxnerova. The red central pavilion rises out of the main mansard.
    // The metal ridge is at 27.1 m. The 30 m returns are thin finials.
    cap(.38,13.7,23.28,37.83,b.h+.03,4.49,10.05,27.75,33.48,27.1,27.1,key,rgb);
    box('anthraciteMetal',4.38,10.16,27.65,33.58,27.08,27.33);
  }
  if(b.i===5778){
    // Three separate lines of raised roof lights, gaps at 25–30 and 55–60.
    for(const [l,r] of [[12.2,24.87],[30.21,54.97],[60.21,72.05]]){
      const h=b.h+.04;
      for(const sign of [-1,1]){
        const v=9.36+1.79*sign;
        quad('winGlassModern',[[l,v,h],[r,v,h],[r,9.36,13.51],[l,9.36,13.51]],
          [-dz*sign,.68,dx*sign],(r-l)/2.1,1);
        for(const [u,dir] of [[l,-1],[r,1]])
          builder.addTri('anthraciteMetal',point([u,v,h]),point([u,9.36,h]),point([u,9.36,13.51]),
            [0,0],[1,0],[1,1],[dir*dx,0,dir*dz]);
      }
      box('anthraciteMetal',l,r,9.29,9.43,13.47,13.58);
    }
  }
  if(b.i===3220){
    // Potravinárska: separate tower above the low shop. The four axes
    // facing U+ are visible in three tiers under a continuous light band.
    const stone=[.77,.76,.71];
    box('plasterClean',16.43,30.77,3.1,15.87,b.h+.04,20.03,stone);
    box('anthraciteMetal',16.35,30.85,3.03,15.94,20.01,20.21);
    box('plasterClean',18.62,28.61,4.09,6.21,20.2,22.29,stone);
    const pane=(u,v,w,h,y,side)=>{
      const end=side?[u,v+w]:[u+w,v];
      const normal=side?[dx,0,dz]:[dz,0,-dx];
      quad('winGlassModern',[[u,v,y],[...end,y],[...end,y+h],[u,v,y+h]],normal,1,1);
    };
    for(const s of [8.44,11.87,15.31]){
      for(const v of [4.96,8.05,11.06,14.18]){
        pane(30.8,v-1.08,2.16,1.46,s,true);
        box('trimWhite',30.79,30.84,v-.04,v+.04,s,s+1.46);
      }
      for(const u of [17.71,19,20.27,21.74,23.26,24.91,26.64,28.38])
        if(s>9||u>21)pane(u-.45,3.055,.9,1.72,s,false);
    }
    for(const v of [3.27,6.43,9.45,12.5,15.72])box('plasterClean',30.75,30.9,v-.134,v+.134,7.74,19.5,stone);
    pane(30.82,3.7,11.88,.62,18.42,true);
  }
  // Existing roofs still close the entire building below local extensions.
  return false;
}
