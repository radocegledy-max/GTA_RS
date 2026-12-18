import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const tint=h=>new Color('#'+h).toArray();
const sand=tint('d9be81'),brick=tint('774439'),cream=tint('f2ece1');
const lead=tint('484448'),rust=tint('ae5341'),iron=tint('88878a');
const blue=tint('586877'),grey=tint('b3b8bd'),red=tint('973747');
function known(b){
  if(b.zbgis||b.square||b.airborneRoof||b.ho?.length||!b.p?.length)return false;
  const [x,z]=b.p[0];
  switch(b.i){
    case 561:return b.c==='commercial'&&b.p.length===11&&x===-883&&z===278.1&&b.h===4.14;
    case 6353:return b.c==='industrial'&&b.p.length===12&&x===-2410.43&&z===-1041.73&&b.h===5.4&&!!b.west;
    case 2872:return !!b.industrial54&&b.c==='industrial'&&b.p.length===4&&x===269.2&&z===857.2;
  }
  return false;
}

// Only the clearly legible words on 561_7. Keep this fixed sign as
// geometry in the model. The photo contains small, unreadable menu items.
const letters={
  R:'0006 0636 3645 4544 4433 3303 2340', E:'0006 0646 0333 0040',
  Š:'4606 0603 0343 4340 4000 1827 2738', T:'0646 2620',
  A:'0004 0426 2644 4440 0242', U:'0601 0110 1030 3041 4146',
  I:'2620 1636 1030', C:'4606 0600 0040', D:'0006 0636 3645 4541 4130 3000',
  N:'0006 0640 4046', M:'0006 0623 2346 4640'
};
letters.Á=letters.A+' 2738';
letters.É=letters.E+' 2738';
function lettersAt(f,text,x,y,unit,ink){
  x-=(6*text.length-2)*unit/2;
  for(const char of text){
    for(const stroke of letters[char].split(' ')){
      const [i,j,k,h]=[...stroke].map(Number),du=k-i,dv=h-j,s=.48*unit/Math.hypot(du,dv);
      const p=(u,v,o)=>f.p(x+u*unit+dv*s*o,y+v*unit-du*s*o,.126);
      f.builder.addQuad('plasterClean',p(i,j,1),p(k,h,1),p(k,h,-1),p(i,j,-1),
        [0,0],[1,0],[1,1],[0,1],f.n,ink);
    }
    x+=unit*6;
  }
}
function restaurant(f){
  f.face(0,f.L,-3,4.56,0,sand);
  f.face(0,f.L,-.95,.49,.008,brick);
  f.box(1.33,6.18,1.97,4.36,-.01,.087,lead);
  f.face(1.39,6.12,2.04,3.54,.098,brick);
  f.face(4.44,6.03,2.12,3.42,.109,cream);
  lettersAt(f,'REŠTAURÁCIA',3.755,3.67,.065,cream);
  lettersAt(f,'DENNÉ',5.235,2.84,.045,lead);
  lettersAt(f,'MENU',5.235,2.34,.045,lead);
}
function arcade(f){
  // The posts interrupt the dark sheltered side at 4.3 and 8.4 m.
  // Leave the surveyed outer ring solid for vehicle collisions. The
  // depth behind the red eave is an estimate, not a surveyed passage.
  f.face(0,f.L,3.21,3.92,0,rust);
  f.box(0,f.L,3.16,3.26,-.04,.1,brick);
  f.face(11.98,f.L,-3,3.21,0,sand);
  for(const [a,b]of [[0,.44],[4.07,4.53],[8.16,8.62],[11.62,11.98]])
    f.box(a,b,-3,3.21,-.54,.018,brick);
  for(const [a,b]of [[.44,4.07],[4.53,8.16],[8.62,11.62]]){
    f.face(a,b,-3,3.21,-.51,lead);
    f.slab(a,b,3.21,-.51,0,[0,-1,0],brick);
  }
}
function yard(b,f,i,base,dem){
  // Register each red field to its own edge. The entrance return
  // projects 1.57 m beyond the flanking walls. Do not copy the SRF1
  // vertical offset into the surveyed roof or into the terrain.
  const gate=i===9?[12.24,15.87]:i===11?[4.63,6.97]:null;
  const cells=[];
  if(gate){
    const [l,r]=gate;
    const floor=dem.surfaceAt(...f.at((l+r)*.5,0))-base-.06;
    cells.push({l,r,b:floor,t:3.72});
  }
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-4,b.h,cells,grey);
  for(const {l,r,b:s,t} of cells){
    f.side(l,s,t,-.16,0,1,iron);f.side(r,s,t,-.16,0,-1,iron);
    f.slab(l,r,t,-.16,0,[0,-1,0],iron);
    f.slab(l,r,s,-.16,0,[0,1,0],iron);
    f.face(l,r,s,t,-.16,red);
    f.face((l+r)/2-.022,(l+r)/2+.022,s,t,-.14,brick);
    f.box(l-.055,r+.055,t,t+.073,-.015,.043,iron);
  }
  if(i===1||i===9){
    const end=i===9?12.14:f.L;
    f.face(0,end,2.11,2.62,.01,blue);
    f.box(0,end,2.05,2.12,-.01,.049,iron);
    f.box(0,end,2.62,2.68,-.01,.049,iron);
  }
  f.face(0,f.L,5.1,b.h,.011,blue);
}
export function renderPlantFace61(b,i,builder,base,dem){
  if(!known(b)||b.f?.[i]&1)return false;
  if(b.i===6353){
    if(![0,1,9,10,11].includes(i))return false;
    yard(b,localFacade47(b,i,builder,base),i,base,dem);
  }else if(b.i===2872){
    if(i!==2)return false;
    // 2872_2-0 and the unbroken row of returns below the grey fascia.
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,-3,b.h,0,iron);
    f.box(0,f.L,b.h-.13,b.h,-.008,.055,lead);
    for(let u=.16;u<f.L-.05;u+=.22)f.face(u,u+.028,-3,b.h-.13,.008,grey);
  }else{
    if(![0,1,2,3,7].includes(i))return false;
    const f=localFacade47(b,i,builder,base);
    if(i===7)restaurant(f);
    if(i===3)arcade(f);
    if(i===0){
      f.face(0,15.27,-3,4.56,0,sand);
      f.face(15.27,f.L,-3,3.34,0,brick);
      f.face(15.27,f.L,3.34,3.92,0,rust);
    }
    if(i===1||i===2){
      f.face(0,f.L,-3,3.34,0,brick);
      f.face(0,f.L,3.34,3.92,0,rust);
    }
  }
  return true;
}
function cap(builder,p,h,key,col){
  const idx=earcut(p.flat());
  for(let i=0;i<idx.length;i+=3){
    const tri=idx.slice(i,i+3).map(j=>p[j]);
    builder.addTri(key,...tri.map(([x,z])=>[x,h,z]),...tri.map(([x,z])=>[x/4,z/4]),[0,1,0],col,true);
  }
}
export function renderPlantRoof61(b,builder,top,key=b.r,rgb){
  if(b.i!==561||!known(b))return false;
  const base=top-b.h,p=b.p,f=localFacade47(b,0,builder,base);
  const a=f.at(15.27,0),d=f.at(15.27,-5.88);
  cap(builder,[p[0],a,d,...p.slice(4)],base+4.56,key,rgb);
  cap(builder,[a,p[1],p[2],p[3],p[4],d],base+3.92,'burgundyRoof');
  // Return across the inside corner and the step behind the red wing.
  for(const [l,r]of [[a,d],[d,p[4]]]){
    const g=localFacade47({p:[l,r]},0,builder,base);
    g.face(0,g.L,3.92,4.56,0,sand);
  }
  for(const i of [4,5,6,8,9,10]){
    const g=localFacade47(b,i,builder,base);
    g.face(0,g.L,b.h,4.56,0,sand);
  }
  // 165 and 58 returns between 5.5 and 8.5 m, respectively.
  // HRES confirms both housings. Allow .24 m for the local datum bias.
  for(const [l,r,v,w,h]of [[4.98,6.67,-8.54,-7.34,7.94],[10.86,11.81,-5.88,-5.4,7.64]]){
    f.box(l,r,4.54,h-.14,v,w,grey);
    f.box(l-.065,r+.065,h-.14,h,v-.06,w+.06,cream);
  }
  return true;
}
