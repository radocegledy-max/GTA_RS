// Tompova 657/8. SRF1 window bands in wall coordinates. The two street
// fronts have no entrance. The garden entrance is an approximation.
export function tompovaElevation(edge) {
  const opening=(x,w)=>({x,w,type:'window'});
  const street=edge===10 ? [opening(2.48,1.22),opening(7.37,1.60)] :
    edge===11 ? [opening(2.62,1.49)] : [];
  const door={x:1.55,w:1.07,type:'door',t:2.55};
  const garden=edge===7;
  const windows=garden ? [opening(4.14,1.34)] : street;
  return {eave:8.18,color:'#f2cfb4',trim:'#893f46',style:'house',
    corners:[4,7,9,10,11].includes(edge),
    floors:[
      {bottom:2.21,top:4.04,openings:garden ? [door,...windows] : windows},
      {bottom:5.74,top:7.42,openings:windows}
    ]};
}

// Both measured ridges are above the same cornice. The L-shaped roof
// spans the recesses of the walls rather than copying every step above.
export function tompovaRoof(b,builder,pitch) {
  const [x,z]=b.p[10],[x1,z1]=b.p[11],len=Math.hypot(x1-x,z1-z);
  const tx=(x1-x)/len,tz=(z1-z)/len,base=b.yg+.14+b.h;
  const pos=([u,v,y=0])=>[x+tx*u+tz*v,base+y,z+tz*u-tx*v];
  const h=b.rise ?? 3.10;
  const A=[-.98,-.38],B=[10.75,-.38],C=[10.75,7.63],D=[7.64,7.63],
    E=[7.64,11.13],F=[-.98,11.13];
  const P=[3.03,3.63,h],Q=[6.74,3.63,h],R=[3.03,7.10,h];
  const face=(a,b,c)=>pitch(pos(a),pos(b),pos(c));
  face(A,B,Q);face(A,Q,P);face(B,C,Q);face(C,D,Q);
  face(D,P,Q);face(D,R,P);face(D,E,R);
  face(E,F,R);face(F,A,P);face(F,P,R);
  const quad=(key,vs,n,c)=>builder.addQuad(key,...vs.map(pos),[0,0],[1,0],[1,1],[0,1],n,c);
  const eaves=[A,B,C,D,E,F];
  for(const [i,a] of eaves.entries()){
    const b=eaves[(i+1)%eaves.length];
    const down=p=>[...p,-.105];
    quad('anthraciteMetal',[a,b,down(b),down(a)],null);
    if(i>0 && i<5)builder.addTri('roofSoffit',pos(down(A)),pos(down(a)),pos(down(b)),[0,0],[1,0],[1,1],[0,-1,0]);
  }
  // Chimney centres match the three clusters above the ridge.
  function prism(u,v,w,d,y0,y1,c) {
    const ring=[[u-w/2,v-d/2],[u+w/2,v-d/2],[u+w/2,v+d/2],[u-w/2,v+d/2]];
    const top=ring.map(p=>[...p,y1]);
    quad('plasterClean',top,[0,1,0],c);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad('plasterClean',[[...ring[i],y0],[...ring[j],y0],top[j],top[i]],null,c);
    }
  }
  for(const [u,v,w,d,t] of [[2.93,9.11,.65,.56,.47],[5.83,4.67,.88,.62,.63],[2.42,3.76,.66,.78,.62]]){
    prism(u,v,w,d,.18,h+t-.09,[.56,.45,.39]);
    prism(u,v,w+.14,d+.14,h+t-.09,h+t,[.19,.15,.13]);
  }
  prism(2.42,3.76,.22,.21,h+.62,h+1.11,[.25,.21,.19]);
}
