// Today. For now it holds the date hero; the plan, medicine and the other tiles join in Phases 3 and 4.
import { h } from '../ui/dom.js';
import { motion } from '../ui/motion.js';
import { ring } from '../ui/kit.js';
import { dateFacts } from '../../shared/date-facts.js';

export function dateHero(now = new Date()) {
  const f = dateFacts(now);
  return h('section', { class: 'frost date-hero', 'aria-label': 'Date' },
    h('div', { class: 'figure day' }, String(f.day)),
    h('div', { class: 'when' },
      h('h1', {}, `${f.weekday}, ${f.month}`),
      h('p', { class: 'hello' }, f.hello)),
    ring(f.share, `${f.year} so far`,
      h('div', { class: 'figure' }, String(f.left)),
      h('div', { class: 'label' }, f.left === 1 ? 'day left' : 'days left')));
}

export function renderToday(view) {
  const page = h('div', { class: 'life' });
  let shown = '';
  const draw = () => {
    const now = new Date();
    const key = `${now.toDateString()} ${dateFacts(now).hello}`;
    if (key === shown) return;
    shown = key;
    page.replaceChildren(dateHero(now));
    motion.settle(page.children);
  };
  draw();
  view.append(page);
  const timer = setInterval(draw, 30 * 1000); // a new day appears by itself
  return () => clearInterval(timer);
}
