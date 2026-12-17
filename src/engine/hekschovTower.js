import * as THREE from 'three';

// The local origin is the centre of the turret. SRF1 returns constrain the
// envelope (balcony, cornice, drum and spire). The smaller trim and ironwork
// are modelled details. All heights use the Hekschov corner's DEM datum.
export function createHekschovTower(palette) {
  const root = new THREE.Group();
  root.name = 'HekschovTower';
  const face = new THREE.Group();
  face.rotation.y = -Math.PI / 4;
  root.add(face);

  const mesh = (parent, material, geometry, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, palette[material]);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const block = (p, mat, x, y, z, w, h, depth) =>
    mesh(p, mat, new THREE.BoxGeometry(w, h, depth), x, y, z);
  const turned = (p, mat, points, segments = 48) =>
    mesh(p, mat, new THREE.LatheGeometry(points.map(([r,y]) => new THREE.Vector2(r,y)), segments));
  const stone = (mat, radius, bottom, top) =>
    mesh(face, mat, new THREE.CylinderGeometry(radius, radius, top-bottom, 48), 0, (bottom+top)/2);
  const radial = (angle, distance = 0) => {
    const g = new THREE.Group();
    g.rotation.y = angle;
    g.position.set(distance * Math.sin(angle), 0, distance * Math.cos(angle));
    face.add(g);
    return g;
  };
  const tube = (p, mat, points, r, segments = 12) => {
    const path = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v)));
    return mesh(p, mat, new THREE.TubeGeometry(path, segments, r, 5, false));
  };
  const arc = (p, mat, r, y, halfAngle, gauge) =>
    tube(p,mat,Array.from({length:25}, (_,i) => {
      const a = halfAngle * (i/12 - 1);
      return [r*Math.sin(a),y,r*Math.cos(a)];
    }), gauge, 48);

  // The door recess is part of the footprint. Its lintel, reveals and
  // threshold meet the curved wall without an opaque cylinder behind glass.
  function wall(mat, radius, bottom, top, opening, recess) {
    const s = new THREE.Shape();
    const angle = Math.asin(opening/radius);
    s.moveTo(opening, -recess);
    s.lineTo(opening, -Math.sqrt(radius*radius-opening*opening));
    s.absarc(0,0,radius,angle-Math.PI/2,1.5*Math.PI-angle,false);
    s.lineTo(-opening,-recess);
    s.closePath();
    const geom = new THREE.ExtrudeGeometry(s, {depth:top-bottom,bevelEnabled:false,curveSegments:26});
    geom.rotateX(-Math.PI/2);
    mesh(face,mat,geom,0,bottom);
  }

  function doors(y, h, halfWidth, z, frame, trim) {
    const width = 2*halfWidth;
    const lintel = y+h;
    block(face,frame,0,y+h/2,z,width,h,.085);
    const split = lintel-.77;
    const sill = y+.46;
    for (const sign of [-1,1]) {
      const x = sign*halfWidth/2;
      block(face,'glass',x,(sill+split)/2,z+.045,halfWidth-.115,split-sill-.12,.04);
      block(face,'glass',x,(split+lintel)/2,z+.045,halfWidth-.115,.56,.04);
      block(face,frame,x,y+.235,z+.055,halfWidth-.17,.29,.052);
      block(face,'bronze',sign*.075,y+1.13,z+.095,.034,.38,.055);
      block(face,trim,sign*(halfWidth+.025),y+h/2,z+.126,.12,h+.06,.31);
    }
    block(face,trim,0,lintel+.05,z+.13,width+.26,.16,.34);
    block(face,'shadow',0,lintel+.14,z+.15,width+.38,.065,.37);
    block(face,trim,0,lintel+.21,z+.18,width+.42,.09,.43);
    block(face,'bronze',0,y+.016,z+.12,width,.032,.31);
  }

  wall('base',1.64,-1.25,.78,.79,1.13);
  wall('cream',1.59,.78,3.83,.79,1.13);
  stone('cream',1.59,3.83,4.78);
  block(face,'base',0,.08,1.59,1.84,.23,1.05);
  block(face,'chalk',0,.22,1.5,1.75,.11,.86);
  doors(.275,3.5,.715,1.18,'oak','chalk');

  // Curved masonry courses and a pair of rusticated side piers.
  for (const sign of [-1,1]) {
    const pier = radial(sign*.762,1.52);
    block(pier,'shadow',0,2.77,0,.39,3.98,.2);
    for (let row=0; row<8; row++) {
      block(pier,'cream',0,1.02+row*.485,.065,.37,.45,.21);
    }
    block(pier,'chalk',0,.795,.035,.43,.115,.31);
  }
  turned(face,'shadow',[[1.58,4.26],[1.68,4.31],[1.68,4.42],[1.58,4.47]]);
  turned(face,'cream',[[1.58,4.43],[1.7,4.52],[1.74,4.63],[1.84,4.78]]);

  // Iron brackets are radial. Each supporting scroll terminates under the
  // slab. The balcony and railing extend into the two facade returns only.
  for (const angle of [-1.34,-.67,.67,1.34]) {
    const bracket = radial(angle);
    block(bracket,'iron',0,4.24,1.62,.105,.95,.18);
    block(bracket,'iron',0,4.73,2.02,.105,.08,.92);
    tube(bracket,'iron',[[0,3.86,1.61],[0,4.12,1.86],[0,4.47,2.25],[0,4.73,2.43]],.047);
    tube(bracket,'iron',[[0,4.2,1.95],[0,4.41,1.79],[0,4.63,1.92],
      [0,4.56,2.09],[0,4.43,2.04],[0,4.46,1.97]],.026);
  }
  const span = 1.80;
  function balconySlab(material, radius, bottom, top) {
    const s = new THREE.Shape();
    s.absarc(0,0,radius,-Math.PI/2-span,-Math.PI/2+span,false);
    s.closePath();
    const slab = new THREE.ExtrudeGeometry(s,{depth:top-bottom,bevelEnabled:false,curveSegments:36});
    slab.rotateX(-Math.PI/2);
    mesh(face,material,slab,0,bottom);
  }
  balconySlab('shadow',2.45,4.77,4.87);
  balconySlab('chalk',2.55,4.87,5.01);
  balconySlab('bronze',2.56,5.01,5.045);
  const railR = 2.46;
  for (const [y,r] of [[5.17,.029],[5.91,.023],[6.095,.043]]) arc(face,'iron',railR,y,span,r);
  const bays = 18;
  for (let i=0; i<=bays; i++) {
    const angle = -span + 2*span*i/bays;
    const post = radial(angle,railR);
    const heavy = i%3===0;
    const size = heavy ? .047 : .028;
    block(post,'iron',0,5.57,0,size,1.1,size);
    if (heavy) {
      block(post,'iron',0,5.115,0,.086,.16,.086);
      mesh(post,'bronze',new THREE.SphereGeometry(.055,8,6),0,6.14,0);
    }
    if (i===bays) break;
    const panel = radial(angle+span/bays,railR-.01);
    for (const sign of [-1,1]) {
      const scroll = [[.025,5.17],[.04,5.34],[.17,5.59],[.17,5.78],
        [.086,5.82],[.052,5.73],[.114,5.715]];
      tube(panel,'iron',scroll.map(([x,y])=>[x*sign,y,0]),.015);
    }
    block(panel,'iron',0,5.54,0,.022,.75,.022);
    mesh(panel,'iron',new THREE.TorusGeometry(.085,.014,5,12),0,6.0,0);
  }

  wall('yellow',1.56,5.03,8.94,.72,1.14);
  stone('yellow',1.56,8.94,10.58);
  doors(5.05,3.82,.645,1.195,'frame','chalk');
  for (const sign of [-1,1]) {
    const p = radial(sign*.73,1.54);
    block(p,'chalk',0,5.38,0,.36,.67,.22);
    turned(p,'chalk',[[.21,5.66],[.21,5.77],[.165,5.82],[.175,5.89],[.145,5.96],
      [.119,9.42],[.153,9.47],[.16,9.57],[.206,9.67],[.21,9.74]],18);
    block(p,'chalk',0,9.79,0,.45,.14,.45);
    for (const x of [-.105,.105]) {
      mesh(p,'cream',new THREE.TorusGeometry(.073,.021,5,12),x,9.63,.151);
    }
  }
  // Segmental hood in the same style as the adjoining square facade.
  for (const [offset, radius] of [[0,.057],[.078,.035]]) {
    tube(face,'chalk',Array.from({length:13},(_,i) => {
      const x = (i-6)*.14;
      return [x,9.135+offset+.303*(1-(x/.84)**2),1.585];
    }),radius,20);
  }

  turned(face,'cream',[[1.55,9.76],[1.69,9.83],[1.69,9.99],[1.77,10.10],
    [1.77,10.21],[1.72,10.26],[1.72,10.54],[1.92,10.72],[2.015,10.81],
    [2.015,10.96],[2.10,11.02],[2.10,11.16],[1.47,11.24]]);
  for(let i=-9;i<=9;i++) {
    const tooth=radial(i*.176,1.82);
    block(tooth,'chalk',0,10.57,0,.15,.23,.27);
  }
  turned(face,'shadow',[[1.755,10.19],[1.786,10.20],[1.786,10.24],[1.72,10.27]]);
  stone('yellow',1.455,11.18,14.18);
  turned(face,'chalk',[[1.44,11.35],[1.57,11.41],[1.57,11.49],[1.45,11.54]]);
  for (const sign of [-1,1]) {
    const p = radial(sign*.78,1.415);
    block(p,'cream',0,12.79,0,.23,2.58,.22);
    block(p,'chalk',0,13.87,0,.30,.15,.27);
  }
  const oculusY = 12.69;
  mesh(face,'glass',new THREE.CircleGeometry(.50,32),0,oculusY,1.48);
  for(const [mat,r,section,z] of [['chalk',.554,.107,1.442],['bronze',.467,.031,1.495],['cream',.65,.026,1.43]]) {
    mesh(face,mat,new THREE.TorusGeometry(r,section,8,36),0,oculusY,z);
  }
  block(face,'frame',0,oculusY,1.508,.046,.908,.045);
  block(face,'frame',0,oculusY,1.508,.908,.046,.045);
  turned(face,'cream',[[1.45,13.91],[1.56,14.02],[1.61,14.08],[1.61,14.21],[1.48,14.26]]);

  // Standing seams follow the same radial profile as the sheet metal.
  // Cross-sections narrow above the drum, bulge at 16 m and taper to a finial.
  const profile = [[1.50,14.21],[1.51,14.32],[1.23,14.47],[.96,14.68],
    [.86,14.92],[.91,15.22],[1.04,15.55],[1.105,15.96],[1.08,16.29],
    [.95,16.63],[.76,16.91],[.53,17.19],[.32,17.46],[.18,17.72],[.108,18.05]];
  turned(face,'dome',profile);
  for (let i=0;i<16;i++) {
    const a=2*Math.PI*i/16;
    tube(face,'dome',profile.map(([r,y]) => [r*Math.sin(a),y,r*Math.cos(a)]),.024,25);
  }
  turned(face,'bronze',[[.103,17.99],[.175,18.05],[.175,18.13],[.072,18.21],[.04,20.45],[.012,20.55]],16);
  mesh(face,'gold',new THREE.SphereGeometry(.165,16,10),0,18.37,0);
  return root;
}
