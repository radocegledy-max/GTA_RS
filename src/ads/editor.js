/**
 * Owner's tool for ad inventory: place a slot in front of you or on the wall you are looking at,
 * resize it, see its measured numbers for this visit, export the inventory as JSON.
 * Saving to the server needs the admin token (kept in this tab only).
 */
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);

export function createAdEditor({ engine, physics, surfaces, tracker, hud, getPose, raycastRoots }) {
  const panel = $('ads-panel');
  const list = $('ads-list');
  const form = $('ads-form');
  const raycaster = new THREE.Raycaster();
  let open = false;
  let selected = null;
  let refreshIn = 0;

  const slug = () => `plocha-${Date.now().toString(36)}`;

  function select(id) {
    selected = id;
    const slot = surfaces.data.slots.find((s) => s.id === id);
    form.classList.toggle('on', !!slot);
    if (!slot) return;
    for (const f of ['name', 'w', 'h', 'y', 'zone']) $(`ads-${f}`).value = slot[f] ?? '';
    $('ads-heading').value = Math.round(THREE.MathUtils.radToDeg(slot.heading));
    render();
  }

  function render() {
    list.innerHTML = '';
    for (const slot of surfaces.data.slots) {
      const t = tracker.totals.get(slot.id) || { impressions: 0, seconds: 0, clicks: 0 };
      const row = document.createElement('button');
      row.className = `ads-row${slot.id === selected ? ' sel' : ''}`;
      row.innerHTML = '<b></b><small></small>';
      row.firstChild.textContent = slot.name || slot.id;
      row.lastChild.textContent = `zóna ${slot.zone || '–'} · ${t.impressions} videní · ${Math.round(t.seconds)} s · ${t.clicks} klikov`;
      row.addEventListener('click', () => select(slot.id));
      list.appendChild(row);
    }
    if (!surfaces.data.slots.length) list.innerHTML = '<p class="ads-empty">Zatiaľ žiadne plochy. Postav sa na miesto a pridaj prvú.</p>';
  }

  function addFreestanding() {
    const { pos, yaw } = getPose();
    const x = pos.x + Math.sin(yaw) * 8, z = pos.z + Math.cos(yaw) * 8;
    const slot = { id: slug(), name: 'Nová plocha', mount: 'billboard', x: +x.toFixed(2), z: +z.toFixed(2), y: 3.4, heading: +(yaw + Math.PI).toFixed(3), w: 5.1, h: 2.4, zone: 'B' };
    surfaces.add(slot);
    select(slot.id);
  }

  function addOnWall() {
    raycaster.setFromCamera(new THREE.Vector2(0, 0.12), engine.camera);
    const hits = raycaster.intersectObjects(raycastRoots(), true).filter((h) => h.face && h.object.userData.surface === 'wall' || h.object.parent?.name?.startsWith?.('layer:'));
    const hit = hits[0];
    if (!hit || !hit.face) return hud.toast('Namier stred obrazovky na stenu budovy (do 80 m)');
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (Math.abs(n.y) > 0.5 || hit.distance > 80) return hud.toast('Toto nie je zvislá stena v dosahu');
    const ground = physics.groundBelow(hit.point.x + n.x, hit.point.y + 50, hit.point.z + n.z) ?? hit.point.y;
    const slot = {
      id: slug(), name: 'Nová plocha na stene', mount: 'wall',
      x: +(hit.point.x + n.x * 0.1).toFixed(2), z: +(hit.point.z + n.z * 0.1).toFixed(2),
      baseY: +ground.toFixed(2), y: +Math.max(2.2, hit.point.y - ground).toFixed(2),
      heading: +Math.atan2(n.x, n.z).toFixed(3), w: 4, h: 2, zone: 'A',
    };
    surfaces.add(slot);
    select(slot.id);
  }

  function applyForm() {
    const slot = surfaces.data.slots.find((s) => s.id === selected);
    if (!slot) return;
    slot.name = $('ads-name').value.trim() || slot.id;
    slot.zone = $('ads-zone').value;
    slot.w = THREE.MathUtils.clamp(parseFloat($('ads-w').value) || slot.w, 0.5, 30);
    slot.h = THREE.MathUtils.clamp(parseFloat($('ads-h').value) || slot.h, 0.3, 15);
    slot.y = THREE.MathUtils.clamp(parseFloat($('ads-y').value) || slot.y, 0.3, 60);
    slot.heading = THREE.MathUtils.degToRad(parseFloat($('ads-heading').value) || 0);
    surfaces.rebuild(slot);
    render();
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ version: 1, slots: surfaces.data.slots, campaigns: surfaces.data.campaigns }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ads.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function saveToServer() {
    const token = $('ads-token').value.trim();
    if (!token) return hud.toast('Zadaj administrátorský token');
    const res = await fetch('/api/ads', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ slots: surfaces.data.slots, campaigns: surfaces.data.campaigns }),
    }).catch(() => null);
    hud.toast(res?.ok ? 'Uložené na server' : `Uloženie zlyhalo (${res ? res.status : 'server nedostupný'})`, 5);
  }

  $('ads-add').addEventListener('click', addFreestanding);
  $('ads-add-wall').addEventListener('click', addOnWall);
  $('ads-export').addEventListener('click', exportJson);
  $('ads-save').addEventListener('click', saveToServer);
  $('ads-close').addEventListener('click', () => api.toggle(false));
  $('ads-delete').addEventListener('click', () => {
    if (!selected) return;
    surfaces.remove(selected);
    select(null);
    render();
  });
  form.addEventListener('change', applyForm);

  const api = {
    get open() {
      return open;
    },
    toggle(force) {
      open = force ?? !open;
      panel.classList.toggle('on', open);
      if (open) render();
    },
    /** Click on an ad face while the editor is open selects it. Returns true when handled. */
    pick(ray) {
      const hit = ray.intersectObjects(surfaces.faces(), false)[0];
      if (!hit) return false;
      select(hit.object.userData.slotId);
      return true;
    },
    update(dt) {
      if (open && (refreshIn -= dt) <= 0) {
        refreshIn = 2;
        render();
      }
    },
  };
  return api;
}
