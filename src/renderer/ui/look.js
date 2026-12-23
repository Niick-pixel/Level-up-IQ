// Applies Personalization: accents, how clear the glass is, corners, spacing, typeface, background.
import { state } from '../state.js';
import { fitAccent } from '../../shared/colour.js';
import { cleanLook } from '../../shared/look.js';
import { setClarity } from './glass/lens.js';
import { refresh } from './glass/aurora.js';

const root = document.documentElement;
const MINE = ['--accent', '--accent-ink', '--chart-1', '--tint-a', '--tint-b', '--lens-dim', '--r', '--pill', '--gap', '--gap-n'];

/** `look` can be a change that isn't saved yet, for a live preview. */
export function applyLook(look = state.settings?.look) {
  const l = cleanLook(look);
  for (const p of MINE) root.style.removeProperty(p);
  const css = getComputedStyle(root); const v = (n) => css.getPropertyValue(n).trim();
  const set = {};
  const c = l.clarity / 100;
  for (const [layer, clear] of [['--tint-a', '--clear-a'], ['--tint-b', '--clear-b'], ['--lens-dim', '--clear-lens']]) {
    const [r, g, b, a] = v(layer).match(/[\d.]+/g).map(Number);
    set[layer] = `rgba(${r}, ${g}, ${b}, ${(a + (Number(v(clear)) - a) * c).toFixed(3)})`;
  }
  const own = root.dataset.space === 'gym' ? l.accentGym : l.accentLife;
  if (own) {
    const { accent, ink } = fitAccent(own, [v('--solid'), v('--bg-2')]);
    Object.assign(set, { '--accent': accent, '--accent-ink': ink, '--chart-1': accent });
  }
  Object.assign(set, { '--r': l.radius / 100, '--pill': l.radius >= 70 ? '999px' : `${Math.round(4 + l.radius * 0.18)}px`, '--gap': `${Math.round(14 * l.space / 100)}px`, '--gap-n': Math.round(14 * l.space / 100) });
  for (const [k, x] of Object.entries(set)) root.style.setProperty(k, x);
  root.dataset.type = l.type;
  root.dataset.backdrop = l.backdrop;
  setClarity(c); root.style.setProperty('--clear', c);
  refresh();
}
