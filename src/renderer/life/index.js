// The Life space: its pages, its navigation and its search.
import { h } from '../ui/dom.js';
import { renderToday } from './today.js';
import { renderMeds } from './meds.js';
import { renderWeek } from './week.js';
import { renderYear } from './year.js';

// A page joins the menu when it works. The Preview also lists the ones still to come, so the whole
// menu can be judged, and says so plainly when you open one.
const PAGES = [
  { id: 'today', label: 'Today', render: renderToday },
  { id: 'week', label: 'Week', render: renderWeek },
  { id: 'year', label: 'Year', render: renderYear },
  { id: 'maps', label: 'Maps', phase: 6 },
  { id: 'notes', label: 'Notes', phase: 6 },
  { id: 'meds', label: 'Meds', render: renderMeds },
  { id: 'me', label: 'Me', phase: 6 },
];
const unbuilt = (p) => (view) => {
  view.append(h('div', { class: 'page' }, h('h1', {}, p.label), h('div', { class: 'tint', style: { padding: '22px 24px' } },
    h('p', {}, `${p.label} is not built yet. It belongs to Phase ${p.phase}.`),
    h('p', { class: 'muted', style: { margin: 0 } }, 'Only the Preview shows this page, so you can judge the whole menu. The released app lists a page once it works.'))));
};

export function life({ dev }) {
  const pages = PAGES.filter((p) => p.render || dev);
  return {
    nav: pages.map((p) => ({ id: p.id, label: p.label, href: `#/life/${p.id}` })),
    routes: pages.map((p) => [new RegExp(`^/life/${p.id}$`), p.id, p.render || unbuilt(p)]),
    search: async (q) => pages.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).map((p) => ({ label: p.label, kind: 'Page', href: `#/life/${p.id}` })),
  };
}
