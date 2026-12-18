import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Indexed by the wall in rs-scan-facades. The atlas crop can end below
// the cornice. Use the SRF1 elevation and the existing openings as the
// datum. Unreadable signs are represented by their measured panels only.
const faces=new Set(['2172_3','2172_5','2174_4','2175_7','2184_1','2184_2','2185_7','3117_0','3117_1']);
const paint=s=>new Color('#'+s).toArray();
const stone=paint('eedcc5'),trim=paint('f9f0e2'),shade=paint('a28671');
const bronze=paint('7c4936'),metal=paint('433b3a'),oxide=paint('853429');
const zinc=paint('93928c'),grey=paint('575a5c'),blue=paint('687c91');

export function renderSquareDetails61(b,i,builder,base,plan){
  const k=b.i+'_'+i;
  if(!faces.has(k)||b.zbgis||b.f[i]&1)return;
  const f=localFacade47(b,i,builder,base),{L,p,n}=f;
  const y=value=>value*b.h/plan.eave;
  const box=(l,r,s,t,d,col,back=-.012)=>f.box(l,r,y(s),y(t),back,d,col);
  const strip=(l,r,s,t,d,col)=>f.face(l,r,y(s),y(t),d,col);
  const lower=plan.floors[0].openings,upper=plan.floors[1].openings;
  const pipe=(x,color)=>{
    box(x-.06,x+.06,.06,plan.eave-.13,.234,color,.105);
    strip(x-.026,x-.008,.06,plan.eave-.13,.238,stone);
    for(const z of [.57,3.78,plan.eave-.7])box(x-.08,x+.08,z,z+.066,.25,grey,.008);
  };
  if(k==='2172_3'){
    // 33/14. Two tapering corbels at the end returns of the balcony.
    // The survey resolves the lip at 1.22 m beyond the cadastral wall.
    const {x,w,depth}=plan.balcony;
    for(const u of [x-w/2+.11,x+w/2-.11]){
      for(const [h,r,d] of [[3.48,.105,.32],[3.66,.135,.48],[3.84,.166,.64],[4.02,.185,.82],[4.2,.23,1.04]])
        box(u-r,u+r,h,h+.18,d,stone);
      box(u-.27,u+.27,4.38,4.45,1.15,trim);
    }
    box(x-w/2,x+w/2,4.4,4.47,depth+.025,shade,depth-.08);
    box(x-w/2,x+w/2,4.47,4.55,depth+.055,stone,depth-.08);
    for(const {x,w} of lower){
      strip(x-w/2+.072,x+w/2-.072,2.64,3.27,-.071,trim);
      strip(x-w/2+.072,x+w/2-.072,2.53,2.64,-.068,bronze);
    }
    // The pediment contains a second, inset chevron in the scan.
    const peak=plan.pediment,mid=peak.x,h=b.h+peak.h;
    for(const side of [-1,1]){
      const l=mid+side*(peak.w/2-.61);
      const points=[[l,b.h+.06],[mid,h-.66],[mid,h-.51],[l,b.h+.21]];
      if(side>0)points.reverse();
      builder.addQuad('plasterClean',...points.map(([u,t])=>p(u,t,.113)),[0,0],[1,0],[1,1],[0,1],n,stone);
    }
    box(mid-1.08,mid+1.08,8.48,8.61,.14,stone);
  }
  if(k==='2172_5'){
    // B. Bartóka 1. All seven lower fields have shallow, solid arch
    // panels above square-headed frames. No extra cut through the wall.
    for(const [idx,{x,w}] of lower.entries()){
      const l=x-w/2,r=x+w/2;
      for(const c of [l,r])box(c-.049,c+.049,.35,3.37,.105,bronze);
      box(l-.07,r+.07,3.3,3.39,.11,bronze);
      box(l-.17,r+.17,3.38,4.23,.209,paint('cd9b72'));
      const point=(u,t)=>p(x+w*.49*u,y(t),.215);
      const arch=u=>point(u,3.62+.49*Math.sqrt(Math.max(0,1-u*u)));
      for(let j=0;j<12;j++){
        const a=j/6-1,c=(j+1)/6-1;
        builder.addQuad('plasterClean',point(a,3.49),point(c,3.49),arch(c),arch(a),[0,0],[1,0],[1,1],[0,1],n,stone);
      }
      strip(l+.04,r-.04,2.52,3.25,.012,idx===5?oxide:trim);
      strip(l+.04,r-.04,2.4,2.52,.017,oxide);
      if(idx===5){
        strip(l+.04,r-.04,.36,2.4,.016,oxide);
        for(let j=0;j<8;j++)strip(l+.18,r-.18,1.15+j*.136,1.173+j*.136,.02,stone);
      }
    }
    box(.02,L-.02,4.31,4.39,.181,shade);
    for(const {x,w} of upper){
      for(const u of [x-w/2,x+w/2])box(u-.035,u+.035,5.55,7.5,.092,bronze);
      box(x-w/2-.03,x+w/2+.03,5.53,5.6,.096,bronze);
    }
  }
  if(k==='2174_4'){
    // 32/13. The narrow three-bay shop and the large display next to
    // it have independent lintels. The latter has a dark fanlight rail.
    const greyBlue=paint('8496ac');
    for(const x of [1.32,3.14,5.02,6.83])box(x-.2,x+.2,.07,3.27,.125,greyBlue);
    box(1.13,7.04,3.19,3.35,.237,blue);
    box(1.13,7.04,3.35,4.16,.19,paint('e1e3e3'));
    box(1.08,7.1,4.16,4.24,.255,trim);
    for(const x of [7.46,10.29])box(x-.12,x+.12,.07,4.21,.163,shade);
    box(7.3,10.45,4.1,4.24,.213,shade);
    for(const x of [8.44,9.32])box(x-.028,x+.028,2.91,3.72,-.057,bronze,-.15);
    box(7.67,10.09,2.81,2.89,-.052,bronze,-.15);
    for(const {x} of upper){
      strip(x-.5,x+.5,5.16,5.54,.013,greyBlue);
      box(x-.6,x+.6,5.09,5.16,.092,stone);
    }
  }
  if(k==='2175_7'){
    // 4227/12. Dark lintel board over the right-hand entrance. The two
    // short display windows have projecting pale stone aprons.
    box(4.14,7.64,3.15,3.95,.148,grey);
    strip(4.96,6.78,3.23,3.87,.153,paint('acb6bd'));
    for(const {x,w,type} of lower)if(type==='shop'){
      box(x-w/2-.05,x+w/2+.05,.64,.9,.13,stone);
      box(x-w/2-.1,x+w/2+.1,.9,.99,.235,trim);
    }
    box(0,L,5.41,5.53,.152,bronze);
    for(const {x} of upper){
      box(x-.72,x+.72,8.04,8.17,.172,stone);
      box(x-.77,x+.77,8.17,8.23,.219,trim);
    }
  }
  if(b.i===2184){
    // Tomášikova 2. Split the dark plinth around each of the vents,
    // the tall gate on the end wall and the lower side entrance.
    const short=i===1,ledge=short?2.16:2.28;
    let left=0;
    for(const q of lower.filter(o=>(o.b??plan.floors[0].bottom)<ledge)){
      const l=q.x-q.w/2-.106,r=q.x+q.w/2+.106;
      box(left,l,.08,ledge,.049,grey);
      if(q.type==='window'){
        box(l,r,.08,q.b,.049,grey);
        box(l,r,q.t,ledge,.049,grey);
        for(let j=-2;j<=2;j++)box(q.x+j*.145-.013,q.x+j*.145+.013,q.b,q.t,.072,metal,.01);
      }
      left=r;
    }
    box(left,L,.08,ledge,.049,grey);
    const gate=lower.find(q=>q.type!=='window');
    for(const [l,r] of [[0,gate.x-gate.w/2-.105],[gate.x+gate.w/2+.105,L]]){
      box(l,r,ledge,ledge+.075,.129,zinc);
      box(l,r,ledge+.075,ledge+.126,.159,trim);
    }
    box(0,L,5.55,5.65,.162,blue);
    if(!short){
      box(13.71,16.18,2.79,3.24,.177,blue);
      strip(13.79,16.1,2.88,3.16,.185,stone);
      box(13.62,16.27,3.24,3.32,.293,blue);
      pipe(L-.22,grey);
    }
  }
  if(k==='2185_7'){
    // 45/26. Terracotta fields under the upper sills follow the
    // window axes, independently of the four openings below.
    const red=paint('cc744d');
    for(const {x,w} of upper){
      box(x-w/2,x+w/2,4.84,5.81,.071,red);
      for(const c of [x-w/2-.07,x+w/2+.07])box(c-.053,c+.053,4.82,5.82,.111,stone);
    }
    box(.02,L-.02,4.57,4.72,.15,red);
    box(.02,L-.02,4.72,4.8,.192,stone);
    box(5.83,7.57,2.86,3.46,.125,trim);
    strip(5.91,7.49,2.94,3.38,.137,paint('a2bed3'));
    pipe(2.84,stone);
  }
  if(k==='3117_0'){
    // Short return of B. Bartóka 2. The shop fascia is continuous.
    // The two visible upstairs windows have deep sill shelves.
    box(.69,L,3.19,4.06,.431,paint('949487'));
    box(.62,L,3.13,3.21,.457,trim);
    for(const {x} of [upper[0],upper[2]]){
      box(x-.79,x+.79,4.81,5.04,.271,shade);
      box(x-.83,x+.83,5.04,5.13,.377,trim);
      box(x-.67,x+.67,7.25,7.39,.145,stone);
    }
    const display=lower[1];
    box(display.x-.045,display.x+.045,.58,3.06,-.045,bronze,-.156);
    for(const x of [display.x-display.w/2,display.x+display.w/2])box(x-.05,x+.05,.58,3.06,.049,bronze);
    box(3.12,6.4,2.41,2.48,.057,bronze);
  }
  if(k==='3117_1'){
    // Long return. The three round-topped openings on the right are
    // glazed only below the transom. The four blind arches on the left
    // are already present in centreFronts. Keep both sets of openings.
    pipe(15.56,blue);
    for(const {x,w,t} of lower){
      const l=x-w/2,r=x+w/2;
      box(l,r,2.42,2.51,.067,bronze);
      const spring=(t??plan.floors[0].top)-w*.48;
      const arc=q=>p(x+w*.5*q,y(spring+w*.48*Math.sqrt(Math.max(0,1-q*q))),-.045);
      for(let j=0;j<14;j++){
        const a=j/7-1,c=(j+1)/7-1;
        builder.addQuad('plasterClean',p(x+w*.5*a,y(2.51),-.045),p(x+w*.5*c,y(2.51),-.045),
          arc(c),arc(a),[0,0],[1,0],[1,1],[0,1],n,stone);
      }
    }
    for(const x of [8.03,22.58]){
      box(x-.41,x+.41,2.61,3.21,.382,zinc);
      for(let j=-5;j<=5;j++){
        const dx=Math.sqrt(.26**2-(j*.043)**2),v=2.91+j*.043;
        strip(x-.08-dx,x-.08+dx,v-.011,v+.011,.39,grey);
      }
    }
    box(12.25-.52,12.25+.52,2.18,2.5,.091,zinc);
    for(const {x} of upper)box(x-.59,x+.59,5.08,5.16,.217,bronze);
    for(const [l,r,s,t,c] of [[.18,1.32,1.14,2.22,oxide],[1.68,2.24,.94,1.55,grey],[2.28,3.48,.88,1.36,zinc],[3.52,4.55,.88,1.36,grey]])
      box(l,r,s,t,.065,c);
  }
}
