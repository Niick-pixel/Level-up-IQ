// Controls are quiet at rest and become a lens while pressed. In the bar and in a row of choices the
// lens can be dragged: let go over another choice to pick it.
import { h } from './dom.js';
import { glass, release } from './glass/lens.js';
import { level, calm } from './glass/quality.js';

const PRESSED = '.btn, .icon-btn, .dock a, .segmented button, .chip, .now-tab';
const GROW = 7;

export function startPress() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.(PRESSED);
    if (!b || e.button || b.disabled || level() !== 'full' || calm.matches) return;
    const r = b.getBoundingClientRect();
    if (r.width > 420) return;
    const row = b.closest('.dock, .segmented'); const box = row?.getBoundingClientRect();
    const [w, tall] = [r.width + GROW * 2, r.height + GROW * 2];
    const el = h('div', { class: 'press-lens', 'aria-hidden': 'true', style: { left: `${r.left - GROW}px`, top: `${r.top - GROW}px`, width: `${w}px`, height: `${tall}px`, borderRadius: `calc(${getComputedStyle(b).borderTopLeftRadius} + ${GROW}px)` } });
    (b.closest('dialog') || document.body).append(el);
    glass(el, { rim: tall / 2, depth: 20, blur: 0.3, zoom: 0.1 });
    let moved = false;
    const move = (ev) => {
      if (!row) return;
      if (Math.abs(ev.clientX - e.clientX) > 6) moved = true;
      if (moved) el.style.left = `${Math.min(box.right - w + GROW, Math.max(box.left - GROW, ev.clientX - w / 2))}px`;
    };
    const up = (ev) => {
      for (const [t, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) removeEventListener(t, f);
      el.classList.add('leaving');
      setTimeout(() => { release(el); el.remove(); }, 200);
      if (!moved || ev.type !== 'pointerup') return;
      const x = Math.min(box.right - 8, Math.max(box.left + 8, ev.clientX));
      const to = [...row.querySelectorAll('a, button')].find((c) => { const q = c.getBoundingClientRect(); return x >= q.left && x <= q.right; });
      if (to && to !== b) to.click();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  document.addEventListener('dragstart', (e) => { if (e.target.closest?.('.dock')) e.preventDefault(); }); // links would drag themselves
}
