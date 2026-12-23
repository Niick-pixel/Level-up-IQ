// How Forty uses the glass kit (glass.js and glass.css next to this file, which stay as they are).
//   glassTabs({ label, onPick })   a switch with a moving lens; .fill(items), .set(value or null)
//   floatGlass(el, options)        a bar, a button, a panel or a dialog; returns the kit's handle
import { h, fill } from '../dom.js';
import { glass, light, adapt, glassSwitch } from './glass.js';

export const SHEET = { depth: 46, bezel: 38, blur: 18 };

/** Dialogs and panels are nearly solid in the theme's own colour, so they take its tone. adapt() can't be
    taken back, and they open again and again: each one would stay in memory. */
export function floatGlass(el, options) {
  const g = glass(el, options);
  if (el.classList.contains('lg-sheet')) el.dataset.on = getComputedStyle(document.documentElement).colorScheme === 'light' ? 'light' : 'dark';
  else if (el.classList.contains('lg-tint')) el.dataset.on = 'dark'; // it has a strong colour of its own: the edge for pale glass made its ring look jagged
  else adapt(el);
  return g;
}

/** The kit's switch has no destroy(), so its two pieces are taken out here when a switch is replaced. */
function drop(root) {
  for (const el of root.querySelectorAll('.lg')) {
    const old = el.style.getPropertyValue('--lg-lens').match(/#(lg-\d+)/)?.[1];
    glass(el).destroy(); if (old) document.getElementById(old)?.remove();
  }
}

/** items: [{ value, label, icon?, title? }]. A pick always tells, also the one you're on: it leads back to its page. */
export function glassTabs({ label, cls = '', onPick }) {
  const el = h('span', { class: `lg-tabs ${cls}`.trim() }); let root = null; let sw = null; let items = [];
  const at = () => [...root.querySelectorAll('button')].findIndex((b) => b.getAttribute('aria-checked') === 'true');
  const tell = () => { root.classList.remove('none'); onPick(items[at()].value); };
  return {
    el,
    now: () => (!root || root.classList.contains('none') ? null : items[at()]?.value),
    fill(next) {
      if (root) drop(root);
      items = next;
      root = h('div', { class: 'lg-switch none', role: 'radiogroup', 'aria-label': label }, h('span', { class: 'lg-bar' }),
        items.map((x, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'data-value': x.value, title: x.title || null }, x.icon || null, h('span', {}, x.label))), h('span', { class: 'lg-thumb', 'aria-hidden': 'true' }));
      root.style.setProperty('--n', items.length); fill(el, root); sw = glassSwitch(root); adapt(root.querySelector('.lg-bar'));
      // after the kit's own listeners, which have moved the choice by now
      let down = false;
      root.addEventListener('pointerdown', () => { down = true; });
      root.addEventListener('pointerup', () => { if (down) { down = false; tell(); } });
      root.addEventListener('click', (e) => { if (e.detail === 0 && e.target.closest('button')) tell(); });
      root.addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) tell(); });
    },
    set(value) {
      const i = items.findIndex((x) => x.value === value); const none = i < 0; const was = root.classList.contains('none');
      root.classList.toggle('none', none);
      if (none) return;
      if (at() !== i) sw.choose(i, was);
      sw.choose(i, was); // the names have their new widths now, so this aims at the right place
    },
  };
}

/** The kit knows light and dark; Forty has five themes. Its cards read this from body, its bars from the wallpaper. */
export function setTone() {
  const tone = getComputedStyle(document.documentElement).colorScheme === 'light' ? 'light' : 'dark';
  document.body.dataset.theme = tone; document.getElementById('wallpaper').dataset.tone = tone;
  dispatchEvent(new Event('resize')); // the bars decide again whether they sit on light or dark
}

export function startGlass() { light(); setTone(); }
