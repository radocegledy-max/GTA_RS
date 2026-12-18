// ZBGIS BAE9DA6B-3A03-423E-B12D-8ED7856092F5, Tomášová C 833/141,
// corresponding to OSM 88543222. The site use comes from the local user.
// The opening extents below follow bands in the registered SRF1 colours.
// Frames, fittings and generic lettering are a reconstruction, not an
// observed brand or a claim that the survey captured today's interior.
export function prepareWestRestaurant(models) {
  const b=models.find(m=>m.i===5942);
  if (!b) return;
  b.c='commercial';
  b.use='commerceAndServices';
  b.restaurant=true;
  b.w='plasterClean';
  b.r='roofFlatWhite';
  b.x='#ddd8ce';
  b.l=1;
}

const up=[0,1,0], down=[0,-1,0];
const neg=v=>v.map(x=>-x);
const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const render=[.82,.78,.70], reveal=[.45,.42,.38], red=[.41,.039,.037];
const oak=[.44,.221,.095], brass=[.89,.63,.29], milk=[1,.94,.78];
const metal='anthraciteMetal', glass='shopGlass', stone='plinthArch';
// Strokes in a four-by-six grid. Each stroke is a physical strip of type.
// No canvas or external font dependency, so the sign also exports to Blender.
const letters={
  R:['0006','0636','3645','4544','4433','3303','2340'],
  E:['0006','0646','0333','0040'],
  Š:['4606','0603','0343','4340','4000','1827','2738'],
  T:['0646','2620'],
  A:['0004','0426','2644','4440','0242'],
  U:['0601','0110','1030','3041','4146'],
  I:['2620','1636','1030'],
  C:['4606','0600','0040']
};
letters.Á=[...letters.A,'2738'];

export function buildWestRestaurant(b,builder,dem) {
  const street=b.yg+.14;
  const scale=b.h/5.474;
  const level=y=>street+(y>0?y*scale:y);
  const parapet=5.474+.42/scale;
  const centre=b.p.reduce(([a,c],[x,z])=>[a+x/b.p.length,c+z/b.p.length],[0,0]);
  const paint=(material)=>Array.isArray(material)?['plasterClean',material]:[material,undefined];
  function face(material,a,b,c,d,normal) {
    const [key,rgb]=paint(material);
    const w=length(a,b)/2.8,h=length(d,a)/2.8;
    builder.addQuad(key,a,b,c,d,[0,0],[w,0],[w,h],[0,h],normal,rgb,true);
  }
  b.p.forEach(([x,z],edge)=>{
    const [xx,zz]=b.p[(edge+1)%b.p.length];
    const L=Math.hypot(xx-x,zz-z);
    const t=[(xx-x)/L,0,(zz-z)/L], n=[-t[2],0,t[0]];
    const pt=(u,y,d)=>[x+t[0]*u+n[0]*d,level(y),z+t[2]*u+n[2]*d];
    const ground=u=>{
      const [a,,c]=pt(u,0,.24);
      return ((dem?.surfaceAt?.(a,c)??street)-street+.03)/scale;
    };
    function panel(m,l,r,bottom,top,d=0) {
      if(r<=l || top<=bottom)return;
      face(m,pt(l,bottom,d),pt(r,bottom,d),pt(r,top,d),pt(l,top,d),n);
    }
    function box(m,l,r,bottom,top,back,front) {
      if(r<=l || top<=bottom)return;
      const a=pt(l,bottom,front), c=pt(r,bottom,front), d=pt(r,top,front), e=pt(l,top,front);
      const f=pt(l,bottom,back), g=pt(r,bottom,back), h=pt(r,top,back), i=pt(l,top,back);
      face(m,a,c,d,e,n);
      face(m,g,f,i,h,neg(n));
      face(m,f,a,e,i,neg(t));
      face(m,c,g,h,d,t);
      face(m,e,d,h,i,up);
      face(m,f,g,c,a,down);
    }

    // The parking side is mostly solid. The opposite long side has a
    // continuous dark band between metres 4 and 15 and red returns at 10–12.
    const bays=[
      [[7.8,14.4,3.8,5.08,5]],
      [],
      [],
      [[4,9.91,.54,4.36,4],[10.03,11.99,null,4.36,2],[12.11,15.2,.54,4.36,2]],
      [[.82,6.69,.55,3.74,4],[6.88,8.94,null,3.74,2]]
    ][edge];
    function pier(l,r) {
      panel(stone,l,r,b.y0-street-2,.35);
      panel(edge===2?[.75,.74,.72]:render,l,r,.35,parapet);
    }
    let prev=0;
    for(const [l,r,sill,head,count] of bays) {
      const door=sill===null;
      const low=door?Math.max(-.35,Math.min(.4,ground((l+r)/2))):sill;
      const transom=door?low+2.42:edge===0?head:2.85;
      pier(prev,l);
      panel(stone,l,r,b.y0-street-2,low);
      panel(render,l,r,head,parapet);
      for(const u of [l,r]) {
        const [a,c]=u===l?[0,-.22]:[-.22,0];
        face(reveal,pt(u,low,a),pt(u,low,c),pt(u,head,c),pt(u,head,a),u===l?t:neg(t));
      }
      face(reveal,pt(l,head,-.22),pt(r,head,-.22),pt(r,head,0),pt(l,head,0),down);
      box(door?stone:metal,l,r,low-.07,low+.02,-.23,door?.32:.08);
      panel(glass,l,r,low,head,-.21);
      const frame=door?red:metal;
      for(let j=0;j<=count;j++) {
        const u=l+j*(r-l)/count;
        box(frame,u-.038,u+.038,low+.02,head,-.205,-.08);
      }
      for(const y of new Set([low+.075,transom,head]))
        box(frame,l,r,y-.048,y+.008,-.199,-.07);
      if(door){
        const mid=(l+r)/2;
        box(red,l,r,low+.015,low+.26,-.17,-.055);
        for(const u of [mid-.135,mid+.135]){
          box(brass,u-.017,u+.017,low+.77,low+1.57,-.024,.018);
          for(const y of [.82,1.52])box(brass,u-.014,u+.014,low+y,low+y+.03,-.21,-.018);
        }
      } else {
        for(let j=0;j<count;j++){
          const a=l+j*(r-l)/count+.045, c=l+(j+1)*(r-l)/count-.045;
          panel([.10,.134,.15],a,c,head-.11,head-.05,-.206);
        }
      }
      prev=r;
    }
    pier(prev,L);

    // Flat roof, recessed deck, metal coping, and continuous shadow line.
    const deck=5.465, cap=parapet-.105;
    const a=pt(0,deck,0), c=pt(L,deck,0), d=[centre[0],level(deck),centre[1]];
    const uv=([x,,z])=>[x/5,z/5];
    builder.addTri('roofFlatWhite',a,c,d,uv(a),uv(c),uv(d),up);
    box(metal,-.045,L+.045,cap,parapet,-.21,.06);
    box(reveal,0,L,deck,cap,-.17,-.01);
    box(metal,0,L,cap-.12,cap-.085,-.006,.032);

    // Cantilevered canopies keep the narrow service road clear of posts.
    if(edge===3 || edge===4) {
      const main=edge===3;
      const l=main?3.5:.38,r=main?15.7:9.55;
      const y=main?4.47:3.88;
      box(metal,l,r,y,y+.96,-.01,.167);
      box(metal,l-.08,r+.08,y-.11,y+.02,-.015,main?.68:.88);
      box(oak,l,r,y-.135,y-.105,.04,main?.63:.83);
      box(brass,l,r,y+.04,y+.067,.164,.177);
      // A restrained slatted panel terminates each end of the glazing.
      for(const s of main?[2.48,15.74]:[9.55]) {
        box(metal,s,s+.93,.35,y+.95,-.01,.035);
        for(let i=0;i<8;i++){
          const u=s+.03+.112*i;
          box(i%3===0?[.34,.154,.064]:oak,u,u+.072,.38,y+.93,.03,.096);
        }
      }
      const text='REŠTAURÁCIA', step=main?.72:.617, unit=step/7.5;
      let start=(l+r-(text.length-1)*step)/2-2*unit;
      for(const char of text) {
        for(const path of letters[char]){
          const [i,j,k,h]=[...path].map(Number);
          const du=unit*(k-i),dv=unit*(h-j),s=.4*unit/Math.hypot(du,dv);
          const stroke=(u,v,o)=>pt(start+u*unit+dv*s*o,y+.49+(v-3.5)*unit-du*s*o,.18);
          face(milk,stroke(i,j,1),stroke(k,h,1),stroke(k,h,-1),stroke(i,j,-1),n);
        }
        start+=step;
      }
    }
    if(edge===0) {
      // No observed doorway in the parked-car returns. A small generic
      // cutlery plaque identifies the restaurant from this approach.
      box(metal,2.1,3.98,2.74,4.62,-.006,.082);
      box(brass,2.15,3.93,2.79,4.57,.081,.099);
      box(metal,2.19,3.89,2.83,4.53,.098,.117);
      for(const u of [2.78,3.31])box(milk,u-.05,u+.05,3,3.78,.116,.14);
      box(milk,2.59,2.97,3.67,3.82,.115,.145);
      for(const u of [2.63,2.78,2.93]) box(milk,u-.04,u+.04,3.81,4.33,.115,.141);
      box(milk,3.26,3.49,3.61,4.22,.115,.145);
      face(milk,pt(3.26,4.22,.145),pt(3.49,4.22,.145),pt(3.49,4.35,.145),pt(3.4,4.35,.145),n);
    }
    if(edge===0 || edge===2) {
      const u=edge===0?1.13:L-1.11;
      box(metal,u,u+.103,.25,cap,-.02,.105);
      for(const y of [.51,2.4,4.65])box(reveal,u-.014,u+.117,y,y+.045,.003,.121);
    }
  });
}
