// ==================== CUSTOM ZERO-DEPENDENCY 3D WEBGL ENGINE ====================
// Handcrafted for GTA: Rimavská Sobota Edition — 60 FPS textured 3D city, dynamic headlights,
// time-of-day sky dome, animated water shader, multi-part 3D classic cars & dynamic GIS layers.

// ---- Minimal Fast Mat4 Math ----
const Mat4 = {
  create() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  },
  perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  },
  lookAt(out, eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  },
  multiply(out, a, b) {
    const o = out === a || out === b ? new Float32Array(16) : out;
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    if (o !== out) out.set(o);
    return out;
  },
  fromTransform(out, x, y, z, yaw, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1) {
    const cy = Math.cos(yaw), syaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    // R = Ry(yaw) * Rx(pitch) * Rz(roll)
    out[0] = (cy * cr + syaw * sp * sr) * sx;
    out[1] = (cp * sr) * sx;
    out[2] = (-syaw * cr + cy * sp * sr) * sx;
    out[3] = 0;

    out[4] = (-cy * sr + syaw * sp * cr) * sy;
    out[5] = (cp * cr) * sy;
    out[6] = (syaw * sr + cy * sp * cr) * sy;
    out[7] = 0;

    out[8] = (syaw * cp) * sz;
    out[9] = (-sp) * sz;
    out[10] = (cy * cp) * sz;
    out[11] = 0;

    out[12] = x;
    out[13] = y;
    out[14] = z;
    out[15] = 1;
    return out;
  },
};

// ---- Dynamic Mesh Builder (pos3, norm3, uv2, color3, ao1, spec1 = 13 floats / vertex) ----
class MeshBuilder {
  constructor() {
    this.data = [];
    this.count = 0;
  }

  vert(x, y, z, nx, ny, nz, u, v, r, g, b, ao = 1.0, spec = 0.08) {
    this.data.push(x, y, z, nx, ny, nz, u, v, r, g, b, ao, spec);
    this.count++;
  }

  quad(p0, p1, p2, p3, n, tileIdx, r = 1, g = 1, b = 1, aoBottom = 1.0, aoTop = 1.0, spec = 0.08, uRepeat = 1, vRepeat = 1) {
    const uv = tileUV(tileIdx);
    const u0 = uv.u0, u1 = uv.u0 + (uv.u1 - uv.u0) * Math.min(1, uRepeat);
    const v0 = uv.v0, v1 = uv.v0 + (uv.v1 - uv.v0) * Math.min(1, vRepeat);
    // Two triangles: p0-p1-p2, p0-p2-p3
    this.vert(p0[0], p0[1], p0[2], n[0], n[1], n[2], u0, v1, r, g, b, aoBottom, spec);
    this.vert(p1[0], p1[1], p1[2], n[0], n[1], n[2], u1, v1, r, g, b, aoBottom, spec);
    this.vert(p2[0], p2[1], p2[2], n[0], n[1], n[2], u1, v0, r, g, b, aoTop, spec);

    this.vert(p0[0], p0[1], p0[2], n[0], n[1], n[2], u0, v1, r, g, b, aoBottom, spec);
    this.vert(p2[0], p2[1], p2[2], n[0], n[1], n[2], u1, v0, r, g, b, aoTop, spec);
    this.vert(p3[0], p3[1], p3[2], n[0], n[1], n[2], u0, v0, r, g, b, aoTop, spec);
  }

  tri(p0, p1, p2, tileIdx, r = 1, g = 1, b = 1, ao = 1.0, spec = 0.08) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const uv = tileUV(tileIdx);
    this.vert(p0[0], p0[1], p0[2], nx, ny, nz, uv.u0, uv.v1, r, g, b, ao, spec);
    this.vert(p1[0], p1[1], p1[2], nx, ny, nz, uv.u1, uv.v1, r, g, b, ao, spec);
    this.vert(p2[0], p2[1], p2[2], nx, ny, nz, (uv.u0 + uv.u1) * 0.5, uv.v0, r, g, b, ao, spec);
  }

  // Oriented 3D box centered at (cx, cy_bottom, cz) with width w (X), height h (Y), depth d (Z)
  box(cx, yb, cz, w, h, d, sideTile, topTile, r = 1, g = 1, b = 1, aoB = 0.72, spec = 0.08, rotY = 0) {
    const hw = w * 0.5, hd = d * 0.5;
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const xf = (lx, ly, lz) => [cx + lx * cos + lz * sin, yb + ly, cz - lx * sin + lz * cos];
    const nf = (nx, ny, nz) => [nx * cos + nz * sin, ny, -nx * sin + nz * cos];

    // +Z front
    this.quad(xf(-hw, 0, hd), xf(hw, 0, hd), xf(hw, h, hd), xf(-hw, h, hd), nf(0, 0, 1), sideTile, r, g, b, aoB, 1.0, spec);
    // -Z back
    this.quad(xf(hw, 0, -hd), xf(-hw, 0, -hd), xf(-hw, h, -hd), xf(hw, h, -hd), nf(0, 0, -1), sideTile, r, g, b, aoB, 1.0, spec);
    // +X right
    this.quad(xf(hw, 0, hd), xf(hw, 0, -hd), xf(hw, h, -hd), xf(hw, h, hd), nf(1, 0, 0), sideTile, r, g, b, aoB, 1.0, spec);
    // -X left
    this.quad(xf(-hw, 0, -hd), xf(-hw, 0, hd), xf(-hw, h, hd), xf(-hw, h, -hd), nf(-1, 0, 0), sideTile, r, g, b, aoB, 1.0, spec);
    // +Y top
    this.quad(xf(-hw, h, hd), xf(hw, h, hd), xf(hw, h, -hd), xf(-hw, h, -hd), [0, 1, 0], topTile, r, g, b, 1.0, 1.0, spec);
  }

  // Sloped 3D pitched hip roof on top of box
  hipRoof(cx, yb, cz, w, d, ridgeH, roofTile, r = 1, g = 1, b = 1, rotY = 0) {
    const hw = w * 0.5 + 0.35, hd = d * 0.5 + 0.35;
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const xf = (lx, ly, lz) => [cx + lx * cos + lz * sin, yb + ly, cz - lx * sin + lz * cos];
    const ridgeX = w > d ? Math.max(0.2, (w - d) * 0.35) : 0;
    const ridgeZ = d >= w ? Math.max(0.2, (d - w) * 0.35) : 0;

    const fl = xf(-hw, 0, hd), fr = xf(hw, 0, hd), br = xf(hw, 0, -hd), bl = xf(-hw, 0, -hd);
    const r0 = xf(-ridgeX, ridgeH, ridgeZ);
    const r1 = xf(ridgeX, ridgeH, -ridgeZ);

    if (w > d) {
      const rl = xf(-ridgeX, ridgeH, 0), rr = xf(ridgeX, ridgeH, 0);
      this.quad(fl, fr, rr, rl, [0, 0.7, 0.7], roofTile, r, g, b, 0.92, 1.0, 0.05);
      this.quad(br, bl, rl, rr, [0, 0.7, -0.7], roofTile, r, g, b, 0.92, 1.0, 0.05);
      this.tri(fr, br, rr, roofTile, r, g, b, 0.95, 0.05);
      this.tri(bl, fl, rl, roofTile, r, g, b, 0.95, 0.05);
    } else {
      const rf = xf(0, ridgeH, ridgeZ), rb = xf(0, ridgeH, -ridgeZ);
      this.quad(fr, br, rb, rf, [0.7, 0.7, 0], roofTile, r, g, b, 0.92, 1.0, 0.05);
      this.quad(bl, fl, rf, rb, [-0.7, 0.7, 0], roofTile, r, g, b, 0.92, 1.0, 0.05);
      this.tri(fl, fr, rf, roofTile, r, g, b, 0.95, 0.05);
      this.tri(br, bl, rb, roofTile, r, g, b, 0.95, 0.05);
    }
  }

  // Pyramid spire (church towers & pine trees)
  pyramid(cx, yb, cz, w, d, h, tileIdx, r = 1, g = 1, b = 1) {
    const hw = w * 0.5, hd = d * 0.5;
    const apex = [cx, yb + h, cz];
    const p0 = [cx - hw, yb, cz + hd];
    const p1 = [cx + hw, yb, cz + hd];
    const p2 = [cx + hw, yb, cz - hd];
    const p3 = [cx - hw, yb, cz - hd];
    this.tri(p0, p1, apex, tileIdx, r, g, b, 0.92, 0.12);
    this.tri(p1, p2, apex, tileIdx, r, g, b, 0.92, 0.12);
    this.tri(p2, p3, apex, tileIdx, r, g, b, 0.92, 0.12);
    this.tri(p3, p0, apex, tileIdx, r, g, b, 0.92, 0.12);
  }

  // Cylinder / Octagonal column (for wheels, observatory dome, tree trunks, lamps)
  cylinder(cx, yb, cz, radiusTop, radiusBot, h, segs, tileIdx, r = 1, g = 1, b = 1, axis = 'y', spec = 0.15) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const nm = [Math.cos((a0 + a1) * 0.5), 0, Math.sin((a0 + a1) * 0.5)];
      if (axis === 'y') {
        const p0 = [cx + c0 * radiusBot, yb, cz + s0 * radiusBot];
        const p1 = [cx + c1 * radiusBot, yb, cz + s1 * radiusBot];
        const p2 = [cx + c1 * radiusTop, yb + h, cz + s1 * radiusTop];
        const p3 = [cx + c0 * radiusTop, yb + h, cz + s0 * radiusTop];
        this.quad(p1, p0, p3, p2, nm, tileIdx, r, g, b, 0.85, 1.0, spec);
        // Top cap facing +Y
        this.tri([cx, yb + h, cz], p2, p3, tileIdx, r, g, b, 1.0, spec);
      } else if (axis === 'x') {
        // Wheel along X axis centered at (cx, yb, cz)
        const hw = h * 0.5;
        const p0 = [cx - hw, yb + c0 * radiusBot, cz + s0 * radiusBot];
        const p1 = [cx - hw, yb + c1 * radiusBot, cz + s1 * radiusBot];
        const p2 = [cx + hw, yb + c1 * radiusBot, cz + s1 * radiusBot];
        const p3 = [cx + hw, yb + c0 * radiusBot, cz + s0 * radiusBot];
        const wnm = [0, Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5)];
        this.quad(p1, p0, p3, p2, wnm, tileIdx, r, g, b, 1.0, 1.0, spec);
        // Side caps (hubcaps) facing +X and -X
        this.tri([cx + hw, yb, cz], p2, p3, tileIdx, r * 1.15, g * 1.15, b * 1.15, 1.0, 0.45);
        this.tri([cx - hw, yb, cz], p0, p1, tileIdx, r * 1.15, g * 1.15, b * 1.15, 1.0, 0.45);
      }
    }
  }

  // Ribbon along polyline on terrain (roads, sidewalks, cycleways, railway)
  ribbon(pts, width, yOffset, tileIdx, r = 1, g = 1, b = 1, segLenTarget = 16, spec = 0.08) {
    const hw = width * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const totalLen = Math.hypot(x2 - x1, z2 - z1);
      if (totalLen < 0.1) continue;
      const steps = Math.max(1, Math.ceil(totalLen / segLenTarget));
      const dx = (x2 - x1) / totalLen;
      const dz = (z2 - z1) / totalLen;
      const px = -dz * hw;
      const pz = dx * hw;
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps;
        const t1 = (s + 1) / steps;
        const ax = x1 + (x2 - x1) * t0, az = z1 + (z2 - z1) * t0;
        const bx = x1 + (x2 - x1) * t1, bz = z1 + (z2 - z1) * t1;
        const p0 = [ax - px, getTerrainY(ax - px, az - pz) + yOffset, az - pz];
        const p1 = [ax + px, getTerrainY(ax + px, az + pz) + yOffset, az + pz];
        const p2 = [bx + px, getTerrainY(bx + px, bz + pz) + yOffset, bz + pz];
        const p3 = [bx - px, getTerrainY(bx - px, bz - pz) + yOffset, bz - pz];
        this.quad(p0, p1, p2, p3, [0, 1, 0], tileIdx, r, g, b, 1.0, 1.0, spec);
      }
    }
  }

  upload(gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.data), gl.STATIC_DRAW);
    return { buffer: buf, count: this.count };
  }
}

// ==================== 3D CITY GEOMETRY COMPILER ====================
function compileRimavskaSobotaMeshes(gl, buildings, trees) {
  // 1. TERRAIN MESH (DMR 5.0 contoured heightfield covering 3000m x 3200m)
  const terrainMB = new MeshBuilder();
  const minX = -1500, maxX = 1450, minZ = -1350, maxZ = 1800;
  const step = 46;
  const grassUV = tileUV(15);
  for (let x = minX; x < maxX; x += step) {
    for (let z = minZ; z < maxZ; z += step) {
      const x1 = x + step, z1 = z + step;
      const y00 = getTerrainY(x, z), y10 = getTerrainY(x1, z);
      const y11 = getTerrainY(x1, z1), y01 = getTerrainY(x, z1);
      // Slight elevation tint (greener valleys, warmer sunlit hillsides)
      const hAvg = (y00 + y10 + y11 + y01) * 0.25;
      const gTint = 0.92 + Math.min(0.18, hAvg * 0.008);
      const rTint = 0.88 + Math.min(0.22, hAvg * 0.01);
      const bTint = 0.86;
      const nx = (y00 - y10) / step, nz = (y00 - y01) / step;
      const nl = Math.hypot(nx, 1, nz);
      const n = [nx / nl, 1 / nl, nz / nl];
      terrainMB.quad(
        [x, y01, z1], [x1, y11, z1], [x1, y10, z], [x, y00, z],
        n, 15, rTint, gTint, bTint, 1.0, 1.0, 0.02
      );
    }
  }
  // Hlavné námestie cobblestone plaza
  {
    const y0 = getTerrainY(0, 0) + 0.14;
    for (let gx = -94; gx < 94; gx += 24) {
      for (let gz = -98; gz < 98; gz += 24) {
        terrainMB.quad(
          [gx, y0, gz + 24], [gx + 24, y0, gz + 24], [gx + 24, y0, gz], [gx, y0, gz],
          [0, 1, 0], 12, 0.96, 0.94, 0.9, 1.0, 1.0, 0.06
        );
      }
    }
    // Fountain in Hlavné námestie south of church
    terrainMB.cylinder(0, y0, 32, 6.2, 6.6, 1.1, 12, 22, 0.85, 0.84, 0.8, 'y', 0.25);
    terrainMB.cylinder(0, y0 + 0.9, 32, 5.2, 5.2, 0.15, 12, 20, 0.25, 0.72, 0.92, 'y', 0.8);
    terrainMB.cylinder(0, y0 + 1.0, 32, 0.8, 1.3, 2.8, 8, 22, 0.88, 0.86, 0.82, 'y', 0.25);
  }
  // Kurinec sandy beach & thermal pools!
  {
    const ky = getTerrainY(135, 1265) + 0.12;
    terrainMB.cylinder(135, ky, 1265, 232, 232, 0.08, 24, 17, 1.0, 0.97, 0.88, 'y', 0.04);
    // Thermal swimming pool complex north of Kurinec lake
    terrainMB.box(65, ky + 0.05, 1058, 42, 0.35, 24, 13, 13, 0.95, 0.95, 0.95);
    terrainMB.quad(
      [48, ky + 0.44, 1067], [82, ky + 0.44, 1067], [82, ky + 0.44, 1049], [48, ky + 0.44, 1049],
      [0, 1, 0], 20, 0.12, 0.76, 0.92, 1.0, 1.0, 0.85
    );
    // Wooden lake piers
    terrainMB.box(-10, ky + 0.4, 1185, 5.5, 0.35, 36, 22, 22, 0.62, 0.46, 0.32);
    terrainMB.box(135, ky + 0.4, 1125, 6.0, 0.35, 38, 22, 22, 0.62, 0.46, 0.32);
  }
  // Football stadium green pitch & Kaufland/Tesco parking lots
  {
    const fy = getTerrainY(-415, -360) + 0.16;
    terrainMB.quad(
      [-455, fy, -310], [-375, fy, -310], [-375, fy, -410], [-455, fy, -410],
      [0, 1, 0], 18, 1.0, 1.0, 1.0, 1.0, 1.0, 0.03
    );
    const py1 = getTerrainY(635, -75) + 0.14;
    terrainMB.quad([575, py1, -35], [695, py1, -35], [695, py1, -105], [575, py1, -105], [0, 1, 0], 19, 1, 1, 1);
    const py2 = getTerrainY(910, -50) + 0.14;
    terrainMB.quad([850, py2, -15], [965, py2, -15], [965, py2, -80], [850, py2, -80], [0, 1, 0], 19, 1, 1, 1);
  }

  // 2. OSM ROADS, ROUNDABOUTS, BRIDGES, RAILWAY & STREETLIGHTS
  const roadsMB = new MeshBuilder();
  for (const r of RS_ROADS) {
    // Sidewalks slightly wider underneath asphalt
    roadsMB.ribbon(r.pts, r.width + 4.4, 0.16, 13, 0.94, 0.94, 0.96, 18, 0.05);
    // Crisp asphalt surface
    roadsMB.ribbon(r.pts, r.width, 0.24, 11, 1.0, 1.0, 1.0, 14, 0.14);

    // Street lamps along lit avenues
    if (r.lamps) {
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        const count = Math.max(1, Math.floor(len / 56));
        const nx = -(z2 - z1) / (len || 1), nz = (x2 - x1) / (len || 1);
        const off = r.width * 0.5 + 1.5;
        for (let k = 1; k <= count; k++) {
          const t = k / (count + 1);
          const side = k % 2 === 0 ? 1 : -1;
          const lx = x1 + (x2 - x1) * t + nx * off * side;
          const lz = z1 + (z2 - z1) * t + nz * off * side;
          const ly = getTerrainY(lx, lz);
          // Pole
          roadsMB.box(lx, ly, lz, 0.26, 6.8, 0.26, 23, 23, 0.34, 0.37, 0.42, 0.85, 0.35);
          // Warm sodium lamp head (emissive tile 20!)
          roadsMB.box(lx - nx * 1.1 * side, ly + 6.6, lz - nz * 1.1 * side, 0.85, 0.32, 0.85, 20, 20, 1.0, 0.82, 0.45, 1.0, 0.1);
        }
      }
    }
  }

  // Roundabouts (Sobôtka & Rožňavská)
  for (const rb of RS_ROUNDABOUTS) {
    const ry = getTerrainY(rb.x, rb.z);
    const segs = 24;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [rb.x + Math.cos(a0) * rb.innerR, ry + 0.27, rb.z + Math.sin(a0) * rb.innerR];
      const p1 = [rb.x + Math.cos(a0) * rb.outerR, ry + 0.27, rb.z + Math.sin(a0) * rb.outerR];
      const p2 = [rb.x + Math.cos(a1) * rb.outerR, ry + 0.27, rb.z + Math.sin(a1) * rb.outerR];
      const p3 = [rb.x + Math.cos(a1) * rb.innerR, ry + 0.27, rb.z + Math.sin(a1) * rb.innerR];
      roadsMB.quad(p0, p1, p2, p3, [0, 1, 0], 11, 1, 1, 1, 1.0, 1.0, 0.14);
    }
    // Landscaped central island with tree & monument ring
    roadsMB.cylinder(rb.x, ry + 0.25, rb.z, rb.innerR, rb.innerR + 0.6, 0.65, 18, 15, 0.9, 1.0, 0.85, 'y', 0.04);
    roadsMB.box(rb.x, ry + 0.85, rb.z, 2.2, 4.5, 2.2, 22, 22, 0.85, 0.87, 0.9);
    roadsMB.box(rb.x, ry + 5.3, rb.z, 2.8, 0.5, 2.8, 20, 20, 0.98, 0.78, 0.32);
  }

  // Railway Line
  roadsMB.ribbon(RS_RAILWAY, 5.2, 0.26, 16, 1.0, 1.0, 1.0, 18, 0.18);

  // 3D Bridges over Rieka Rimava
  for (const br of RS_BRIDGES) {
    const by = getTerrainY(br.x, br.z) + 0.42;
    const isTruss = br.style === 'truss';
    // Deck
    roadsMB.box(br.x, by - 0.5, br.z, br.len, 0.72, br.wid, 22, isTruss ? 14 : 11, 1, 1, 1, 0.9, 0.15, br.angle);
    // Side parapets / steel trusses
    const cos = Math.cos(br.angle), sin = Math.sin(br.angle);
    for (const side of [-1, 1]) {
      const ox = Math.sin(br.angle) * (br.wid * 0.5 - 0.35) * side;
      const oz = Math.cos(br.angle) * (br.wid * 0.5 - 0.35) * side;
      if (isTruss) {
        // Distinctive RS-Poltár steel cycle bridge arch/truss
        roadsMB.box(br.x + ox, by + 0.2, br.z + oz, br.len, 2.6, 0.45, 22, 22, 0.2, 0.78, 0.72, 0.9, 0.35, br.angle);
        roadsMB.box(br.x + ox, by + 2.8, br.z + oz, br.len, 0.22, 0.55, 20, 20, 0.18, 0.95, 0.85, 1.0, 0.2, br.angle);
      } else {
        roadsMB.box(br.x + ox, by + 0.2, br.z + oz, br.len, 1.15, 0.55, 22, 22, 0.82, 0.84, 0.88, 0.9, 0.12, br.angle);
      }
    }
    // Concrete piers down to riverbed
    for (const dx of [-br.len * 0.35, br.len * 0.35]) {
      roadsMB.box(br.x + dx * cos, by - 3.5, br.z - dx * sin, 2.4, 3.2, br.wid * 0.85, 22, 22, 0.72, 0.74, 0.78, 0.7, 0.05, br.angle);
    }
  }

  // 3. ZBGIS / GKÚ 3D BUILDINGS & TREES
  const buildingsMB = new MeshBuilder();
  for (const b of buildings) {
    const y0 = getTerrainY(b.x, b.z) - 0.4; // Sink 0.4m into slope so zero floating on hills!
    const [tr, tg, tb] = b.tint || [1, 1, 1];
    const sideT = b.tile !== undefined ? b.tile : 0;
    const roofT = b.roofTile !== undefined ? b.roofTile : 8;

    if (b.type === 'church') {
      // Main nave
      buildingsMB.box(b.x, y0, b.z, b.w, b.h, b.d, sideT, roofT, tr, tg, tb, 0.65, 0.08, b.rot);
      buildingsMB.hipRoof(b.x, y0 + b.h, b.z, b.w, b.d, 5.5, roofT, 0.95, 0.95, 0.95, b.rot);
      // Iconic tall clock tower on south-front end
      const tw = b.w * 0.46;
      const tz = b.z + b.d * 0.34;
      const th = b.h + 15.5;
      buildingsMB.box(b.x, y0, tz, tw, th, tw, 4, 9, tr, tg, tb, 0.72, 0.1);
      // Stepped spire + golden cross
      buildingsMB.pyramid(b.x, y0 + th, tz, tw * 1.05, tw * 1.05, 13.5, 9, 0.85, 1.05, 0.98);
      buildingsMB.box(b.x, y0 + th + 13.2, tz, 0.45, 3.8, 0.45, 20, 20, 1.0, 0.86, 0.35);
      buildingsMB.box(b.x, y0 + th + 15.6, tz, 2.2, 0.42, 0.42, 20, 20, 1.0, 0.86, 0.35);
    } else if (b.type === 'panelak') {
      // Main 6-8 story block
      buildingsMB.box(b.x, y0, b.z, b.w, b.h, b.d, sideT, roofT, tr, tg, tb, 0.62, 0.07, b.rot);
      // Roof parapet trim
      buildingsMB.box(b.x, y0 + b.h, b.z, b.w + 0.5, 0.9, b.d + 0.5, 22, 10, 0.82, 0.84, 0.88, 0.9, 0.06, b.rot);
      // Elevator machine room (strojovňa výťahu) + vent box
      buildingsMB.box(b.x, y0 + b.h + 0.8, b.z, Math.min(8, b.w * 0.25), 3.1, Math.min(7, b.d * 0.45), 22, 10, 0.78, 0.8, 0.84);
      buildingsMB.box(b.x + b.w * 0.25, y0 + b.h + 0.8, b.z, 3.2, 1.8, 3.2, 22, 10, 0.7, 0.72, 0.76);
    } else if (b.type === 'arena') {
      // Zimný štadión — arched roof!
      buildingsMB.box(b.x, y0, b.z, b.w, b.h * 0.65, b.d, sideT, 10, tr, tg, tb, 0.68, 0.14);
      const archSegs = 6;
      const baseH = y0 + b.h * 0.65;
      for (let i = 0; i < archSegs; i++) {
        const t0 = i / archSegs, t1 = (i + 1) / archSegs;
        const z0 = b.z - b.d * 0.5 + t0 * b.d;
        const z1 = b.z - b.d * 0.5 + t1 * b.d;
        const h0 = Math.sin(t0 * Math.PI) * (b.h * 0.52);
        const h1 = Math.sin(t1 * Math.PI) * (b.h * 0.52);
        buildingsMB.quad(
          [b.x - b.w * 0.5, baseH + h0, z0], [b.x + b.w * 0.5, baseH + h0, z0],
          [b.x + b.w * 0.5, baseH + h1, z1], [b.x - b.w * 0.5, baseH + h1, z1],
          [0, 0.85, (t0 + t1 - 1) * 0.5], 9, 0.9, 0.96, 1.0, 0.95, 1.0, 0.28
        );
      }
    } else if (b.type === 'observatory') {
      buildingsMB.box(b.x, y0, b.z, b.w, b.h * 0.65, b.d, 5, 10, tr, tg, tb, 0.7, 0.12);
      buildingsMB.cylinder(b.x, y0 + b.h * 0.65, b.z, 6.5, 7.2, 5.5, 14, 23, 0.95, 0.97, 1.0, 'y', 0.38);
      buildingsMB.pyramid(b.x, y0 + b.h * 0.65 + 5.5, b.z, 12.2, 12.2, 4.2, 23, 0.95, 0.98, 1.0);
    } else if (b.type === 'gas_station') {
      // Benzinol canopy + columns + shop
      buildingsMB.box(b.x, y0 + 5.0, b.z, b.w, 1.4, b.d, 23, 10, 0.92, 0.22, 0.18, 1.0, 0.25);
      buildingsMB.box(b.x, y0 + 5.4, b.z + b.d * 0.51, b.w * 0.9, 0.6, 0.2, 20, 20, 1.0, 0.8, 0.22);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          buildingsMB.box(b.x + sx * (b.w * 0.36), y0, b.z + sz * (b.d * 0.32), 0.7, 5.1, 0.7, 23, 23, 0.9, 0.92, 0.95);
        }
      }
      buildingsMB.box(b.x, y0, b.z - b.d * 0.82, b.w * 0.65, 4.4, 8, 7, 10, 0.98, 0.96, 0.92);
    } else if (b.type === 'station') {
      buildingsMB.box(b.x, y0, b.z, b.w, b.h, b.d, sideT, roofT, tr, tg, tb, 0.68, 0.1);
      buildingsMB.hipRoof(b.x, y0 + b.h, b.z, b.w, b.d, 3.8, 8, 0.96, 0.94, 0.92);
      // Platform canopy along railway side
      buildingsMB.box(b.x, y0 + 4.4, b.z - b.d * 0.78, b.w * 1.15, 0.45, 7.5, 22, 9, 0.75, 0.8, 0.85);
    } else if (b.type === 'historic' || b.type === 'house') {
      buildingsMB.box(b.x, y0, b.z, b.w, b.h, b.d, sideT, roofT, tr, tg, tb, 0.68, 0.06, b.rot);
      const ridgeH = b.type === 'historic' ? 3.8 : 3.1;
      buildingsMB.hipRoof(b.x, y0 + b.h, b.z, b.w, b.d, ridgeH, roofT, 1.0, 0.98, 0.95, b.rot);
      // Chimney
      buildingsMB.box(b.x + b.w * 0.22, y0 + b.h + 1.0, b.z, 1.1, ridgeH + 0.8, 1.1, 22, 22, 0.65, 0.42, 0.35);
    } else {
      // Civic / Retail
      buildingsMB.box(b.x, y0, b.z, b.w, b.h, b.d, sideT, roofT, tr, tg, tb, 0.68, 0.12, b.rot);
      buildingsMB.box(b.x, y0 + b.h, b.z, b.w + 0.4, 0.8, b.d + 0.4, 22, 10, 0.85, 0.87, 0.9);
    }

    // Subtle GTA glowing neon cornice accent on major landmarks at night!
    if (b.neon) {
      const hex = b.neon.replace('#', '');
      const nr = parseInt(hex.slice(0, 2), 16) / 255;
      const ng = parseInt(hex.slice(2, 4), 16) / 255;
      const nb = parseInt(hex.slice(4, 6), 16) / 255;
      buildingsMB.box(b.x, y0 + b.h - 0.5, b.z + b.d * 0.52, b.w * 0.65, 0.65, 0.28, 20, 20, nr, ng, nb);
    }
  }

  // 3D Trees (trunks + sculpted octagonal multi-tier 3D crowns)
  for (const t of trees) {
    const ty = getTerrainY(t.x, t.z) - 0.2;
    const s = t.scale;
    buildingsMB.cylinder(t.x, ty, t.z, 0.28 * s, 0.44 * s, 3.4 * s, 6, 22, 0.38, 0.26, 0.18, 'y', 0.04);
    if (t.pine) {
      buildingsMB.pyramid(t.x, ty + 2.4 * s, t.z, 4.8 * s, 4.8 * s, 5.2 * s, 21, 0.62, 0.86, 0.68);
      buildingsMB.pyramid(t.x, ty + 5.0 * s, t.z, 3.6 * s, 3.6 * s, 4.4 * s, 21, 0.7, 0.94, 0.74);
    } else {
      // Sculpted 3-tier octagonal crown (organic silhouette, zero Minecraft boxes!)
      buildingsMB.cylinder(t.x, ty + 2.8 * s, t.z, 2.7 * s, 2.1 * s, 1.9 * s, 8, 21, 0.78, 0.95, 0.72, 'y', 0.04);
      buildingsMB.cylinder(t.x, ty + 4.6 * s, t.z, 2.2 * s, 2.7 * s, 1.9 * s, 8, 21, 0.88, 1.04, 0.78, 'y', 0.04);
      buildingsMB.cylinder(t.x, ty + 6.4 * s, t.z, 0.6 * s, 2.0 * s, 1.4 * s, 8, 21, 0.94, 1.08, 0.82, 'y', 0.04);
    }
  }

  // Rimavská kotlina — distant 3D Gemer hills framing the horizon!
  {
    const hillSegs = 40;
    const rIn = 1480, rOut = 1920;
    for (let i = 0; i < hillSegs; i++) {
      const a0 = (i / hillSegs) * Math.PI * 2;
      const a1 = ((i + 1) / hillSegs) * Math.PI * 2;
      const h0 = 55 + Math.sin(a0 * 5.0) * 32 + Math.cos(a0 * 3.0 + 1.2) * 28;
      const h1 = 55 + Math.sin(a1 * 5.0) * 32 + Math.cos(a1 * 3.0 + 1.2) * 28;
      const p0 = [Math.cos(a0) * rIn, -2, Math.sin(a0) * rIn + 150];
      const p1 = [Math.cos(a1) * rIn, -2, Math.sin(a1) * rIn + 150];
      const p2 = [Math.cos(a1) * rOut, h1, Math.sin(a1) * rOut + 150];
      const p3 = [Math.cos(a0) * rOut, h0, Math.sin(a0) * rOut + 150];
      const nx = -Math.cos((a0 + a1) * 0.5), nz = -Math.sin((a0 + a1) * 0.5);
      terrainMB.quad(p1, p0, p3, p2, [nx * 0.45, 0.89, nz * 0.45], 15, 0.72, 0.84, 0.74, 0.85, 1.0, 0.01);
    }
  }

  // 4. PROJEKTOVÉ DOKUMENTÁCIE — NOVÉ CYKLOTRASY LAYER (Toggleable!)
  const cycleMB = new MeshBuilder();
  for (const cw of RS_CYCLEWAYS) {
    cycleMB.ribbon(cw.pts, cw.width, 0.3, 14, 1.0, 1.0, 1.0, 14, 0.16);
    // Illuminated turquoise cycleway bollards every 65m
    for (let i = 0; i < cw.pts.length - 1; i++) {
      const [x1, z1] = cw.pts[i], [x2, z2] = cw.pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.max(1, Math.floor(len / 70));
      const nx = -(z2 - z1) / (len || 1), nz = (x2 - x1) / (len || 1);
      for (let k = 1; k <= n; k++) {
        const f = k / (n + 1);
        const bx = x1 + (x2 - x1) * f + nx * (cw.width * 0.5 + 0.7);
        const bz = z1 + (z2 - z1) * f + nz * (cw.width * 0.5 + 0.7);
        const by = getTerrainY(bx, bz);
        cycleMB.box(bx, by, bz, 0.22, 1.15, 0.22, 23, 23, 0.25, 0.3, 0.34);
        cycleMB.box(bx, by + 1.05, bz, 0.28, 0.25, 0.28, 20, 20, 0.18, 0.95, 0.82);
      }
    }
  }

  // 5. ÚGKK SR / ZBGIS CADASTRAL & DMR 5.0 ELEVATION GIS OVERLAY LAYER (Toggleable!)
  const gisMB = new MeshBuilder();
  const gridMin = -1200, gridMax = 1200, parcelStep = 100;
  for (let gx = gridMin; gx <= gridMax; gx += parcelStep) {
    const pts = [];
    for (let gz = -1100; gz <= 1500; gz += 100) pts.push([gx, gz]);
    gisMB.ribbon(pts, 0.55, 0.45, 20, 0.2, 0.88, 0.98, 50, 0.0);
  }
  for (let gz = -1100; gz <= 1500; gz += parcelStep) {
    const pts = [];
    for (let gx = gridMin; gx <= gridMax; gx += 100) pts.push([gx, gz]);
    gisMB.ribbon(pts, 0.55, 0.45, 20, 0.2, 0.88, 0.98, 50, 0.0);
  }
  // District boundary rings
  for (const d of RS_DISTRICTS) {
    const pts = [];
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([d.x + Math.cos(a) * d.r * 0.78, d.z + Math.sin(a) * d.r * 0.78]);
    }
    gisMB.ribbon(pts, 1.4, 0.52, 20, 0.98, 0.75, 0.25, 36, 0.0);
  }

  // 6. WATER MESH (Rieka Rimava + Vodná nádrž Kurinec)
  const waterData = [];
  const pushWaterQuad = (p0, p1, p2, p3) => {
    waterData.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
  };
  // River Rimava ribbon
  const riverHalfW = 14.5;
  for (let i = 0; i < RIMAVA_PATH.length - 1; i++) {
    const [x1, z1] = RIMAVA_PATH[i], [x2, z2] = RIMAVA_PATH[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1) || 1;
    const px = -((z2 - z1) / len) * riverHalfW;
    const pz = ((x2 - x1) / len) * riverHalfW;
    const y1 = getTerrainY(x1, z1) + 0.16;
    const y2 = getTerrainY(x2, z2) + 0.16;
    pushWaterQuad([x1 - px, y1, z1 - pz], [x1 + px, y1, z1 + pz], [x2 + px, y2, z2 + pz], [x2 - px, y2, z2 - pz]);
  }
  // Vodná nádrž Kurinec ellipse
  {
    const ky = getTerrainY(KURINEC_LAKE.cx, KURINEC_LAKE.cz) + 0.25;
    const segs = 32;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c = [KURINEC_LAKE.cx, ky, KURINEC_LAKE.cz];
      const p0 = [KURINEC_LAKE.cx + Math.cos(a0) * KURINEC_LAKE.rx, ky, KURINEC_LAKE.cz + Math.sin(a0) * KURINEC_LAKE.rz];
      const p1 = [KURINEC_LAKE.cx + Math.cos(a1) * KURINEC_LAKE.rx, ky, KURINEC_LAKE.cz + Math.sin(a1) * KURINEC_LAKE.rz];
      waterData.push(...c, ...p1, ...p0);
    }
  }
  const waterBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, waterBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(waterData), gl.STATIC_DRAW);

  return {
    terrain: terrainMB.upload(gl),
    roads: roadsMB.upload(gl),
    buildings: buildingsMB.upload(gl),
    cycleways: cycleMB.upload(gl),
    gisOverlay: gisMB.upload(gl),
    water: { buffer: waterBuf, count: waterData.length / 3 },
  };
}

// ==================== DETAILED MULTI-PART 3D CLASSIC VEHICLES ====================
function buildVehicleMeshes(gl) {
  const wheelMB = new MeshBuilder();
  wheelMB.cylinder(0, 0, 0, 0.34, 0.34, 0.24, 12, 23, 0.14, 0.15, 0.17, 'x', 0.12);
  wheelMB.cylinder(0, 0, 0, 0.19, 0.19, 0.26, 10, 23, 0.82, 0.85, 0.89, 'x', 0.82);
  const wheelMesh = wheelMB.upload(gl);

  const buildCarBody = (id, col, isVB = false) => {
    const mb = new MeshBuilder();
    const [r, g, b] = isVB ? [0.94, 0.74, 0.1] : col;
    const roofCol = isVB ? [0.97, 0.98, 1.0] : [r * 0.96, g * 0.96, b * 0.96];
    const glass = [0.14, 0.22, 0.32];
    const chrome = [0.88, 0.91, 0.96];
    const dark = [0.14, 0.15, 0.18];

    // Grounded contact shadow pad under vehicle chassis
    const shW = id === 'tatra603' ? 1.08 : 0.98;
    const shL = id === 'tatra603' ? 2.65 : (id === 'taz1203' ? 2.42 : 2.25);
    mb.quad(
      [-shW, 0.05, shL], [shW, 0.05, shL], [shW, 0.05, -shL], [-shW, 0.05, -shL],
      [0, 1, 0], 23, 0.05, 0.06, 0.08, 0.2, 0.2, 0.0
    );

    if (id === 'skoda120') {
      // ŠKODA 120 GLS (1980) — iconic boxy Czechoslovak wedge sedan, rear engine vents, black GLS mask!
      // Lower body chassis
      mb.box(0, 0.34, 0, 1.66, 0.48, 4.18, 23, 23, r, g, b, 0.72, 0.55);
      // Hood & rear engine deck (slight step)
      mb.box(0, 0.78, 1.38, 1.6, 0.12, 1.32, 23, 23, r, g, b, 0.9, 0.6);
      mb.box(0, 0.8, -1.42, 1.6, 0.14, 1.24, 23, 23, r, g, b, 0.9, 0.6);
      // Rear engine cooling louvers (signature Škoda 120!)
      mb.box(0, 0.94, -1.62, 1.18, 0.03, 0.34, 23, 23, 0.15, 0.16, 0.18, 0.8, 0.1);
      // Greenhouse cabin
      mb.box(0, 0.82, -0.04, 1.44, 0.54, 1.88, 23, 23, glass[0], glass[1], glass[2], 0.9, 0.92);
      // Roof panel
      mb.box(0, 1.34, -0.04, 1.48, 0.09, 1.78, 23, 23, roofCol[0], roofCol[1], roofCol[2], 1.0, 0.65);
      // A/B/C Pillars
      for (const sx of [-0.71, 0.71]) {
        mb.box(sx, 0.82, 0.84, 0.07, 0.54, 0.09, 23, 23, roofCol[0], roofCol[1], roofCol[2]);
        mb.box(sx, 0.82, -0.92, 0.07, 0.54, 0.15, 23, 23, roofCol[0], roofCol[1], roofCol[2]);
      }
      // Black GLS front grille + twin round headlights
      mb.box(0, 0.54, 2.09, 1.52, 0.22, 0.06, 23, 23, dark[0], dark[1], dark[2], 0.8, 0.2);
      for (const hx of [-0.56, 0.56]) {
        mb.box(hx, 0.57, 2.13, 0.24, 0.18, 0.05, 20, 20, 1.0, 0.96, 0.82);
        mb.box(hx * 0.64, 0.57, 2.13, 0.18, 0.14, 0.05, 20, 20, 1.0, 0.94, 0.78); // GLS quad lamps!
      }
      // Chrome bumpers
      mb.box(0, 0.36, 2.15, 1.72, 0.13, 0.12, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.95);
      mb.box(0, 0.36, -2.15, 1.72, 0.13, 0.12, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.95);
      // Iconic horizontal Škoda taillights + license plate
      for (const tx of [-0.56, 0.56]) {
        mb.box(tx, 0.58, -2.11, 0.34, 0.14, 0.05, 20, 20, 0.98, 0.14, 0.12);
      }
      mb.box(0, 0.54, -2.11, 0.44, 0.13, 0.03, 23, 23, 0.95, 0.95, 0.92);
    } else if (id === 'tatra603') {
      // TATRA 603 (1968) — aerodynamic teardrop V8 limuzína, TRIPLE central headlights, dorsal fin!
      // Wide lower streamlined body
      mb.box(0, 0.34, 0, 1.88, 0.52, 4.98, 23, 23, r, g, b, 0.72, 0.75);
      // Rounded aerodynamic nose & fastback rear taper
      mb.box(0, 0.44, 2.48, 1.62, 0.36, 0.36, 23, 23, r, g, b, 0.85, 0.78);
      mb.box(0, 0.46, -2.44, 1.54, 0.4, 0.42, 23, 23, r, g, b, 0.85, 0.78);
      // Sweeping chrome side beltline trim
      mb.box(0.95, 0.68, 0, 0.04, 0.06, 4.5, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
      mb.box(-0.95, 0.68, 0, 0.04, 0.06, 4.5, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
      // Curved panoramic greenhouse
      mb.box(0, 0.84, 0.05, 1.56, 0.56, 2.25, 23, 23, glass[0], glass[1], glass[2], 0.9, 0.95);
      // Sloped fastback rear glass housing
      mb.box(0, 0.84, -1.42, 1.4, 0.36, 1.05, 23, 23, r, g, b, 0.9, 0.75);
      // Teardrop roof
      mb.box(0, 1.38, 0.0, 1.54, 0.11, 2.05, 23, 23, roofCol[0], roofCol[1], roofCol[2], 1.0, 0.8);
      // SIGNATURE DORSAL FIN on fastback rear deck!
      mb.box(0, 1.12, -1.55, 0.08, 0.24, 1.15, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.95);
      // LEGENDARY TRIPLE CENTRAL HEADLIGHTS (Trojoká Tatra 603!)
      mb.box(0, 0.56, 2.66, 1.14, 0.22, 0.07, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
      for (const hx of [-0.36, 0.0, 0.36]) {
        mb.box(hx, 0.58, 2.71, 0.22, 0.18, 0.06, 20, 20, 1.0, 0.96, 0.84);
      }
      // Heavy chrome bumpers
      mb.box(0, 0.35, 2.7, 1.84, 0.15, 0.14, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
      mb.box(0, 0.35, -2.68, 1.82, 0.15, 0.14, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
      // Teardrop vertical rear lights + V8 air scoops
      for (const tx of [-0.66, 0.66]) {
        mb.box(tx, 0.6, -2.66, 0.18, 0.26, 0.05, 20, 20, 1.0, 0.14, 0.1);
      }
    } else if (id === 'taz1203') {
      // ŠKODA TAZ 1203 (1982) — iconic Trnava cab-over van, two-tone blue/ivory, roof rack!
      const ivory = [0.94, 0.93, 0.88];
      // Lower body (classic blue)
      mb.box(0, 0.38, 0, 1.82, 0.72, 4.52, 23, 23, r, g, b, 0.74, 0.45);
      // Upper body & window belt (ivory)
      mb.box(0, 1.1, 0, 1.76, 0.68, 4.38, 23, 23, glass[0], glass[1], glass[2], 0.92, 0.88);
      // Pillars framing panoramic van windows
      for (const sx of [-0.88, 0.88]) {
        for (const pz of [-2.12, -0.75, 0.65, 2.12]) {
          mb.box(sx, 1.1, pz, 0.08, 0.68, 0.18, 23, 23, ivory[0], ivory[1], ivory[2]);
        }
      }
      // Tall rounded ivory roof
      mb.box(0, 1.76, 0, 1.78, 0.18, 4.34, 23, 23, ivory[0], ivory[1], ivory[2], 1.0, 0.5);
      // SIGNATURE ROOF RACK (záhradka) + wooden crate cargo!
      mb.box(0, 1.98, -0.35, 1.54, 0.08, 2.75, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.8);
      mb.box(-0.3, 2.02, -0.5, 0.72, 0.34, 1.15, 23, 23, 0.68, 0.49, 0.28, 0.9, 0.1);
      // Iconic flat-nose twin round headlights + chrome front bar
      mb.box(0, 0.72, 2.27, 1.48, 0.16, 0.04, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.9);
      for (const hx of [-0.62, 0.62]) {
        mb.box(hx, 0.72, 2.29, 0.24, 0.22, 0.05, 20, 20, 1.0, 0.96, 0.82);
      }
      mb.box(0, 0.38, 2.31, 1.86, 0.14, 0.12, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.92);
      mb.box(0, 0.38, -2.31, 1.86, 0.14, 0.12, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.92);
      for (const tx of [-0.68, 0.68]) {
        mb.box(tx, 0.66, -2.28, 0.2, 0.24, 0.05, 20, 20, 0.98, 0.14, 0.12);
      }
    } else {
      // LADA 1200 (VAZ 2101 Žiguli) — crisp Italian-derived 3-box sedan, chrome grille + overriders!
      mb.box(0, 0.35, 0, 1.65, 0.5, 4.12, 23, 23, r, g, b, 0.72, 0.58);
      // Flat hood & trunk
      mb.box(0, 0.83, 1.32, 1.58, 0.09, 1.38, 23, 23, r, g, b, 0.9, 0.62);
      mb.box(0, 0.83, -1.42, 1.58, 0.08, 1.18, 23, 23, r, g, b, 0.9, 0.62);
      // Classic tall airy cabin
      mb.box(0, 0.84, -0.08, 1.44, 0.56, 1.78, 23, 23, glass[0], glass[1], glass[2], 0.92, 0.94);
      mb.box(0, 1.38, -0.08, 1.48, 0.08, 1.72, 23, 23, roofCol[0], roofCol[1], roofCol[2], 1.0, 0.62);
      for (const sx of [-0.71, 0.71]) {
        mb.box(sx, 0.84, 0.76, 0.06, 0.56, 0.09, 23, 23, roofCol[0], roofCol[1], roofCol[2]);
        mb.box(sx, 0.84, -0.92, 0.06, 0.56, 0.15, 23, 23, roofCol[0], roofCol[1], roofCol[2]);
      }
      // Full-width chrome Lada grille + twin round lamps
      mb.box(0, 0.57, 2.07, 1.54, 0.24, 0.05, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.96);
      for (const hx of [-0.58, 0.58]) {
        mb.box(hx, 0.58, 2.1, 0.24, 0.22, 0.05, 20, 20, 1.0, 0.97, 0.84);
      }
      // Chrome bumpers + SIGNATURE VERTICAL OVERRIDERS ("kly" VAZ 2101!)
      mb.box(0, 0.37, 2.13, 1.7, 0.12, 0.12, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.96);
      mb.box(0, 0.37, -2.13, 1.7, 0.12, 0.12, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.96);
      for (const kx of [-0.46, 0.46]) {
        mb.box(kx, 0.33, 2.18, 0.09, 0.26, 0.09, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
        mb.box(kx, 0.33, -2.18, 0.09, 0.26, 0.09, 23, 23, chrome[0], chrome[1], chrome[2], 1.0, 0.98);
      }
      for (const tx of [-0.56, 0.56]) {
        mb.box(tx, 0.58, -2.08, 0.32, 0.16, 0.05, 20, 20, 0.98, 0.14, 0.12);
      }
    }

    // VB (Verejná bezpečnosť) Retro White Doors + Blue Roof Lightbar!
    if (isVB) {
      mb.box(0, 0.42, 0.0, 1.71, 0.42, 1.72, 23, 23, 0.97, 0.98, 1.0, 0.9, 0.5);
      mb.box(0, 1.46, 0.0, 0.9, 0.14, 0.24, 23, 23, 0.15, 0.2, 0.3, 1.0, 0.5);
      mb.box(0, 1.56, 0.0, 0.34, 0.22, 0.22, 20, 20, 0.15, 0.55, 1.0);
    }

    return mb.upload(gl);
  };

  // On-foot 3D character mesh
  const pedMB = new MeshBuilder();
  pedMB.box(0, 0.0, 0, 0.42, 0.78, 0.28, 23, 23, 0.18, 0.28, 0.48, 0.75, 0.05); // jeans
  pedMB.box(0, 0.78, 0, 0.54, 0.62, 0.32, 23, 23, 0.88, 0.35, 0.22, 0.9, 0.08); // retro jacket
  pedMB.box(0, 1.4, 0, 0.32, 0.34, 0.32, 23, 23, 0.95, 0.78, 0.66, 1.0, 0.05);  // head
  const pedMesh = pedMB.upload(gl);

  // Simple particle cube
  const partMB = new MeshBuilder();
  partMB.box(0, -0.5, 0, 1, 1, 1, 20, 20, 1, 1, 1, 1, 0);
  const partMesh = partMB.upload(gl);

  const carBodies = {};
  for (const spec of VEHICLE_SPECS) {
    carBodies[spec.id] = buildCarBody(spec.id, spec.color, false);
  }
  carBodies.vb_patrol = buildCarBody('lada1200', [0.94, 0.74, 0.1], true);

  return { wheelMesh, carBodies, pedMesh, partMesh };
}

// ==================== WEBGL RENDERER CLASS ====================
class GTAWebGLRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { antialias: true, powerPreference: 'high-performance' });
    if (!this.gl) throw new Error('WebGL nie je podporovaný v tomto prehliadači.');
    const gl = this.gl;

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    this.initShaders();
    this.initTextures();
    this.initSkyDome();

    this.projMat = Mat4.create();
    this.viewMat = Mat4.create();
    this.vpMat = Mat4.create();
    this.modelMat = Mat4.create();
    this.mvpMat = Mat4.create();

    this.customOverlayMesh = null;
    this.osmLiveBuildingsMesh = null;
  }

  compileShader(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  linkProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const p = gl.createProgram();
    gl.attachShader(p, this.compileShader(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, this.compileShader(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
    }
    return p;
  }

  initShaders() {
    const gl = this.gl;

    // 1. MAIN WORLD + VEHICLE SHADER (Lighting, AO, Night Emissive, Car Headlights, Fog, Wet Sheen)
    const worldVS = `
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec2 aUV;
      attribute vec3 aColor;
      attribute float aAO;
      attribute float aSpec;

      uniform mat4 uMVP;
      uniform mat4 uModel;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUV;
      varying vec3 vColor;
      varying float vAO;
      varying float vSpec;

      void main() {
        vec4 wp = uModel * vec4(aPos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(uModel) * aNorm);
        vUV = aUV;
        vColor = aColor;
        vAO = aAO;
        vSpec = aSpec;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;

    const worldFS = `
      precision mediump float;

      uniform sampler2D uAlbedo;
      uniform sampler2D uEmissive;
      uniform vec3 uCamPos;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyAmbient;
      uniform vec3 uGroundAmbient;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNightFactor;
      uniform float uWetness;
      uniform vec3 uTint;

      // Dynamic car headlights projecting onto the 3D Rimavská Sobota streets!
      uniform vec3 uHeadPos;
      uniform vec3 uHeadDir;
      uniform float uHeadPower;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUV;
      varying vec3 vColor;
      varying float vAO;
      varying float vSpec;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(uCamPos - vWorldPos);

        vec3 tex = texture2D(uAlbedo, vUV).rgb;
        vec3 emi = texture2D(uEmissive, vUV).rgb;
        vec3 baseColor = tex * vColor * uTint;

        // Hemisphere ambient + directional sunlight
        float ndl = max(dot(N, L), 0.0);
        float hemi = N.y * 0.5 + 0.5;
        vec3 ambient = mix(uGroundAmbient, uSkyAmbient, hemi) * vAO;

        // Blinn-Phong specular (boosted on wet rain asphalt & metallic cars)
        vec3 H = normalize(L + V);
        float specBoost = vSpec + uWetness * 0.35 * max(0.0, N.y);
        float specPow = mix(18.0, 64.0, clamp(specBoost, 0.0, 1.0));
        float spec = pow(max(dot(N, H), 0.0), specPow) * specBoost;

        vec3 lit = baseColor * (ambient + uSunColor * ndl) + uSunColor * spec * 0.65;

        // Dynamic car headlights cone!
        if (uHeadPower > 0.01) {
          vec3 toFrag = vWorldPos - uHeadPos;
          float dist = length(toFrag);
          if (dist < 62.0) {
            vec3 dir = toFrag / max(dist, 0.001);
            float spot = dot(dir, normalize(uHeadDir));
            float cone = smoothstep(0.76, 0.94, spot);
            float atten = 1.0 / (1.0 + 0.0045 * dist * dist);
            float face = max(dot(N, -dir), 0.25);
            lit += baseColor * vec3(1.0, 0.92, 0.74) * cone * atten * face * uHeadPower * 2.2;
          }
        }

        // Emissive night glow (windows, streetlights, neon signs, car lamps)
        float emiStrength = mix(0.28, 1.45, uNightFactor);
        // Pure emissive tile (headlights/neon) stays bright day & night
        vec3 finalCol = lit + emi * vColor * emiStrength;

        // Atmospheric distance fog
        float distCam = length(uCamPos - vWorldPos);
        float fog = 1.0 - exp(-pow(distCam * uFogDensity, 1.45));
        finalCol = mix(finalCol, uFogColor, clamp(fog, 0.0, 0.96));

        // Filmic gentle tone boost
        finalCol = finalCol / (finalCol + vec3(0.18)) * 1.16;

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `;

    this.worldProg = this.linkProgram(worldVS, worldFS);
    this.wLoc = {
      aPos: gl.getAttribLocation(this.worldProg, 'aPos'),
      aNorm: gl.getAttribLocation(this.worldProg, 'aNorm'),
      aUV: gl.getAttribLocation(this.worldProg, 'aUV'),
      aColor: gl.getAttribLocation(this.worldProg, 'aColor'),
      aAO: gl.getAttribLocation(this.worldProg, 'aAO'),
      aSpec: gl.getAttribLocation(this.worldProg, 'aSpec'),
      uMVP: gl.getUniformLocation(this.worldProg, 'uMVP'),
      uModel: gl.getUniformLocation(this.worldProg, 'uModel'),
      uAlbedo: gl.getUniformLocation(this.worldProg, 'uAlbedo'),
      uEmissive: gl.getUniformLocation(this.worldProg, 'uEmissive'),
      uCamPos: gl.getUniformLocation(this.worldProg, 'uCamPos'),
      uSunDir: gl.getUniformLocation(this.worldProg, 'uSunDir'),
      uSunColor: gl.getUniformLocation(this.worldProg, 'uSunColor'),
      uSkyAmbient: gl.getUniformLocation(this.worldProg, 'uSkyAmbient'),
      uGroundAmbient: gl.getUniformLocation(this.worldProg, 'uGroundAmbient'),
      uFogColor: gl.getUniformLocation(this.worldProg, 'uFogColor'),
      uFogDensity: gl.getUniformLocation(this.worldProg, 'uFogDensity'),
      uNightFactor: gl.getUniformLocation(this.worldProg, 'uNightFactor'),
      uWetness: gl.getUniformLocation(this.worldProg, 'uWetness'),
      uTint: gl.getUniformLocation(this.worldProg, 'uTint'),
      uHeadPos: gl.getUniformLocation(this.worldProg, 'uHeadPos'),
      uHeadDir: gl.getUniformLocation(this.worldProg, 'uHeadDir'),
      uHeadPower: gl.getUniformLocation(this.worldProg, 'uHeadPower'),
    };

    // 2. PROCEDURAL GTA SKY DOME SHADER
    const skyVS = `
      attribute vec3 aPos;
      uniform mat4 uVP;
      uniform vec3 uCamPos;
      varying vec3 vDir;
      void main() {
        vDir = normalize(aPos);
        vec4 p = uVP * vec4(aPos * 1800.0 + uCamPos, 1.0);
        gl_Position = p.xyww;
      }
    `;
    const skyFS = `
      precision mediump float;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlow;
      uniform float uTime;
      uniform float uNight;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));

        // Sun / Moon disc & warm atmospheric Mie scatter
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunGlow * pow(sunAmt, 8.0) * 0.55;
        col += vec3(1.0, 0.96, 0.88) * smoothstep(0.996, 0.9992, sunAmt) * 1.4;

        // Soft drifting clouds
        if (d.y > 0.03) {
          vec2 cuv = d.xz / (d.y + 0.14) * 1.6 + vec2(uTime * 0.012, uTime * 0.005);
          float cl = sin(cuv.x * 2.1 + sin(cuv.y * 1.7)) * cos(cuv.y * 2.4 - sin(cuv.x * 1.3));
          float cloudMask = smoothstep(0.28, 0.85, cl) * smoothstep(0.03, 0.25, d.y) * (1.0 - uNight * 0.65);
          vec3 cloudCol = mix(uHorizon * 1.15, vec3(1.0, 0.92, 0.86), 0.4);
          col = mix(col, cloudCol, cloudMask * 0.42);
        }

        // Stars at night
        if (uNight > 0.3 && d.y > 0.1) {
          vec2 st = floor(d.xz / (d.y + 0.2) * 180.0);
          float rnd = fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453);
          float star = step(0.994, rnd) * uNight * smoothstep(0.1, 0.4, d.y);
          col += vec3(0.85, 0.92, 1.0) * star * 0.9;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `;
    this.skyProg = this.linkProgram(skyVS, skyFS);
    this.sLoc = {
      aPos: gl.getAttribLocation(this.skyProg, 'aPos'),
      uVP: gl.getUniformLocation(this.skyProg, 'uVP'),
      uCamPos: gl.getUniformLocation(this.skyProg, 'uCamPos'),
      uZenith: gl.getUniformLocation(this.skyProg, 'uZenith'),
      uHorizon: gl.getUniformLocation(this.skyProg, 'uHorizon'),
      uSunDir: gl.getUniformLocation(this.skyProg, 'uSunDir'),
      uSunGlow: gl.getUniformLocation(this.skyProg, 'uSunGlow'),
      uTime: gl.getUniformLocation(this.skyProg, 'uTime'),
      uNight: gl.getUniformLocation(this.skyProg, 'uNight'),
    };

    // 3. ANIMATED WATER SHADER (Rieka Rimava & Vodná nádrž Kurinec)
    const waterVS = `
      attribute vec3 aPos;
      uniform mat4 uVP;
      varying vec3 vWorldPos;
      void main() {
        vWorldPos = aPos;
        gl_Position = uVP * vec4(aPos, 1.0);
      }
    `;
    const waterFS = `
      precision mediump float;
      uniform vec3 uCamPos;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHorizon;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uTime;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * 0.18;
        float w1 = sin(p.x * 1.4 + uTime * 2.1 + cos(p.y * 1.1));
        float w2 = cos(p.y * 1.8 - uTime * 1.7 + sin(p.x * 0.9));
        vec3 N = normalize(vec3((w1 + w2) * 0.08, 1.0, (w1 - w2) * 0.08));
        vec3 V = normalize(uCamPos - vWorldPos);
        vec3 L = normalize(uSunDir);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 deepCol = vec3(0.05, 0.24, 0.34);
        vec3 col = mix(deepCol, uHorizon * 0.85, clamp(fresnel + 0.18, 0.0, 0.85));

        vec3 H = normalize(L + V);
        float sparkle = pow(max(dot(N, H), 0.0), 96.0);
        col += uSunColor * sparkle * 1.35;

        float distCam = length(uCamPos - vWorldPos);
        float fog = 1.0 - exp(-pow(distCam * uFogDensity, 1.45));
        col = mix(col, uFogColor, clamp(fog, 0.0, 0.96));
        gl_FragColor = vec4(col, 0.92);
      }
    `;
    this.waterProg = this.linkProgram(waterVS, waterFS);
    this.wtLoc = {
      aPos: gl.getAttribLocation(this.waterProg, 'aPos'),
      uVP: gl.getUniformLocation(this.waterProg, 'uVP'),
      uCamPos: gl.getUniformLocation(this.waterProg, 'uCamPos'),
      uSunDir: gl.getUniformLocation(this.waterProg, 'uSunDir'),
      uSunColor: gl.getUniformLocation(this.waterProg, 'uSunColor'),
      uHorizon: gl.getUniformLocation(this.waterProg, 'uHorizon'),
      uFogColor: gl.getUniformLocation(this.waterProg, 'uFogColor'),
      uFogDensity: gl.getUniformLocation(this.waterProg, 'uFogDensity'),
      uTime: gl.getUniformLocation(this.waterProg, 'uTime'),
    };
  }

  initTextures() {
    const gl = this.gl;
    const { albedoCanvas, emissiveCanvas } = createProceduralAtlas();

    const uploadTex = (canvas, unit) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };

    this.albedoTex = uploadTex(albedoCanvas, 0);
    this.emissiveTex = uploadTex(emissiveCanvas, 1);
  }

  initSkyDome() {
    const gl = this.gl;
    // Build low-poly sphere (inward-facing)
    const verts = [];
    const latSegs = 12, lonSegs = 20;
    const pt = (la, lo) => {
      const phi = (la / latSegs) * Math.PI;
      const th = (lo / lonSegs) * Math.PI * 2;
      return [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
    };
    for (let i = 0; i < latSegs; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const p0 = pt(i, j), p1 = pt(i + 1, j), p2 = pt(i + 1, j + 1), p3 = pt(i, j + 1);
        verts.push(...p0, ...p2, ...p1, ...p0, ...p3, ...p2);
      }
    }
    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    this.skyCount = verts.length / 3;
  }

  bindWorldMesh(mesh) {
    const gl = this.gl;
    const stride = 13 * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.enableVertexAttribArray(this.wLoc.aPos);
    gl.vertexAttribPointer(this.wLoc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.wLoc.aNorm);
    gl.vertexAttribPointer(this.wLoc.aNorm, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(this.wLoc.aUV);
    gl.vertexAttribPointer(this.wLoc.aUV, 2, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(this.wLoc.aColor);
    gl.vertexAttribPointer(this.wLoc.aColor, 3, gl.FLOAT, false, stride, 32);
    gl.enableVertexAttribArray(this.wLoc.aAO);
    gl.vertexAttribPointer(this.wLoc.aAO, 1, gl.FLOAT, false, stride, 44);
    gl.enableVertexAttribArray(this.wLoc.aSpec);
    gl.vertexAttribPointer(this.wLoc.aSpec, 1, gl.FLOAT, false, stride, 48);
  }

  drawWorldMesh(mesh, modelMat, tint = [1, 1, 1]) {
    if (!mesh || mesh.count === 0) return;
    const gl = this.gl;
    Mat4.multiply(this.mvpMat, this.vpMat, modelMat);
    gl.uniformMatrix4fv(this.wLoc.uModel, false, modelMat);
    gl.uniformMatrix4fv(this.wLoc.uMVP, false, this.mvpMat);
    gl.uniform3fv(this.wLoc.uTint, tint);
    this.bindWorldMesh(mesh);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  // Time-of-day atmospheric presets
  getMoodPreset(mood) {
    if (mood === 'noon') {
      return {
        zenith: [0.16, 0.48, 0.86],
        horizon: [0.68, 0.84, 0.96],
        sunDir: [0.45, 0.82, -0.34],
        sunColor: [1.0, 0.97, 0.9],
        sunGlow: [1.0, 0.94, 0.78],
        skyAmb: [0.48, 0.58, 0.7],
        grdAmb: [0.28, 0.27, 0.24],
        fogCol: [0.7, 0.82, 0.93],
        fogDens: 0.00072,
        night: 0.0,
        wet: 0.0,
        headPower: 0.0,
      };
    }
    if (mood === 'night') {
      return {
        zenith: [0.015, 0.03, 0.085],
        horizon: [0.05, 0.08, 0.16],
        sunDir: [-0.4, 0.55, -0.6],
        sunColor: [0.15, 0.22, 0.38],
        sunGlow: [0.24, 0.38, 0.74],
        skyAmb: [0.075, 0.105, 0.19],
        grdAmb: [0.04, 0.05, 0.08],
        fogCol: [0.045, 0.07, 0.14],
        fogDens: 0.00105,
        night: 1.0,
        wet: 0.32,
        headPower: 1.45,
      };
    }
    if (mood === 'rain') {
      return {
        zenith: [0.14, 0.19, 0.27],
        horizon: [0.34, 0.41, 0.49],
        sunDir: [0.3, 0.65, -0.4],
        sunColor: [0.52, 0.58, 0.68],
        sunGlow: [0.45, 0.52, 0.6],
        skyAmb: [0.32, 0.38, 0.46],
        grdAmb: [0.16, 0.18, 0.22],
        fogCol: [0.33, 0.39, 0.47],
        fogDens: 0.00145,
        night: 0.58,
        wet: 0.95,
        headPower: 0.78,
      };
    }
    // Default: 'sunset' — Iconic GTA Vice City / Gemer Golden Hour!
    return {
      zenith: [0.17, 0.2, 0.42],
      horizon: [0.96, 0.56, 0.34],
      sunDir: [-0.72, 0.26, 0.52],
      sunColor: [1.0, 0.74, 0.46],
      sunGlow: [1.0, 0.52, 0.28],
      skyAmb: [0.44, 0.34, 0.48],
      grdAmb: [0.26, 0.2, 0.22],
      fogCol: [0.85, 0.55, 0.42],
      fogDens: 0.00084,
      night: 0.44,
      wet: 0.12,
      headPower: 0.42,
    };
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr);
    const h = Math.floor(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  render(state, cityMeshes, vehicleMeshes) {
    this.resize();
    const gl = this.gl;
    const w = this.canvas.width, h = this.canvas.height;
    gl.viewport(0, 0, w, h);

    const mood = this.getMoodPreset(state.mood);
    gl.clearColor(mood.fogCol[0], mood.fogCol[1], mood.fogCol[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const aspect = w / Math.max(1, h);
    const fov = ((state.fov || 60) * Math.PI) / 180;
    Mat4.perspective(this.projMat, fov, aspect, 0.4, 2400);
    Mat4.lookAt(this.viewMat, state.camPos, state.camTarget, [0, 1, 0]);
    Mat4.multiply(this.vpMat, this.projMat, this.viewMat);

    // ---- 1. DRAW SKY DOME ----
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.skyProg);
    gl.uniformMatrix4fv(this.sLoc.uVP, false, this.vpMat);
    gl.uniform3fv(this.sLoc.uCamPos, state.camPos);
    gl.uniform3fv(this.sLoc.uZenith, mood.zenith);
    gl.uniform3fv(this.sLoc.uHorizon, mood.horizon);
    gl.uniform3fv(this.sLoc.uSunDir, mood.sunDir);
    gl.uniform3fv(this.sLoc.uSunGlow, mood.sunGlow);
    gl.uniform1f(this.sLoc.uTime, state.time);
    gl.uniform1f(this.sLoc.uNight, mood.night);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.enableVertexAttribArray(this.sLoc.aPos);
    gl.vertexAttribPointer(this.sLoc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, this.skyCount);
    gl.enable(gl.CULL_FACE);
    gl.depthFunc(gl.LESS);

    // ---- 2. DRAW 3D WORLD & BUILDINGS ----
    gl.useProgram(this.worldProg);
    gl.uniform1i(this.wLoc.uAlbedo, 0);
    gl.uniform1i(this.wLoc.uEmissive, 1);
    gl.uniform3fv(this.wLoc.uCamPos, state.camPos);
    gl.uniform3fv(this.wLoc.uSunDir, mood.sunDir);
    gl.uniform3fv(this.wLoc.uSunColor, mood.sunColor);
    gl.uniform3fv(this.wLoc.uSkyAmbient, mood.skyAmb);
    gl.uniform3fv(this.wLoc.uGroundAmbient, mood.grdAmb);
    gl.uniform3fv(this.wLoc.uFogColor, mood.fogCol);
    gl.uniform1f(this.wLoc.uFogDensity, mood.fogDens);
    gl.uniform1f(this.wLoc.uNightFactor, mood.night);
    gl.uniform1f(this.wLoc.uWetness, mood.wet);

    // Player car real headlights beam
    const pCar = state.playerCar;
    const hDirX = Math.sin(pCar.yaw), hDirZ = Math.cos(pCar.yaw);
    const headPos = [pCar.x + hDirX * 2.1, pCar.y + 0.85, pCar.z + hDirZ * 2.1];
    const headDir = [hDirX, -0.14, hDirZ];
    gl.uniform3fv(this.wLoc.uHeadPos, headPos);
    gl.uniform3fv(this.wLoc.uHeadDir, headDir);
    gl.uniform1f(this.wLoc.uHeadPower, state.inCar ? mood.headPower : 0.0);

    const identity = Mat4.create();
    this.drawWorldMesh(cityMeshes.terrain, identity);
    if (state.layers.osm) this.drawWorldMesh(cityMeshes.roads, identity);
    if (state.layers.zbgis) this.drawWorldMesh(cityMeshes.buildings, identity);
    if (state.layers.cycleways) this.drawWorldMesh(cityMeshes.cycleways, identity);
    if (state.layers.kataster) this.drawWorldMesh(cityMeshes.gisOverlay, identity);
    if (this.osmLiveBuildingsMesh && state.layers.zbgis) {
      this.drawWorldMesh(this.osmLiveBuildingsMesh, identity, [1.0, 0.96, 0.9]);
    }
    if (this.customOverlayMesh) {
      this.drawWorldMesh(this.customOverlayMesh, identity, [1.0, 1.0, 1.0]);
    }

    // ---- 3. DRAW ALL 3D VEHICLES (Player + Traffic + VB Patrol) ----
    const drawVehicle = (car) => {
      const mesh = vehicleMeshes.carBodies[car.isVB ? 'vb_patrol' : car.spec.id];
      const m = this.modelMat;
      Mat4.fromTransform(m, car.x, car.y, car.z, car.yaw, car.pitch || 0, car.roll || 0);
      this.drawWorldMesh(mesh, m, car.paintTint || [1, 1, 1]);

      // 4 animated 3D wheels
      const halfW = car.spec.width * 0.47;
      const frontZ = car.spec.length * 0.32;
      const rearZ = -car.spec.length * 0.31;
      const cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
      const wheelPositions = [
        [-halfW, 0.34, frontZ, true],
        [halfW, 0.34, frontZ, true],
        [-halfW, 0.34, rearZ, false],
        [halfW, 0.34, rearZ, false],
      ];
      for (const [lx, ly, lz, isFront] of wheelPositions) {
        const wx = car.x + lx * cy + lz * sy;
        const wz = car.z - lx * sy + lz * cy;
        const wy = car.y + ly;
        const steerYaw = car.yaw + (isFront ? (car.steerAngle || 0) * 0.55 : 0);
        Mat4.fromTransform(m, wx, wy, wz, steerYaw, car.wheelSpin || 0, 0);
        this.drawWorldMesh(vehicleMeshes.wheelMesh, m);
      }

      // Flashing blue beacon halo for VB patrol
      if (car.isVB && Math.sin(state.time * 18) > 0) {
        Mat4.fromTransform(m, car.x, car.y + 1.72, car.z, car.yaw, 0, 0, 0.48, 0.32, 0.48);
        this.drawWorldMesh(vehicleMeshes.partMesh, m, [0.25, 0.62, 1.0]);
      }
    };

    drawVehicle(state.playerCar);
    for (const tc of state.traffic) drawVehicle(tc);
    if (state.vbCar && state.vbCar.active) drawVehicle(state.vbCar);

    // ---- 4. DRAW ON-FOOT PLAYER & PEDESTRIANS ----
    if (!state.inCar) {
      const walkBob = Math.abs(Math.sin(state.time * 10)) * (state.pedMoving ? 0.1 : 0);
      Mat4.fromTransform(this.modelMat, state.ped.x, state.ped.y + walkBob, state.ped.z, state.ped.yaw);
      this.drawWorldMesh(vehicleMeshes.pedMesh, this.modelMat);
    }
    for (const p of state.peds) {
      const bob = Math.abs(Math.sin(state.time * 7 + p.phase)) * 0.06;
      Mat4.fromTransform(this.modelMat, p.x, p.y + bob, p.z, p.yaw);
      this.drawWorldMesh(vehicleMeshes.pedMesh, this.modelMat, p.tint);
    }

    // ---- 5. DRAW 3D PARTICLES (Drift Smoke, Exhaust, Sparks, Rain) ----
    for (const pt of state.particles) {
      Mat4.fromTransform(this.modelMat, pt.x, pt.y, pt.z, 0, 0, 0, pt.sx, pt.sy, pt.sz);
      this.drawWorldMesh(vehicleMeshes.partMesh, this.modelMat, pt.color);
    }

    // ---- 6. DRAW ACTIVE MISSION 3D BEACON (Ready for future missions!) ----
    if (state.activeBeacon) {
      const b = state.activeBeacon;
      const pulse = 1.0 + Math.sin(state.time * 5) * 0.18;
      Mat4.fromTransform(this.modelMat, b.x, getTerrainY(b.x, b.z) + 12, b.z, state.time, 0, 0, 2.2 * pulse, 24, 2.2 * pulse);
      this.drawWorldMesh(vehicleMeshes.partMesh, this.modelMat, [1.0, 0.78, 0.18]);
    }

    // ---- 7. DRAW ANIMATED WATER (Rieka Rimava & Kurinec) ----
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.waterProg);
    gl.uniformMatrix4fv(this.wtLoc.uVP, false, this.vpMat);
    gl.uniform3fv(this.wtLoc.uCamPos, state.camPos);
    gl.uniform3fv(this.wtLoc.uSunDir, mood.sunDir);
    gl.uniform3fv(this.wtLoc.uSunColor, mood.sunColor);
    gl.uniform3fv(this.wtLoc.uHorizon, mood.horizon);
    gl.uniform3fv(this.wtLoc.uFogColor, mood.fogCol);
    gl.uniform1f(this.wtLoc.uFogDensity, mood.fogDens);
    gl.uniform1f(this.wtLoc.uTime, state.time);
    gl.bindBuffer(gl.ARRAY_BUFFER, cityMeshes.water.buffer);
    gl.enableVertexAttribArray(this.wtLoc.aPos);
    gl.vertexAttribPointer(this.wtLoc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, cityMeshes.water.count);
    gl.disable(gl.BLEND);
  }
}
