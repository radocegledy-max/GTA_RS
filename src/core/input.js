/**
 * Unified input: keyboard + mouse, touch (virtual stick, look pad, buttons) and gamepad.
 * Game code reads `state` every frame and subscribes to one-shot actions with `on()`.
 */
const KEY_ACTIONS = {
  KeyE: 'interact', KeyF: 'interact', KeyM: 'map', KeyC: 'camera', KeyT: 'time', KeyB: 'ads', KeyR: 'reset', Escape: 'close',
};

export function createInput(canvas) {
  const state = { moveX: 0, moveY: 0, run: false, jump: false, handbrake: false, lookDX: 0, lookDY: 0, zoom: 0 };
  const keys = new Set();
  const handlers = {};
  const touch = { stick: null, look: null, moveX: 0, moveY: 0, buttons: {} };
  const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  const fire = (action) => (handlers[action] || []).forEach((fn) => fn());

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat && KEY_ACTIONS[e.code]) fire(KEY_ACTIONS[e.code]);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // Mouse: drag (or pointer lock) to look.
  let dragging = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') dragging = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && (dragging || document.pointerLockElement === canvas)) {
      state.lookDX += e.movementX;
      state.lookDY += e.movementY;
    }
  });
  canvas.addEventListener('wheel', (e) => {
    state.zoom += Math.sign(e.deltaY);
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch: left half = movement stick, right half = look.
  const stickEl = document.getElementById('touch-stick');
  const knobEl = document.getElementById('touch-knob');
  canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && !touch.stick) {
        touch.stick = { id: t.identifier, x: t.clientX, y: t.clientY };
        if (stickEl) {
          stickEl.style.left = `${t.clientX}px`;
          stickEl.style.top = `${t.clientY}px`;
          stickEl.classList.add('on');
        }
      } else if (!touch.look) {
        touch.look = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (touch.stick && t.identifier === touch.stick.id) {
        const dx = t.clientX - touch.stick.x, dy = t.clientY - touch.stick.y;
        const len = Math.hypot(dx, dy), max = 56;
        const k = len > max ? max / len : 1;
        touch.moveX = (dx * k) / max;
        touch.moveY = (-dy * k) / max;
        if (knobEl) knobEl.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      } else if (touch.look && t.identifier === touch.look.id) {
        state.lookDX += (t.clientX - touch.look.x) * 1.6;
        state.lookDY += (t.clientY - touch.look.y) * 1.6;
        touch.look.x = t.clientX;
        touch.look.y = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (touch.stick && t.identifier === touch.stick.id) {
        touch.stick = null;
        touch.moveX = touch.moveY = 0;
        if (stickEl) stickEl.classList.remove('on');
        if (knobEl) knobEl.style.transform = '';
      }
      if (touch.look && t.identifier === touch.look.id) touch.look = null;
    }
  };
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  // On-screen buttons: data-hold="run|jump|handbrake|gas|brake", data-action="interact|map|..."
  document.querySelectorAll('[data-hold]').forEach((el) => {
    const name = el.dataset.hold;
    const set = (v) => (e) => {
      touch.buttons[name] = v;
      el.classList.toggle('on', v);
      e.preventDefault();
    };
    el.addEventListener('pointerdown', set(true));
    el.addEventListener('pointerup', set(false));
    el.addEventListener('pointercancel', set(false));
    el.addEventListener('pointerleave', set(false));
  });
  document.querySelectorAll('[data-action]').forEach((el) => {
    el.addEventListener('click', (e) => {
      fire(el.dataset.action);
      el.blur();
      e.preventDefault();
    });
  });

  return {
    state,
    isTouch,
    on(action, fn) {
      (handlers[action] ||= []).push(fn);
    },
    /** Refresh the analogue state. Call once per frame before reading. */
    poll() {
      const k = (c) => (keys.has(c) ? 1 : 0);
      let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
      let y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
      x += touch.moveX;
      y += touch.moveY + (touch.buttons.gas ? 1 : 0) - (touch.buttons.brake ? 1 : 0);
      const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
      if (pad) {
        const dead = (v) => (Math.abs(v) < 0.15 ? 0 : v);
        x += dead(pad.axes[0] || 0);
        y += -dead(pad.axes[1] || 0) + (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
        state.lookDX += dead(pad.axes[2] || 0) * 14;
        state.lookDY += dead(pad.axes[3] || 0) * 10;
      }
      state.moveX = Math.max(-1, Math.min(1, x));
      state.moveY = Math.max(-1, Math.min(1, y));
      state.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || !!touch.buttons.run || !!pad?.buttons[1]?.pressed;
      state.jump = keys.has('Space') || !!touch.buttons.jump || !!pad?.buttons[0]?.pressed;
      state.handbrake = keys.has('Space') || !!touch.buttons.handbrake || !!pad?.buttons[0]?.pressed;
    },
    /** Consume accumulated look/zoom deltas. */
    takeLook() {
      const out = { dx: state.lookDX, dy: state.lookDY, zoom: state.zoom };
      state.lookDX = state.lookDY = state.zoom = 0;
      return out;
    },
  };
}
