/**
 * Ad surfaces in the world.
 *
 * A *slot* is a physical surface (position, size, zone). A *campaign* is what an advertiser shows
 * on a slot between two dates. Slots without a running campaign show a house ad offering the space.
 * Data comes from the API when a database is configured, otherwise from the static /world/ads.json.
 */
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

export function isActive(campaign, today = new Date().toISOString().slice(0, 10)) {
  return (!campaign.from || campaign.from <= today) && (!campaign.to || campaign.to >= today);
}

function creativeTexture(c, w, h) {
  const canvas = document.createElement('canvas');
  const px = 256;
  canvas.width = Math.round(Math.min(2048, Math.max(256, (w / h) * px * 2)));
  canvas.height = px * 2;
  const g = canvas.getContext('2d');
  g.fillStyle = c.bg || '#12202e';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = c.fg || '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fit = (text, weight, size, y) => {
    g.font = `${weight} ${size}px system-ui, "Segoe UI", Roboto, sans-serif`;
    const width = g.measureText(text).width;
    if (width > canvas.width * 0.9) g.font = `${weight} ${Math.floor((size * canvas.width * 0.9) / width)}px system-ui, "Segoe UI", Roboto, sans-serif`;
    g.fillText(text, canvas.width / 2, y);
  };
  fit(c.title || '', 800, c.subtitle ? 150 : 180, canvas.height * (c.subtitle ? 0.4 : 0.5));
  if (c.subtitle) fit(c.subtitle, 500, 64, canvas.height * 0.72);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const HOUSE_AD = { title: 'VAŠA REKLAMA TU', subtitle: 'Voľná plocha na prenájom', bg: '#f4f1ea', fg: '#1d2733' };

export async function loadAds(url) {
  for (const source of ['/api/ads', url]) {
    try {
      const res = await fetch(source, { headers: { accept: 'application/json' } });
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) continue;
      const data = await res.json();
      if (Array.isArray(data.slots)) return { slots: data.slots, campaigns: data.campaigns || [], source };
    } catch {
      /* try the next source */
    }
  }
  return { slots: [], campaigns: [], source: null };
}

export function createAdSurfaces({ engine, physics, data }) {
  const root = new THREE.Group();
  root.name = 'ads';
  engine.scene.add(root);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.6, metalness: 0.5 });
  const entries = new Map();
  let night = 0;

  function campaignFor(slotId) {
    return data.campaigns.find((c) => c.slot === slotId && isActive(c)) || null;
  }

  function build(slot) {
    remove(slot.id);
    const campaign = campaignFor(slot.id);
    const creative = campaign || HOUSE_AD;
    const group = new THREE.Group();
    const ground = physics.groundBelow(slot.x, 500, slot.z) ?? 0;
    const centreY = (slot.mount === 'wall' ? slot.baseY ?? ground : ground) + slot.y;
    group.position.set(slot.x, centreY, slot.z);
    group.rotation.y = slot.heading;

    const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 });
    const apply = (tex) => {
      mat.map = tex;
      mat.emissiveMap = tex;
      mat.needsUpdate = true;
    };
    apply(creativeTexture(creative, slot.w, slot.h));
    if (campaign?.image) {
      loader.load(campaign.image, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        apply(tex);
      });
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(slot.w, slot.h), mat);
    face.position.z = 0.07;
    face.userData.slotId = slot.id;
    const back = new THREE.Mesh(new THREE.BoxGeometry(slot.w + 0.16, slot.h + 0.16, 0.12), frameMat);
    back.castShadow = true;
    group.add(back, face);
    if (slot.mount !== 'wall') {
      const legH = centreY - slot.h / 2 - ground + 0.3;
      for (const sx of slot.w > 3 ? [-slot.w * 0.32, slot.w * 0.32] : [0]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, legH, 0.16), frameMat);
        leg.position.set(sx, -slot.h / 2 - legH / 2 + 0.05, -0.02);
        leg.castShadow = true;
        group.add(leg);
      }
    }
    root.add(group);
    const normal = new THREE.Vector3(Math.sin(slot.heading), 0, Math.cos(slot.heading));
    entries.set(slot.id, { slot, campaign, group, face, mat, normal, centre: group.position.clone().addScaledVector(normal, 0.08) });
    mat.emissiveIntensity = night * 0.55;
  }

  function remove(id) {
    const e = entries.get(id);
    if (!e) return;
    e.group.traverse((o) => {
      if (o.isMesh && o.material === e.mat) {
        e.mat.map?.dispose();
        e.mat.dispose();
      }
      if (o.isMesh) o.geometry.dispose();
    });
    e.group.removeFromParent();
    entries.delete(id);
  }

  for (const slot of data.slots) build(slot);

  return {
    data,
    entries,
    root,
    rebuild(slot) {
      build(slot);
    },
    remove(id) {
      remove(id);
      data.slots = data.slots.filter((s) => s.id !== id);
    },
    add(slot) {
      data.slots.push(slot);
      build(slot);
    },
    setNight(v) {
      night = v;
      for (const e of entries.values()) e.mat.emissiveIntensity = v * 0.55;
    },
    /** Meshes that can be clicked. */
    faces() {
      return [...entries.values()].map((e) => e.face);
    },
  };
}
