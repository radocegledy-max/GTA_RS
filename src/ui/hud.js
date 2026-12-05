/**
 * Heads-up display: location, clock, speed, prompt, toast and the rotating minimap.
 */
import { drawNav } from './navdata.js';

const $ = (id) => document.getElementById(id);

export function createHud(nav) {
  const el = {
    place: $('hud-place'), sub: $('hud-sub'), clock: $('hud-clock'), speed: $('hud-speed'), speedBox: $('hud-speedbox'),
    prompt: $('hud-prompt'), toast: $('hud-toast'), mini: $('minimap'), fps: $('hud-fps'),
  };
  const ctx = el.mini.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const size = el.mini.clientWidth || 168;
  el.mini.width = el.mini.height = size * dpr;
  let toastTimer = 0;
  let slow = 0;
  let mini = 0;

  return {
    toast(text, seconds = 3) {
      el.toast.textContent = text;
      el.toast.classList.add('on');
      toastTimer = seconds;
    },
    prompt(text) {
      el.prompt.textContent = text || '';
      el.prompt.classList.toggle('on', !!text);
    },
    setClock(hour) {
      const h = Math.floor(hour), m = Math.round((hour - h) * 60);
      el.clock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    },
    update(dt, { x, z, yaw, speedKmh, driving, fps, slots }) {
      if (toastTimer > 0 && (toastTimer -= dt) <= 0) el.toast.classList.remove('on');
      el.speedBox.classList.toggle('on', driving);
      if (driving) el.speed.textContent = String(Math.round(Math.abs(speedKmh)));

      if ((slow -= dt) <= 0) {
        slow = 0.5;
        el.place.textContent = nav.streetAt(x, z) || 'Rimavská Sobota';
        el.fps.textContent = `${fps} fps`;
      }
      if ((mini -= dt) > 0) return;
      mini = 0.066;
      const w = el.mini.width, range = driving ? 260 : 150, scale = w / (range * 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#1b2430';
      ctx.fillRect(0, 0, w, w);
      ctx.translate(w / 2, w / 2);
      ctx.rotate(yaw + Math.PI); // view direction points up
      ctx.scale(scale, scale);
      ctx.translate(-x, -z);
      const r = range * 1.45;
      drawNav(ctx, nav, [x - r, z - r, x + r, z + r], scale, { minor: !driving });
      for (const s of slots || []) {
        ctx.fillStyle = '#ff5d73';
        ctx.fillRect(s.x - 3 / scale, s.z - 3 / scale, 6 / scale, 6 / scale);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(w / 2, w / 2);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -8 * dpr);
      ctx.lineTo(6 * dpr, 7 * dpr);
      ctx.lineTo(0, 3.5 * dpr);
      ctx.lineTo(-6 * dpr, 7 * dpr);
      ctx.closePath();
      ctx.fill();
    },
  };
}
