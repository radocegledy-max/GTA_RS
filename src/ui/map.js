/**
 * Full-screen city map: click anywhere to travel there, or pick a place from the list.
 */
import { drawNav } from './navdata.js';

export function createMap(nav, { span, onTravel, getPlayer, getSlots }) {
  const modal = document.getElementById('map-modal');
  const canvas = document.getElementById('map-canvas');
  const list = document.getElementById('map-list');
  const ctx = canvas.getContext('2d');
  let open = false;
  // The city proper is smaller than the world: frame the built-up area.
  const view = { cx: -80, cz: 340, half: 2150 };

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const scale = Math.min(canvas.width, canvas.height) / (view.half * 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#18202b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-view.cx, -view.cz);
    drawNav(ctx, nav, [-span, -span, span, span], scale);
    for (const m of nav.memorials) {
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath();
      ctx.arc(m.x, m.z, 4 / scale, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of getSlots()) {
      ctx.fillStyle = '#ff5d73';
      ctx.fillRect(s.x - 4 / scale, s.z - 4 / scale, 8 / scale, 8 / scale);
    }
    const p = getPlayer();
    ctx.fillStyle = '#4cc9f0';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2 / scale;
    ctx.beginPath();
    ctx.arc(p.x, p.z, 7 / scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    canvas._scale = scale;
  }

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / rect.width;
    const x = ((e.clientX - rect.left) * dpr - canvas.width / 2) / canvas._scale + view.cx;
    const z = ((e.clientY - rect.top) * dpr - canvas.height / 2) / canvas._scale + view.cz;
    onTravel(x, z, 'Vybrané miesto');
  });

  const places = [
    ...nav.places.map((p) => ({ ...p, tag: 'budova' })),
    ...nav.memorials.map((p) => ({ ...p, tag: 'pamätník' })),
  ].sort((a, b) => a.name.localeCompare(b.name, 'sk'));
  for (const p of places) {
    const b = document.createElement('button');
    b.className = 'map-item';
    b.innerHTML = `<span></span><small>${p.tag}</small>`;
    b.firstChild.textContent = p.name;
    b.addEventListener('click', () => onTravel(p.x, p.z + 9, p.name));
    list.appendChild(b);
  }
  addEventListener('resize', () => open && draw());

  return {
    get open() {
      return open;
    },
    toggle(force) {
      open = force ?? !open;
      modal.classList.toggle('on', open);
      if (open) draw();
    },
  };
}
