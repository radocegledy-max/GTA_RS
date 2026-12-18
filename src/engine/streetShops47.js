import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';

// Registered SRF1 sections in metres along the original polygon. The atlas
// crops are at the OLD model eaves; in particular 4929_0 is a photo of
// the lower part of the building. Only use its details on that storey.
// Last columns are recess, opening kind and segmental arch rise.
// Widths of frames, mouldings, unseen joinery and exact colours estimated.
const windows=(xs,w,b,t,d,r=0)=>xs.map(x=>[x,w,b,t,d,'window',r]);
const streets={
  // Železničná 31. SRF1 places the two party walls at -1.4
  // and 12.5 m from the BU corner. Register the whole front, including
  // its gate and balcony below, to those walls, not the scan origin.
  4929:{edge:0,h:11.47,L:13.91,wall:'#c16a62',trim:'#f0dab7',frame:'#eee4d3',
    cells:[
      ...windows([1.99,4.48,7.00,9.59],.54,.48,.86,.14,.27).map(c=>[...c.slice(0,5),'vent',c[6]]),
      ...windows([1.99],.91,1.98,4.01,.24,.17),
      ...windows([4.48,7.00,9.59],1.16,1.98,4.01,.24,.17),
      [12.11,2.13,0,4.04,.34,'gate',.19],
      ...windows([1.99],.91,5.92,7.99,.27,.15),
      ...windows([4.48,9.59,12.16],1.19,5.92,7.99,.27,.15),
      [7.00,1.22,5.04,7.99,.28,'balcony',.16]
    ]},
  // Daxnerova. No central entrance on this wall. The two small horizontal
  // basement lights below the four upright pairs are partly obscured by shrubs.
  4781:{edge:2,h:7.46,L:11.42,wall:'#b99290',trim:'#d5bcb2',frame:'#e6ddd8',
    cells:[
      ...windows([3.03,8.14],1.93,.035,.43,.18),
      ...windows([2.42,4.07,7.33,8.89],1.17,1.83,3.37,.17),
      ...windows([2.42,4.07,7.33,8.89],1.17,5.69,6.99,.14)
    ]},
  // Povstania rear bay. Top window heads at 5.65 and 9.5 m, with a much
  // narrower, high-sill opening to the left on each level.
  4744:{edge:2,h:11.66,L:5.02,wall:'#a0acb1',trim:'#bfc3c2',frame:'#753f35',
    cells:[
      [1.39,.62,0,2.03,.22,'door'],[3.56,1.04,0,2.08,.21,'door'],
      ...windows([1.37],.53,4.29,5.65,.21),...windows([3.35],1.51,3.57,5.65,.21),
      ...windows([1.37],.53,8.34,9.49,.21),...windows([3.35],1.51,7.53,9.49,.21)
    ]},
  // Železničná 37. The recessed portal is closed in both photo and scan.
  // The small dark box to its left is surface mounted, not another doorway.
  4933:{edge:3,h:11.5,L:4.60,wall:'#a99b97',trim:'#c5b5a8',frame:'#665653',
    cells:[
      [2.67,2.27,0,2.33,.26,'gate',.78],
      ...windows([1.98,3.43],1.12,4.31,5.94,.11),
      ...windows([1.98,3.43],1.12,8.23,9.54,.11)
    ]}
};
const tint=value=>new Color(value).toArray();
const dark=tint('#383136'),shadow=tint('#73625c'),metal=tint('#433e40');
const glass=tint('#475575'),light=tint('#d3c4b8'),wood=tint('#834333');
const up=[0,1,0],down=[0,-1,0];

export function renderStreetShops47(b,i,builder,base,dem){
  const plan=streets[b.i];
  if(!plan || i!==plan.edge || (b.f?.[i]&1))return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
  if(Math.abs(len-plan.L)>.1 || !(b.h>0))return false;
  const dx=(a-x)/len,dz=(c-z)/len,n=[-dz,0,dx],left=[-dx,0,-dz],right=[dx,0,dz];
  const Y=b.h/plan.h;
  const grade=u=>(dem.surfaceAt(x+dx*u,z+dz*u)-base)/Y;
  const at=([u,h,d])=>[x+dx*u-dz*d,base+Y*h,z+dz*u+dx*d];
  const uv=([u,h,d])=>[(u+d)/3,(h+d)/3];
  const wall=tint(plan.wall),trim=tint(plan.trim),frame=tint(plan.frame);
  const quad=(rgb,normal,...p)=>builder.addQuad('plasterClean',...p.map(at),...p.map(uv),normal,rgb,true);
  function face(rgb,l,r,b,t,d){
    if(r>l&&t>b)quad(rgb,n,[l,b,d],[r,b,d],[r,t,d],[l,t,d]);
  }
  function box(rgb,l,r,b,t,d,back=0){
    if(r<=l||t<=b)return;
    face(rgb,l,r,b,t,d);
    quad(rgb,up,[l,t,d],[r,t,d],[r,t,back],[l,t,back]);
    quad(rgb,down,[l,b,d],[r,b,d],[r,b,back],[l,b,back]);
    for(const u of [l,r])quad(rgb,u===l?left:right,[u,b,back],[u,t,back],[u,t,d],[u,b,d]);
    if(back>.01)quad(rgb,[-n[0],0,-n[2]],[l,b,back],[r,b,back],[r,t,back],[l,t,back]);
  }
  const openings=plan.cells.map(([x,w,lo,t,d,type,rise=0])=>{
    const sill=type==='door'||type==='gate'?grade(x)-.02:Math.max(lo,grade(x)+.035);
    return {x,l:x-w/2,r:x+w/2,sill,head:t,b:sill*Y,t:t*Y,d,type,rise};
  }).filter(q=>q.head-q.sill>.1);
  perforatedWall(builder,[x,z],[dx,dz],n,len,base,
    Math.min(-2.6,Y*grade(0)-.5,Y*grade(len)-.5),b.h,openings,wall);
  function course(color,b,t,d){
    let u=0;
    for(const o of openings.filter(o=>o.head>b&&o.sill<t).sort((a,b)=>a.l-b.l)){
      face(color,u,o.l,b,t,d);u=o.r;
    }
    face(color,u,len,b,t,d);
  }
  const red=b.i===4929;
  for(const {x,l,r,sill:lo,head:hi,d,type,rise} of openings){
    const sill=lo,top=hi-rise,gate=type==='gate',vent=type==='vent',door=type==='door';
    const color=gate?(red?wood:dark):vent?dark:frame;
    const jamb=gate?.079:vent?.029:.053;
    for(const u of [l,r]){
      quad(shadow,u===l?right:left,[u,lo,0],[u,top,0],[u,top,-d],[u,lo,-d]);
      face(color,u===l?u:u-jamb,u===l?u+jamb:u,lo,top,.035-d);
      if(red&&!vent)box(trim,u===l?u-.113:u,u===l?u:u+.113,lo,top,.073);
    }
    quad(shadow,up,[l,lo,0],[r,lo,0],[r,lo,-d],[l,lo,-d]);
    if(!rise){
      quad(shadow,down,[l,hi,0],[r,hi,0],[r,hi,-d],[l,hi,-d]);
      face(color,l,r,top-jamb,top,.041-d);
    }else{
      const radial=(i,a,v)=>[x+((r-l)/2+a)*Math.cos(i*Math.PI/16),top+(rise+a)*Math.sin(i*Math.PI/16),v];
      const width=vent?.026:red?.113:.067;
      for(let j=0;j<16;j++){
        const a=radial(j,0,0),b=radial(j+1,0,0);
        quad(wall,n,a,b,[b[0],hi,0],[a[0],hi,0]);
        quad(shadow,null,a,b,radial(j+1,0,-d),radial(j,0,-d));
        quad(vent?dark:trim,n,radial(j,0,.073),radial(j+1,0,.073),
          radial(j+1,width,.073),radial(j,width,.073));
        quad(shadow,null,radial(j,width,.073),radial(j+1,width,.073),
          radial(j+1,width,0),radial(j,width,0));
      }
    }
    if(gate||vent){
      face(color,l,r,lo,hi,-d);
      if(gate){
        face(metal,x-.025,x+.025,lo,hi-.025,.041-d);
        if(red){
          // Lower paired wooden panels and dark rectangular transom.
          face(dark,l+.08,r-.08,3.02,top-.037,.044-d);
          face(wood,x-.04,x+.04,3.02,top-.037,.052-d);
          for(const [a,b] of [[l,x],[x,r]])for(const [low,high] of [[.23,.89],[1.01,2.86]]){
            face(shadow,a+.089,b-.089,low,high,.046-d);
            face(wood,a+.128,b-.128,low+.049,high-.049,.056-d);
          }
        }
      }
      continue;
    }
    const p=[[l,lo,-d],[r,lo,-d],[r,hi,-d],[l,hi,-d]];
    builder.addQuad('sashPane',...p.map(at),[0,0],[1,0],[1,1],[0,1],n,glass);
    face(frame,l,r,lo,lo+.058,.045-d);
    if((red||r-l>1.3)&&!door)face(frame,x-.03,x+.03,lo,top,.048-d);
    if((red||door||b.i===4744)&&top-lo>1.26)face(frame,l,r,top-.467,top-.406,.056-d);
    if(door){
      face(frame,l,r,lo,lo+.56,.049-d);
      face(light,r-.14,r-.115,lo+.77,lo+1.01,.098-d);
    }else if(type!=='balcony'&&hi-sill>.8){
      box(trim,Math.max(l-.096,.01),r+.096,lo-.096,lo,.124);
    }
  }

  if(red){
    course(tint('#974f57'),-.22,1.21,.009);
    course(trim,1.21,1.33,.072);
    for(let i=0;i<21;i++)course(tint('#904a47'),1.47+.335*i,1.496+.335*i,.006);
    for(const u of [1.99,4.48,7.0,9.59])for(const x of [u-.478,u+.478]){
      box(trim,x-.056,x+.056,1.33,1.88,.078);
    }
    box(trim,0,len,4.74,4.88,.17);
    box(trim,0,len,4.88,4.95,.25);
    box(trim,0,len,8.45,8.61,.14);
    for(let i=0;i<20;i++)box(trim,.21+i*.646,.39+i*.646,8.61,8.92,.133);
    // Balcony measured x=5.50..8.54, slab 4.77..5.04 m, rail at 6 m.
    for(const u of [5.83,7.01,8.2])for(let j=0;j<4;j++){
      box(trim,u-.098,u+.098,4.32+j*.118,4.44+j*.118,.39+j*.28);
    }
    box(trim,5.5,8.54,4.79,5.04,1.44);
    for(const y of [5.14,5.87,6.01]){
      box(metal,5.55,8.49,y,y+.043,1.4,1.35);
      for(const u of [5.55,8.45])box(metal,u,u+.044,y,y+.043,1.35);
    }
    for(let j=0;j<20;j++){
      const u=5.55+j*.1525;
      box(metal,u,u+.027,5.04,6.025,1.39,1.36);
    }
    for(const u of [5.55,8.45])for(let j=1;j<=8;j++)box(metal,u,u+.03,5.04,6.025,j*.15+.031,j*.15);
  }else if(b.i===4744){
    course(tint('#515866'),-.14,.75,.007);
    box(shadow,.72,.81,.82,10.89,.12);
    // Curved entrance canopy: measured chords at y=2.58..3.12 and
    // returns at 2.1 m from the wall. Do not copy the photo's lettering.
    const rib=(j,h,d)=>[3.49-1.29*Math.cos(Math.PI*j/20),2.59+h+.51*Math.sin(Math.PI*j/20),d];
    const roof=tint('#79898d');
    for(let j=0;j<20;j++){
      const k=j+1;
      quad(roof,up,rib(j,0,0),rib(k,0,0),rib(k,0,2.1),rib(j,0,2.1));
      quad(shadow,down,rib(j,-.039,0),rib(k,-.039,0),rib(k,-.039,2.1),rib(j,-.039,2.1));
      quad(metal,n,rib(j,-.082,2.1),rib(k,-.082,2.1),rib(k,.009,2.1),rib(j,.009,2.1));
    }
    for(const u of [2.2,4.78])box(metal,u-.039,u+.039,2.51,2.59,2.1);
  }else if(b.i===4781){
    course(tint('#805e60'),-.25,.53,.012);
  }else{
    box(trim,0,len,2.61,2.69,.105);
    box(metal,.24,.77,1.45,2.17,.094);
    face(shadow,.29,.72,1.62,1.98,.108);
  }
  box(trim,0,len,plan.h-.116,plan.h,.135);
  return true;
}
