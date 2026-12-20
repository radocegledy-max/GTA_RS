import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';

const tint=s=>new Color(s).toArray();
const tone=(color,power)=>color.map(v=>v*power);
const dark=tint('#322e2a'),wood=tint('#654431'),lime=tint('#ede8d9');
const panes=['#5b6b76','#444956','#334859','#67767f','#2b3a43'].map(tint);

// Cut the actual wall, leave masonry between unlike bays and tie thresholds
// to the sampled pavement. Do not copy a photograph onto an adjacent edge.
export function squareBays(plan,h,len,groundAt){
  const scale=h/plan.eave, bays=[];
  for(const [floor,row] of plan.floors.entries()){
    for(const o of row.openings){
      const x=o.x, l=Math.max(.035,x-o.w/2), r=Math.min(len-.035,x+o.w/2);
      const entry=o.type==='portal'||o.type==='door';
      const sill=(o.b??row.bottom)*scale;
      const b=entry&&floor===0 ? groundAt(x)+(o.landing??-.025) : Math.max(sill,groundAt(x)+.035);
      const t=Math.min(h-.055,(o.t??row.top)*scale);
      if(t-b<.14||r-l<.12||bays.some(q=>q.l<r&&q.r>l&&q.t>b&&q.b<t))continue;
      bays.push({l,r,b,t,floor,entry,type:o.type,balcony:o.balcony,...(o.recess?{recess:o.recess}:{}),
        ...(o.divisions?{divisions:o.divisions}:{})});
    }
  }
  return bays;
}

export function buildElevation(builder,plan,id,origin,tangent,n,len,base,h,groundAt){
  const bays=squareBays(plan,h,len,groundAt);
  const [tx,tz]=tangent, [nx,,nz]=n;
  const at=(u,y,d=0)=>[origin[0]+tx*u+nx*d,base+y,origin[1]+tz*u+nz*d];
  const front=tint(plan.color),lower=tint(plan.ground||plan.color),trim=tint(plan.trim||'#eee6d4');
  const shadow=tone(trim,.54),sand=tone(lower,.45);
  const ornate=['classic','baroque'].includes(plan.style);
  const modern=plan.style==='modern';
  const plinth=Math.min(.52,h*.07);
  const normalX=[tx,0,tz],negativeX=[-tx,0,-tz],up=[0,1,0],down=[0,-1,0];
  const coord=([x,y,d])=>[(x+d)/2.6,(y+d)/2.6];
  function quad(c,N,...vs){
    builder.addQuad('plasterClean',...vs.map(v=>at(...v)),...vs.map(coord),N,c);
  }
  // Extruded trim, open back against the wall. Lower faces are darker in
  // the crevices too small to resolve in a city-scale shadow map.
  function band(c,l,r,b,t,d,back=-.012){
    if(r-l<.005||t-b<.005)return;
    const a=[l,b,d],v=[r,b,d],w=[r,t,d],e=[l,t,d];
    const A=[l,b,back],B=[r,b,back],C=[r,t,back],D=[l,t,back];
    quad(c,n,a,v,w,e);
    if(d-back<.014)return;
    quad(c,up,e,w,C,D);quad(tone(c,.72),down,a,v,B,A);
    quad(c,negativeX,a,e,D,A);quad(c,normalX,v,w,C,B);
  }
  // Horizontal courses are split before each opening for stepped streets.
  function run(color,y1,y2,d){
    const cuts=bays.filter(q=>q.t>y1&&q.b<y2);
    if(plan.passage&&plan.passage[2]>y1)cuts.push({l:plan.passage[0],r:plan.passage[1]});
    cuts.sort((a,b)=>a.l-b.l);
    let start=0;
    for(const q of cuts){
      band(color,start,q.l,y1,y2,d);
      start=Math.max(start,q.r);
    }
    band(color,start,len,y1,y2,d);
  }
  const floor0=bays.filter(q=>q.floor===0),upper=bays.filter(q=>q.floor>0);
  const endGround=Math.max(.1,...floor0.map(q=>q.t));
  const firstSill=Math.min(h,...upper.map(q=>q.b));
  const belt=plan.cladding?.height ?? (firstSill>endGround+.2?endGround+(firstSill-endGround)*.48:h);
  const foundation=Math.min(-2.6,...bays.map(q=>q.b-.2));
  if(plan.paintCourses){
    // Colour breaks can pass through an aperture. Draw just the
    // exposed strips of wall at depth zero between every pair of
    // consecutive sills, lintels or paint changes.
    const levels=[...new Set([foundation,h,...bays.flatMap(q=>[q.b,q.t]),
      ...plan.paintCourses.map(([y])=>y).filter(y=>y>foundation&&y<h)])].sort((a,b)=>a-b);
    let cursor=0,color=lower;
    for(let i=1;i<levels.length;i++){
      const lo=levels[i-1],hi=levels[i];
      while(cursor<plan.paintCourses.length&&plan.paintCourses[cursor][0]<=lo)
        color=tint(plan.paintCourses[cursor++][1]);
      run(color,lo,hi,0);
    }
  }else if(plan.cladding){
    perforatedWall(builder,origin,tangent,n,len,base,foundation,belt,floor0,lower);
    perforatedWall(builder,origin,tangent,n,len,base,belt,h,upper,front);
    for(const y of plan.cladding.joints)run(tone(lower,.52),y-.014,y+.014,.008);
  }else if(plan.style==='house'){
    perforatedWall(builder,origin,tangent,n,len,base,foundation,h,bays,front,'plasterClean',undefined,plan.passage);
    if(plan.corners){
      band(trim,0,.32,plinth,h,.036);
      band(trim,len-.32,len,plinth,h,.036);
    }
  }else if(belt<h-.12){
    perforatedWall(builder,origin,tangent,n,len,base,foundation,belt,floor0,lower);
    perforatedWall(builder,origin,tangent,n,len,base,belt,h,upper,front);
    run(shadow,belt-.11,belt-.074,.073);
    run(trim,belt-.074,belt+.054,.14);
    if(ornate)run(trim,belt+.06,belt+.108,.095);
  }else perforatedWall(builder,origin,tangent,n,len,base,foundation,h,bays,front);
  run(sand,foundation,plinth,.042);
  run(trim,plinth,plinth+.05,.06);
  if(ornate){
    for(let y=plinth+.36;y<Math.min(endGround,belt)-.08;y+=.42)run(tone(lower,.64),y,y+.022,.009);
  }
  function balcony(x,y,width,depth=.915){
    const l=x-width/2,r=x+width/2;
    band(trim,l,r,y-.16,y,depth);
    for(const c of [l+.15,r-.15])band(shadow,c-.095,c+.095,y-.38,y-.16,depth*.61);
    for(const v of [y+.12,y+.96])band(dark,l,r,v,v+.05,depth-.021,depth-.095);
    for(const c of [l,r]){
      for(const v of [y+.12,y+.96])band(dark,c-.024,c+.024,v,v+.05,depth-.035);
      const sideCount=Math.ceil(depth/.155);
      for(let j=1;j<sideCount;j++){
        const d=(depth-.035)*j/sideCount;
        band(dark,c-.014,c+.014,y,y+.96,d+.014,d-.014);
      }
    }
    const count=Math.ceil(width/.155);
    for(let k=0;k<=count;k++){
      const c=l+k*width/count;
      band(dark,c-.014,c+.014,y,y+.96,depth-.035,depth-.075);
    }
  }
  for(const [index,q] of bays.entries()){
    const {l,r,b,t,entry,type}=q, w=r-l, x=(r+l)/2;
    const shop=type==='shop', niche=type==='niche', arch=niche||type==='arch'||type==='portal';
    const short=t-b<1.1,casement=plan.casement?tint(plan.casement):plan.style==='house'?lime:modern||entry||shop?dark:(id%3?lime:wood);
    const surround=ornate&&w>1&&!short;
    const jamb=Math.min(w*.095,entry?.102:.066);
    const recess=q.recess?-q.recess:entry?-.285:-.166;
    const rise=arch?Math.min(w*.48,(t-b)*.42):0,spring=t-rise;
    const glass=panes[(id+index*3)%panes.length], seed=((id*7+index*11)%197)+.001;
    const wall=q.floor?front:lower;
    // The jambs are behind the actual face of the plaster.
    for(const u of [l,r]){
      quad(tone(wall,.58),u===l?normalX:negativeX,[u,b,0],[u,spring,0],[u,spring,recess],[u,b,recess]);
      const c=u===l?u:u-jamb;
      if(!niche)band(casement,c,c+jamb,b,spring,recess+.069,recess-.004);
      if(surround){
        const m=u===l?u-.107:u;
        band(trim,m,m+.107,b-.05,spring,.078);
      }
    }
    quad(sand,up,[l,b,0],[r,b,0],[r,b,recess],[l,b,recess]);
    const d=recess+.062;
    if(niche)quad(tone(wall,.89),n,[l,b,recess],[r,b,recess],[r,t,recess],[l,t,recess]);
    else builder.addQuad('sashPane',at(l,b,recess),at(r,b,recess),at(r,t,recess),at(l,t,recess),
      [seed,0],[seed+.998,0],[seed+.998,1],[seed,1],n,glass);
    if(arch){
      const radial=(i,a,v)=>[x+(w*.5+a)*Math.cos(i*Math.PI/14),spring+(rise+a)*Math.sin(i*Math.PI/14),v];
      for(let j=0;j<14;j++){
        const a=radial(j,0,0),e=radial(j+1,0,0);
        quad(wall,n,a,e,[e[0],t,0],[a[0],t,0]);
        quad(shadow,null,a,e,radial(j+1,0,recess),radial(j,0,recess));
        const s=Math.min(.147,w*.09);
        quad(trim,n,radial(j,0,.062),radial(j+1,0,.062),radial(j+1,s,.062),radial(j,s,.062));
        quad(shadow,null,radial(j,s,0),radial(j+1,s,0),radial(j+1,s,.062),radial(j,s,.062));
      }
      if(!short&&!niche){
        band(trim,x-.1,x+.1,t-.024,t+.21,.13);
        // Narrow radial bars follow the fanlight, ending inside the arch.
        for(let i=1;i<8;i++){
          const a=Math.PI*i/8, dx=Math.sin(a)*.021,dy=-Math.cos(a)*.021;
          const u=x+w*.5*Math.cos(a),v=spring+rise*Math.sin(a);
          quad(casement,n,[x-dx,spring-dy,d],[x+dx,spring+dy,d],[u+dx,v+dy,d],[u-dx,v-dy,d]);
        }
      }
    }else{
      quad(shadow,down,[l,t,0],[r,t,0],[r,t,recess],[l,t,recess]);
      if(surround&&t+.24<h){
        band(shadow,l-.132,r+.132,t,t+.044,.071);
        band(trim,l-.196,r+.196,t+.045,t+.158,.147);
        if(plan.style==='baroque')band(trim,x-.138,x+.138,t-.024,t+.267,.198);
      }
    }
    if(niche){ band(trim,l-.06,r+.06,b-.08,b,.08);continue; }
    band(casement,l,r,spring-jamb,spring,d,recess-.01);
    band(casement,l,r,b,b+jamb,d,recess-.01);
    const transom=plan.transoms!==false&&!short&&!arch&&spring-b>1.46;
    const bar=transom?spring-(spring-b)*.266:spring;
    if(transom)band(casement,l,r,bar-.035,bar+.035,d+.011,recess-.005);
    if(plan.frostedBelow && w>=(plan.frostedMinWidth??0) && !entry && q.floor===0 && plan.frostedBelow>b+jamb){
      band(tint('#bdc3c6'),l+jamb,r-jamb,b+jamb,Math.min(t-jamb,plan.frostedBelow),recess+.017,recess+.004);
    }
    const divisions=entry?2:w<.88?1:q.divisions??plan.divisions??(shop||modern?Math.max(1,Math.round(w/1.26)):w>2.42?3:2);
    for(let j=1;j<divisions;j++){
      const u=l+w*j/divisions;
      band(casement,u-.03,u+.03,b,bar,d+.005,recess-.005);
    }
    if(entry){
      const c=type==='portal'?wood:dark;
      if(plan.woodenPortal && type==='portal'){
        band(c,l,r,b,bar,d+.018,recess);
        for(const a of [l,x])for(const [lo,hi] of [[b+.17,b+.78],[b+.94,bar-.2]]){
          band(tone(c,.57),a+.12,a+w/2-.12,lo,hi,d+.032,d+.018);
          band(tone(c,.86),a+.17,a+w/2-.17,lo+.05,hi-.05,d+.053,d+.032);
        }
      }else band(c,l,r,b,b+(bar-b)*.29,d+.018,recess);
      band(c,x-.045,x+.045,b,bar,d+.02,recess);
      band(tint('#b7975a'),x+.093,x+.132,b+.78,b+1.26,d+.108,d);
    }else if(!short){
      band(shadow,l-.055,r+.055,b-.125,b-.081,.057);
      band(trim,l-.103,r+.103,b-.081,b,.156);
    }
    if(q.balcony)balcony(x,b-.055,w+.49);
  }
  if(plan.condenser){
    const [u,y]=plan.condenser;
    const c=tint('#e0dfd7');
    band(shadow,u-.43,u+.43,y-.38,y-.33,.48);
    band(c,u-.415,u+.415,y-.34,y+.31,.43,.09);
    // Protective circular fan grille with the service panel on the right.
    const center=u-.09;
    for(let i=0;i<13;i++){
      const dy=(i-6)*.04,dx=Math.sqrt(.26**2-dy*dy);
      band(dark,center-dx,center+dx,y+dy-.015,y+dy+.015,.438,.43);
    }
    band(shadow,u+.24,u+.255,y-.31,y+.29,.435,.428);
  }
  if(plan.balcony){
    const {x,y,w}=plan.balcony;
    balcony(x,y*h/plan.eave,w,plan.balcony.depth);
  }
  if(ornate&&upper.length&&plan.pilasters!==false){
    const row=upper.filter(q=>q.floor===1).sort((a,b)=>a.l-b.l);
    const piers=[0,...row.flatMap(q=>[q.l,q.r]),len];
    for(let i=0;i<piers.length;i+=2){
      const mid=(piers[i]+piers[i+1])/2;
      if(piers[i+1]-piers[i]<.85||belt>=h-.85)continue;
      if(upper.some(q=>q.r>mid-.31&&q.l<mid+.31))continue;
      band(trim,mid-.176,mid+.176,belt+.1,h-.39,.086);
      band(trim,mid-.24,mid+.24,belt+.102,belt+.31,.147);
      band(trim,mid-.25,mid+.25,h-.598,h-.384,.155);
    }
  }
  if(plan.flushCap)return;
  run(shadow,h-.285,h-.21,.092);
  run(trim,h-.21,h-.108,.178);
  run(trim,h-.108,h,.295);
  if(ornate)run(trim,h-.387,h-.292,.116);
  if(plan.pediment){
    const {x,w,h:peak}=plan.pediment;
    const edge=x-w/2,tip=h+peak;
    const offset=id===2169?.48:.042;
    const a=[edge,h-.03,offset],b=[x+w/2,h-.03,offset],c=[x,tip,offset];
    builder.addTri('plasterClean',at(...a),at(...b),at(...c),coord(a),coord(b),coord(c),n,front);
    for(const side of [a,b]){
      const d=offset+.213;
      const one=[side[0],h,d],two=[x,tip,d];
      quad(trim,n,one,two,[x,tip+.17,d],[side[0],h+.17,d]);
      quad(tone(trim,.72),down,side,c,two,one);
      quad(sand,up,[side[0],h+.17,d],[x,tip+.17,d],[x,tip+.17,-.36],[side[0],h+.17,-.36]);
    }
  }
}
