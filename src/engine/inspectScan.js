import * as THREE from 'three';

const MAGIC = 0x31465253; // SRF1
const MARGIN = 0.85; // metres of registration tolerance outside the measured footprint
const linear = Float32Array.from({ length: 256 }, (_, i) => THREE.ColorManagement.toWorkingColorSpace(
  new THREE.Color(i / 255, 0, 0), THREE.SRGBColorSpace
).r);

function footprint(b) {
  const x = b.p.map(p => p[0]), z = b.p.map(p => p[1]);
  const minX = Math.min(...x) - MARGIN, maxX = Math.max(...x) + MARGIN;
  const minZ = Math.min(...z) - MARGIN, maxZ = Math.max(...z) + MARGIN;
  const base = b.yg ?? b.y0;
  // Do not infer the roof shape from the model. Leave headroom for ridges and chimneys.
  const floor = base + 0.48, top = base + Math.max(5, b.h + 5, b.scanHeight || 0);
  const edges = [];
  let perimeter = 0;
  for (const ring of [b.p, ...(b.ho || [])]) {
    ring.forEach(([a, c], i) => {
      const [u, v] = ring[(i + 1) % ring.length];
      const dx = u - a, dz = v - c, length2 = dx * dx + dz * dz;
      if (!length2) return;
      edges.push({ a, c, dx, dz, v, length2 });
      perimeter += Math.sqrt(length2);
    });
  }
  return {
    perimeter,
    overlaps(tile, half) {
      return tile.cx + half >= minX && tile.cx - half <= maxX &&
        tile.cz + half >= minZ && tile.cz - half <= maxZ &&
        tile.maxY >= floor && tile.minY <= top;
    },
    accepts(px, py, pz) {
      if (py < floor || py > top || px < minX || px > maxX || pz < minZ || pz > maxZ) return false;
      // Even-odd winding also excludes courtyards. Permit small survey offsets only
      // along actual edges, including corners, rather than around the bounding box.
      let inside = false;
      for (const { a, c, dx, dz, v, length2 } of edges) {
        const rx = px - a, rz = pz - c;
        if ((c > pz) !== (v > pz) && rx < rz * dx / dz) inside = !inside;
        const t = Math.min(1, Math.max(0, (rx * dx + rz * dz) / length2));
        if ((rx - t * dx) ** 2 + (rz - t * dz) ** 2 <= MARGIN ** 2) return true;
      }
      return inside;
    },
  };
}

async function readTile(tile, clip, signal) {
  if (!/^t_-?\d+_-?\d+\.srf\.gz$/.test(tile.file)) throw Error('Invalid tile path');
  const response = await fetch('/scan-tiles/' + tile.file + '?v=32', { signal });
  if (!response.ok) throw Error('Unavailable scan tile');
  let buffer = await response.arrayBuffer();
  // Some static servers already decode the Content-Encoding header.
  if (new DataView(buffer).getUint16(0) === 0x1f8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer = await new Response(stream).arrayBuffer();
  }
  signal.throwIfAborted();
  const view = new DataView(buffer);
  const n = view.getUint32(4, true);
  if (view.getUint32(0, true) !== MAGIC || n !== tile.n || buffer.byteLength !== 36 + 10 * n) {
    throw Error('Invalid SRF1 payload');
  }
  const [x0, y0, z0, sx, sy, sz, voxel] = Array.from({length: 7}, (_, i) => view.getFloat32(8 + i * 4, true));
  const rgb = new Uint8Array(buffer, 36 + 6 * n, 3 * n);
  const positions = [], colors = [];
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const offset = 36 + 2 * i;
    x = (x + view.getUint16(offset, true)) & 65535;
    y = (y + view.getUint16(offset + 2 * n, true)) & 65535;
    z = (z + view.getUint16(offset + 4 * n, true)) & 65535;
    // Remove the common SRF1 horizontal bias measured on the 64 control footprints.
    const px=x0+x*sx/65535+.428, py=y0+y*sy/65535, pz=z0+z*sz/65535+.236;
    if (!clip.accepts(px, py, pz)) continue;
    positions.push(px, py, pz);
    // Keep the original measured colours. Ignore the synthetic ambient occlusion channel.
    colors.push(linear[rgb[i]], linear[rgb[n + i]], linear[rgb[2 * n + i]]);
  }
  return { positions, colors, voxel };
}

function addPoints(group, { positions, colors, voxel }) {
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ vertexColors: true, toneMapped: false, size: voxel * 1.5 });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>',
      'gl_PointSize = clamp(gl_PointSize * projectionMatrix[1][1], 1.4, 17.0);\n#include <logdepthbuf_vertex>');
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      'if (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;\n#include <color_fragment>');
  };
  group.add(new THREE.Points(geometry, material));
}

function dispose(group) {
  if (!group) return;
  group.removeFromParent();
  for (const child of group.children) {
    child.geometry.dispose();
    child.material.dispose();
  }
}

export function installScanInspector({ scene, draw, host }) {
  host.style.flexWrap = 'wrap';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Porovnanie s laserovým skenom');
  const model = document.createElement('button'), scan = document.createElement('button');
  const note = document.createElement('small');
  note.setAttribute('aria-live', 'polite');
  note.style.cssText = 'flex-basis:100%;color:#486071';
  for (const button of [model, scan]) {
    button.type = 'button';
    button.style.cssText = 'flex:1 1 0;padding:7px 4px;font-size:14px';
  }
  model.textContent = 'Model';
  host.replaceChildren(model, scan, note);
  let manifest, state, pending;
  function show(useScan) {
    const { root, cloud } = state;
    root.visible = !useScan;
    if (cloud) cloud.visible = useScan;
    for (const button of [model, scan]) {
      const active = button === (useScan ? scan : model);
      button.setAttribute('aria-pressed', String(active));
      button.style.background = active ? '#125549' : '#fff';
      button.style.color = active ? '#fff' : '#125549';
    }
    scan.disabled = false;
    scan.textContent = 'Sken LiDAR';
    note.textContent = useScan ? state.info : 'Porovnaj model s farebnými bodmi zo skenu.';
  }
  model.onclick = () => {
    pending?.abort();
    pending = null;
    show(false);
    draw();
  };
  scan.onclick = async () => {
    if (pending) return;
    if (state.cloud) {
      show(true);
      draw();
      return;
    }
    const job = pending = new AbortController();
    const { signal } = job, { b } = state;
    const group = new THREE.Group();
    group.name = 'LiDAR RS_' + b.i;
    scan.disabled = true;
    note.textContent = 'Hľadám sken tejto budovy…';
    const timeout = setTimeout(() => job.abort(), 45000);
    try {
      if (!manifest) {
        const res = await fetch('/scan-tiles/index.json?v=32', { signal });
        if (!res.ok) throw Error('Unavailable scan index');
        const index = await res.json();
        signal.throwIfAborted();
        if (!Array.isArray(index.tiles) || !(index.tileSize > 0)) throw Error('Invalid scan index');
        manifest = index;
      }
      const clip = footprint(b);
      const tiles = manifest.tiles.filter(t => clip.overlaps(t, manifest.tileSize / 2));
      let count = 0;
      // Read sequentially to bound peak memory even for large industrial footprints.
      for (const [i, tile] of tiles.entries()) {
        note.textContent = 'Načítavam sken · ' + (i + 1) + ' / ' + tiles.length;
        const data = await readTile(tile, clip, signal);
        signal.throwIfAborted();
        count += data.positions.length / 3;
        addPoints(group, data);
      }
      if (!count) {
        note.textContent = 'Pri tomto pôdoryse nie sú dostupné body nad terénom.';
        return;
      }
      const sparse = count < Math.max(100, clip.perimeter * 8);
      state.info = new Intl.NumberFormat('sk-SK').format(count) + ' bodov pri pôdoryse. ' +
        (sparse ? 'Riedky sken. ' : '') + 'Miesta bez merania zostávajú prázdne.';
      state.cloud = group;
      scene.add(group);
      show(true);
      draw();
    } catch (error) {
      if (pending === job) {
        state.cloud = null;
        show(false);
        note.textContent = 'Sken sa nepodarilo načítať. Skús znova.';
        scan.textContent = 'Skúsiť znova';
        manifest = null;
      }
    } finally {
      clearTimeout(timeout);
      if (state.cloud !== group) dispose(group);
      if (pending === job) {
        pending = null;
        scan.disabled = false;
      }
    }
  };
  return (b, root) => {
    pending?.abort();
    pending = null;
    if (state) {
      state.root.visible = true;
      dispose(state.cloud);
    }
    state = { b, root, cloud: null };
    show(false);
  };
}
