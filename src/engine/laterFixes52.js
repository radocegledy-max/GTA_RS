// Buildings whose later correction agrees with the 2024 airborne surface
// model (DMP 1.0) better than the earlier profile. scripts in SCANS.md
// "Návrat zameraných budov v52" describe the comparison.
// id -> [category, wall height, roof form, roofing, wall finish, rise, ridge]
import later from '../data/later-fixes52.json' with {type:'json'};

export function prepareLaterFixes52(models){
  for(const b of models){
    const fix=later[b.i];
    if(!fix||b.west||b.partOf)continue;
    const [c,h,m,r,w,rise,ridge]=fix;
    b.c=c;b.h=h;
    if(r)b.r=r;
    if(w)b.w=w;
    if(m==='flat'){b.rf={m:'flat'};delete b.rise;delete b.surveyRidge;}
    else{
      b.rf={m,e:b.rf?.e??b.p};
      if(rise)b.rise=rise;else delete b.rise;
      if(ridge)b.surveyRidge=ridge;else delete b.surveyRidge;
    }
    b.calibrated=false;
    b.estimate={source:'aerial',h};
    b.laterFix52=true;
  }
}
