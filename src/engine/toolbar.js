// Run after liveWeather has mounted its switch. Move the original controls
// so game listeners, active states and the Open-Meteo attribution stay intact.
export function installToolbar() {
  const toolbar = document.querySelector('.hud-top');
  const more = toolbar.querySelector('#tb-more');
  const menu = toolbar.querySelector('#tb-menu');
  const meta = toolbar.querySelector('.hud-meta-pill');
  const weather = toolbar.querySelector('#tb-weather');
  const info = weather.querySelector('.wx-info');
  const forecast = document.createElement('div');
  forecast.className = 'tb-forecast';
  forecast.append(info, weather.querySelector('.wx-source'));
  const options = [...menu.querySelectorAll('[data-fit]')];

  function fitOptions(limit) {
    more.before(...options);
    for (let i = options.length - 1; i >= 0; i--) {
      if (meta.getBoundingClientRect().right <= limit) return;
      menu.prepend(options[i]);
    }
  }

  function fit() {
    if (!toolbar.offsetWidth) return;
    const active = document.activeElement;
    const limit = toolbar.getBoundingClientRect().right;
    forecast.hidden = !info.textContent;
    weather.after(forecast);
    // Drop secondary actions in reverse priority. The weather switch stays
    // on the bar even if its full report only fits inside the dropdown.
    fitOptions(limit);
    if (meta.getBoundingClientRect().right > limit) {
      menu.append(forecast);
      fitOptions(limit);
    }
    if (toolbar.contains(active) && document.activeElement !== active) {
      (menu.hidden && menu.contains(active) ? more : active).focus({preventScroll: true});
    }
  }

  const size = new ResizeObserver(fit);
  for (const el of [toolbar, meta, weather, toolbar.querySelector('#tb-mood')]) size.observe(el);
  new MutationObserver(fit).observe(info, {childList: true, characterData: true, subtree: true});
  fit();

  function toggle(open, focus = false) {
    menu.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    if (open) menu.scrollTop = 0;
    if (focus) (open ? menu.querySelector('.hud-btn') : more).focus();
  }

  more.addEventListener('click', e => toggle(menu.hidden, !e.detail));
  menu.addEventListener('click', e => {
    if (e.target.closest('button,a')) toggle(false, !e.detail);
  });
  const dismiss = e => {
    if (!menu.hidden && !menu.contains(e.target) && !more.contains(e.target)) toggle(false);
  };
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('click', dismiss, true);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !menu.hidden) {
      e.stopPropagation();
      toggle(false, true);
    } else if (e.key === 'F10' && !e.shiftKey && toolbar.offsetWidth) {
      e.preventDefault();
      toggle(menu.hidden, true);
    }
  }, true);

  // Gameplay binds Tab to vehicle switching and Space to jumping. Only
  // reserve these keys when navigating the toolbar with the keyboard.
  toolbar.addEventListener('keydown', e => {
    if (e.key === 'Tab' || e.key === ' ' || e.key === 'Enter') e.stopPropagation();
    if (e.target === more && e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      toggle(true, true);
    } else if (menu.contains(e.target) && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const items = [...menu.querySelectorAll('button,a')].filter(el => el.offsetWidth);
      const next = items.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
      const index = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (next + items.length) % items.length;
      items[index].focus();
    } else if (!menu.hidden && /^Key[IBMCNLVGRP]$/.test(e.code)) {
      toggle(false);
    }
  });
  toolbar.addEventListener('click', e => {
    if (e.detail && menu.hidden && toolbar.contains(document.activeElement)) document.activeElement.blur();
  });
}
