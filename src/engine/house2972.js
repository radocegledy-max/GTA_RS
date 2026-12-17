// The two clipped gables are on adjacent street fronts of the same house.
// Measurements are in metres along the original survey edges, from sidewalk
// level. Keep the two small jogs in plan (edges 2 and 5) at the roof too.
const pink = [.72, .222, .31];
const cream = [1, .926, .77];
const bronze = [.181, .088, .048];
const oxide = [.39, .108, .049];
const dark = [.065, .038, .032];
const white = 'trimWhite';
const plaster = 'plasterClean';
const up = [0, 1, 0];
const down = [0, -1, 0];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const sub = (a, b) => a.map((v, i) => v-b[i]);
const norm = a => Math.hypot(...a);
const unit = a => a.map(v => v/norm(a));
const offset = (a, dir, d) => a.map((v,i) => v+d*dir[i]);

export function buildHouse2972(b, builder, roofKey, roofRgb) {
  const yStreet = b.yg + .14;
  const h = 5;
  // Draw at the surveyed size. Apply edits as one vertical transformation
  // so even very short custom eaves cannot invert a lintel or gable.
  if(b.h!==5){
    const original=builder;
    const move=([x,y,z])=>[x,y>yStreet?yStreet+(y-yStreet)*b.h/5:y,z];
    builder={
      addTri(k,a,c,d,...args){original.addTri(k,move(a),move(c),move(d),...args)},
      addQuad(k,a,c,d,e,...args){original.addQuad(k,move(a),move(c),move(d),move(e),...args)}
    };
  }
  const cap = h + 1.27;
  const pts = b.p;
  const edges = pts.map(([x, z], i) => {
    const [x1, z1] = pts[(i+1) % pts.length];
    const len = Math.hypot(x1-x, z1-z);
    const t = [(x1-x)/len, 0, (z1-z)/len];
    const n = cross(t, up);
    const at = (u, y, d=0) => [x+t[0]*u+n[0]*d, yStreet+y, z+t[2]*u+n[2]*d];
    return {len, t, n, at};
  });

  // One plaster texture for all painted components, including the metalwork.
  function quad(material, a, b, c, d, normal, rgb, repeat=2.7) {
    const u = norm(sub(b,a))/repeat, v = norm(sub(d,a))/repeat;
    builder.addQuad(material,a,b,c,d,[0,0],[u,0],[u,v],[0,v],normal,rgb,true);
  }

  // Rounded profiles for the rolled tile caps, rainwater fittings and collars.
  function tube(a, b, radius, rgb, sides=8) {
    const axis = unit(sub(b,a));
    const u = unit(cross(axis, Math.abs(axis[1]) > .95 ? [1,0,0] : up));
    const v = cross(axis,u);
    const radial = i => {
      const angle = 2*Math.PI*i/sides;
      return u.map((x,j)=>Math.cos(angle)*x+Math.sin(angle)*v[j]);
    };
    for (let i=0; i<sides; i++) {
      const point = (p,k) => offset(p,radial(k),radius);
      quad(plaster,point(a,i),point(b,i),point(b,i+1),point(a,i+1),radial(i+.5),rgb);
    }
  }

  // edge, window centre, width, fraction of roller blind lowered
  const windows = {
    1:[2.38,1.98,.08], 3:[3.43,1.80,.46], 4:[1.40,1.83,.43],
    6:[2.47,2.08,.98], 8:[1.07,1.65,0]
  };
  const gables = {1:2.44,6:2.48};
  const half = 2.44, topHalf = 1.12;
  const sill = 1.79, lintel = 3.80;
  const belt = 4.29;
  const topSill = 4.91, topLintel = 5.85;

  edges.forEach(({len,at,n,t},i) => {
    // All bays have a real hole in the masonry. Negative depths are recesses.
    function panel(l,r,bottom,top,d,colour,mat=plaster) {
      if (r-l < .001 || top-bottom < .001) return;
      quad(mat,at(l,bottom,d),at(r,bottom,d),at(r,top,d),at(l,top,d),n,colour);
    }
    function box(l,r,bottom,top,back,front,colour,mat=plaster) {
      panel(l,r,bottom,top,front,colour,mat);
      if (back > 0 || front < 0) {
        quad(mat,at(l,bottom,back),at(r,bottom,back),at(r,top,back),at(l,top,back),n.map(v=>-v),colour);
      }
      for (const x of [l,r]) {
        quad(mat,at(x,bottom,back),at(x,bottom,front),at(x,top,front),at(x,top,back),
          x===l ? t.map(k=>-k) : t,colour);
      }
      for (const y of [bottom,top]) {
        quad(mat,at(l,y,back),at(r,y,back),at(r,y,front),at(l,y,front),y===bottom?down:up,colour);
      }
    }

    function casement(mid,w,bottom,top,blind,attic=false) {
      const left = mid-w/2, right = mid+w/2;
      const frame = attic ? .061 : .078;
      const pitch = (w-frame)/3;
      const front = -.125;
      // Cream-lined reveals and deep stone drips.
      for (const x of [left,right]) {
        const d = x===left ? -1 : 1;
        box(Math.min(x,x+d*.135),Math.max(x,x+d*.135),bottom,top,-.21,.035,cream);
      }
      box(left-.16,right+.16,top,top+.085,-.21,.088,cream);
      box(left-.15,right+.15,bottom-.092,bottom,-.21,.155,null,white);
      box(left-.13,right+.13,bottom-.12,bottom-.092,0,.088,bronze);
      // Bronze bedding, white sash rails, and a separate sheet of glass per
      // light. The pane texture uses only the interior of its original frame.
      panel(left,right,bottom,top,-.208,dark);
      for (let j=0; j<4; j++) {
        const x = left+j*pitch;
        box(x,x+frame,bottom,top,-.20,front,null,white);
      }
      const rails = attic ? [bottom,top-frame] : [bottom,top-.69,top-frame];
      for (const y of rails) {
        box(left+frame,right-frame,y,y+frame,-.20,front+.004,null,white);
      }
      for (let j=0; j<3; j++) {
        const l = left+j*pitch+frame, r = l+pitch-frame;
        const u = j===1 ? .55 : .098;
        for (let k=1; k<rails.length; k++) {
          const y = rails[k-1]+frame, z = rails[k];
          const v = attic ? .26 : .11+(y-bottom)*.38;
          const v2 = attic ? .79 : .11+(z-bottom)*.38;
          builder.addQuad('winGlassModern',at(l,y,-.177),at(r,y,-.177),at(r,z,-.177),at(l,z,-.177),
            [u,v],[u+.348,v],[u+.348,v2],[u,v2],n);
        }
      }
      if (!blind) return;
      box(left-.12,right+.12,top-.015,top+.09,.08,.157,bronze);
      for (const x of [left,right]) box(x-.022,x+.022,bottom,top,-.12,.048,bronze);
      const count = Math.round(blind*(top-bottom)/.054);
      const edge = top-count*.054;
      panel(left,right,edge,top,-.064,[.44,.39,.357]);
      for (let k=0; k<count; k++) {
        const y = top-.054*k;
        quad(plaster,at(left,y-.05,-.036),at(right,y-.05,-.036),at(right,y,-.055),at(left,y,-.055),
          n,[.93,.843,.771]);
      }
      box(left,right,edge-.025,edge+.028,-.071,-.025,[.68,.584,.515]);
    }

    // The small covered return next to the second gable is shaded in
    // the scans. Infer a recessed door and landing under the visible canopy.
    const bayEnd = i===6 ? 4.94 : len;
    panel(0,len,b.y0-yStreet-2.5,.67,0,null,'plinthArch');
    panel(0,bayEnd,.67,sill,0,cream);
    box(0,len,.65,.705,0,.036,[.655,.574,.509]);
    box(0,bayEnd,sill-.08,sill-.026,0,.048,bronze);
    const bay = windows[i];
    if (bay) {
      const [x,w,blind] = bay;
      panel(0,x-w/2,sill,lintel,0,pink);
      panel(x+w/2,bayEnd,sill,lintel,0,pink);
      casement(x,w,sill,lintel,blind);
    } else {
      panel(0,len,sill,lintel,0,pink);
    }
    if (len>.8) {
      for (const x of [0,bayEnd-.19]) box(x,x+.19,sill,lintel,0,.025,cream);
    }
    if (i===6) {
      const l = 5.34, r = 6.59;
      panel(bayEnd,l,.67,lintel,0,cream);
      panel(r,len,.67,lintel,0,cream);
      panel(l,r,3.39,lintel,0,cream);
      box(l-.08,l,.67,3.39,-.235,.035,bronze);
      box(r,r+.08,.67,3.39,-.235,.035,bronze);
      box(l-.08,r+.08,3.39,3.49,-.235,.045,bronze);
      panel(l,r,.67,3.39,-.23,dark);
      for (let k=0;k<8;k++) {
        const x = l+(r-l)*k/8;
        box(x,x+.151,.69,2.88,-.23,-.19,bronze);
      }
      builder.addQuad('winGlassModern',at(l,2.90,-.19),at(r,2.90,-.19),at(r,3.39,-.19),
        at(l,3.39,-.19),[.1,.42],[.44,.42],[.44,.64],[.1,.64],n);
      box(l,r,2.85,2.92,-.23,-.15,bronze);
      box(l+.58,l+.65,2.91,3.39,-.22,-.15,bronze);
      box(l+.09,l+.14,1.58,1.83,-.2,-.12,[.47,.31,.16]);
      tube(at(l+.115,1.75,-.10),at(l+.29,1.75,-.10),.018,[.78,.53,.27]);
      for (let k=0;k<4;k++) {
        const y=.70-.173*k;
        box(l-.19,r+.19,y-.18,y,k===0?-.24:0,.51+.288*k,null,'plinthArch');
      }
      const canopy = (x,z) => at(x,4.07-z*.32,z);
      const a=canopy(bayEnd,0), c=canopy(len,1.15);
      const side=canopy(bayEnd,1.15), back=canopy(len,0);
      quad(roofKey,side,c,back,a,up,roofRgb,3.2);
      const base = p=>offset(p,down,.093);
      quad('roofSoffit',base(side),base(c),base(back),base(a),down);
      quad(plaster,side,c,base(c),base(side),n,bronze);
      quad(plaster,a,side,base(side),base(a),t.map(v=>-v),bronze);
      quad(plaster,c,back,base(back),base(c),t,bronze);
      for (const x of [l-.17,r+.17]) {
        tube(at(x,3.06,0),at(x,3.67,.96),.038,bronze);
      }
    }
    panel(0,len,lintel,belt,0,cream);
    box(0,len,belt-.072,belt,0,.061,null,white);

    const g = gables[i];
    if (g) {
      const end = g+half;
      const left = g-topHalf, right = g+topHalf;
      const low = at(0,h), high = at(end,h);
      panel(0,len,belt,topSill,0,pink);
      panel(0,left,topSill,h,0,pink);
      panel(right,len,topSill,h,0,pink);
      panel(left,g-.98,topSill,h,0,pink);
      panel(g+.98,right,topSill,h,0,pink);
      // The window continues above the eave. Split that centre strip at
      // the opening too, leaving the two tapered cheeks on either side.
      panel(left,g-.98,h,topLintel,0,pink);
      panel(g+.98,right,h,topLintel,0,pink);
      panel(left,right,topLintel,cap,0,pink);
      for (const [x,foot] of [[left,low],[right,high]]) {
        builder.addTri(plaster,foot,at(x,h),at(x,cap),[0,0],[.5,0],[.5,.5],n,pink);
      }
      casement(g,1.96,topSill,topLintel,0,true);
      for (const sign of [-1,1]) {
        const x = g+sign*half, endX = g+sign*topHalf;
        box(Math.min(x,x-sign*.184),Math.max(x,x-sign*.184),belt,h-.045,0,.044,cream);
        quad(plaster,at(x,h-.045,.044),at(endX,cap-.045,.044),at(endX,cap-.28,.044),at(x,h-.28,.044),n,cream);
      }
      box(left,right,cap-.28,cap-.045,0,.044,cream);
      panel(end,len,belt,h-.04,.014,cream);
    } else {
      panel(0,len,belt,h,0,cream);
    }

    if ([3,4,8].includes(i)) {
      const x = i===4 ? .11 : len-.12;
      tube(at(x,.09,.102),at(x,h-.56,.102),.058,bronze,10);
      tube(at(x,h-.57,.102),at(x,h-.24,.355),.059,bronze,10);
      tube(at(x,h-.24,.355),at(x,h-.10,.355),.06,bronze,10);
      for (const y of [.35,1.57,2.97,h-.68]) {
        tube(at(x,y,.102),at(x,y+.045,.102),.071,dark,10);
        box(x-.018,x+.018,y,y+.045,0,.085,bronze);
      }
    }
    if (i===4) {
      // The masonry stack behind the side hip.
      box(2.84,3.35,h,8.86,-2.61,-2.13,oxide);
      box(2.77,3.42,8.86,8.96,-2.68,-2.06,bronze);
      box(2.83,3.36,8.96,9.05,-2.62,-2.12,dark);
    }
  });

  // Ridge intersections in the local house plan. P and S are the short
  // cross ridges behind the clipped street gables, J is the central junction.
  // 211 returns along 7.2 m of the main ridge, 75th percentile 8.55 m.
  // The clipped ends rise to the main ridge, not to the full wall height.
  const peak = (x,z,rise=3.55) => edges[0].at(edges[0].len-z,h+rise,-x);
  const P = peak(2.85,3.54,2.7), Q = peak(3.55,5.50), J = peak(3.55,8.25);
  const S = peak(8.43,8.25,2.85), T = peak(3.55,11.38);
  const valley = peak(6.34,.93,.34);
  const e = edges.map(({at}) => at(0,h));
  const overhang = .355;
  const lip = edges.map(({n},i) => {
    const prev = edges[(i+edges.length-1)%edges.length].n;
    const miter = n.map((k,j)=>(k+prev[j])/(1+dot(n,prev)));
    return offset(offset(e[i],miter,overhang),down,.116);
  });

  function tile(a,b,c) {
    // Orthogonal basis in the actual pitch plane: one repeat per 3.2 m
    // both up the pitch and along the course, including on the half hips.
    let normal = unit(cross(sub(b,a),sub(c,a)));
    if (normal[1]<0) normal = normal.map(v=>-v);
    const u = Math.abs(normal[1])>.999999 ? edges[1].t : unit(cross(up,normal));
    const v = cross(normal,u);
    const uv = p => [dot(sub(p,e[1]),u)/3.2, dot(sub(p,e[1]),v)/3.2];
    builder.addTri(roofKey,a,b,c,uv(a),uv(b),uv(c),up,roofRgb,true);
  }

  edges.forEach(({at,n},i) => {
    const j = (i+1)%edges.length;
    const inside = [e[i]], outside = [lip[i]];
    const g = gables[i];
    if (g) {
      for (const [u,y] of [[g-topHalf,cap],[g+topHalf,cap],[g+half,h]]) {
        inside.push(at(u,y));
        outside.push(at(u,y-.116,overhang));
      }
    }
    inside.push(e[j]);
    outside.push(lip[j]);
    for (let k=1; k<inside.length; k++) {
      const a=inside[k-1], c=outside[k], d=outside[k-1];
      const next = inside[k];
      tile(a,next,c);
      tile(a,c,d);
      const under = p => offset(p,down,.122);
      quad('roofSoffit',under(a),under(next),under(c),under(d),down);
      quad(plaster,d,c,under(c),under(d),n,bronze);
      const gutter = p => offset(under(p),n,.028);
      if (a[1]===next[1] && a[1]===e[0][1]) {
        tube(gutter(d),gutter(c),.073,bronze);
        tube(offset(gutter(d),up,.054),offset(gutter(c),up,.054),.027,dark);
      } else {
        tube(d,c,.042,oxide);
      }
      if (g) tile(a,next,i===1 ? P : S);
    }
    if (g) {
      for (const top of inside.slice(1,3)) tube(top,i===1 ? P : S,.061,oxide);
    }
  });

  for (const tri of [
    [e[0],e[1],P], [e[0],P,Q], [e[0],Q,J], [e[0],J,T],
    [e[2],e[3],P], [e[3],valley,P], [valley,Q,P],
    [e[3],e[4],valley], [e[4],Q,valley], [e[4],e[5],Q],
    [e[5],e[6],S], [e[5],S,Q], [S,J,Q], [e[7],e[8],S],
    [e[8],J,S], [e[8],T,J], [e[8],e[9],T], [e[9],e[0],T]
  ]) tile(...tri);

  for (const [a,b] of [
    [e[0],T],[e[1],P],[P,Q],[e[4],Q],[Q,J],[J,T],
    [J,S],[e[7],S],[e[9],T]
  ]) tube(a,b,.074,oxide,10);
}
