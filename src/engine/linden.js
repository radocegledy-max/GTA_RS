import * as THREE from 'three';

// A six-metre section of crown. Generate it once for all the crossed cards.
// The local seed keeps the silhouette stable without changing the city RNG.
export function lindenTexture(maxAniso = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 80917;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const jitter = radius => (2 * rand() - 1) * radius;
  const leaf = new Path2D('M0 0 C-0.44 -0.2 -0.54 0.35 0 1 C0.48 0.45 0.5 -0.18 0 0');
  const fold = new Path2D('M0 0 C-0.44 -0.2 -0.54 0.35 0 1 Q0.08 0.5 0 0');
  const shoots = [];

  function twig(x, y, tx, ty, width) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + tx) / 2 + jitter(width * 3), (y + ty) / 2 + jitter(width * 3), tx, ty);
    ctx.lineWidth = width;
    ctx.strokeStyle = width > 3 ? '#493f29' : '#625531';
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  twig(508, 837, 489, 480, 14);
  // Nested whorls leave little openings between the outer boughs.
  for (let i = 0; i < 26; i++) {
    const angle = 2.4 * i + jitter(0.13);
    const radius = 400 * Math.sqrt((i + 1) / 26) + jitter(23);
    const x = 502 + Math.cos(angle) * radius;
    const y = 503 + Math.sin(angle) * radius;
    const base = Math.max(480, Math.min(832, 493 + 0.78 * (y - 285)));
    const jointX = (500 + x) * 0.5 + jitter(24);
    const jointY = (base + y) * 0.5 - 35;
    twig(489 + (base - 480) * 0.05, base, jointX, jointY, 6);
    twig(jointX, jointY, x, y, 4);
    const exposure = 0.24 + 0.33 * radius / 400 + jitter(0.18);
    for (let k = 0; k < 4; k++) {
      const a = angle + k * 1.57 + jitter(0.55);
      const d = 22 + rand() * 61;
      const tx = x + d * Math.cos(a), ty = y + d * Math.sin(a);
      twig(x, y, tx, ty, 2.3);
      shoots.push({ x: tx, y: ty, light: exposure + jitter(0.16) });
    }
  }

  // Dark leaf groups sit behind sunward tips. Offset the two halves of
  // each heart-shaped leaf in value to suggest a bent blade in sunlight.
  shoots.sort((a, b) => a.light - b.light);
  for (const shoot of shoots) {
    const r = 51 + rand() * 41;
    for (let i = 0; i < 106; i++) {
      const a = rand() * Math.PI * 2;
      const d = r * Math.sqrt(rand());
      const x = shoot.x + d * Math.cos(a), y = shoot.y + d * Math.sin(a) * 0.79;
      if (x < 24 || x > 1000 || y < 24 || y > 1000) continue;
      const light = shoot.light + (shoot.y - y) / r * 0.35 + (535 - y) / 2200 + jitter(0.23);
      const v = Math.max(0, Math.min(1, light));
      const size = 12 + rand() * 11;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(jitter(1.7) - 0.5 * Math.cos(a));
      ctx.scale(size * (0.53 + rand() * 0.72), size);
      ctx.fillStyle = `rgb(${28 + 144 * v} ${43 + 147 * v} ${22 + 61 * v + jitter(9)})`;
      ctx.fill(leaf);
      ctx.fillStyle = rand() < 0.5 ? 'rgba(255,235,144,.12)' : 'rgba(12,19,9,.21)';
      ctx.fill(fold);
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  return texture;
}
