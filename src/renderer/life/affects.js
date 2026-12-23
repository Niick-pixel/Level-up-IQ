// "What affects what": your days in groups, and how the rest of the day went in each.
import { h, fill } from '../ui/dom.js';
import { segmented } from '../ui/kit.js';
import { buckets, OUTCOMES, FEW } from '../../shared/buckets.js';

function verdict(b, o) {
  if (!b.enough) { const [x, y] = [b.rows[0], b.rows.at(-1)]; const need = [x, y].filter((r) => r.few).map((r) => `${FEW - r.n} more for “${r.name}”`); return h('p', { class: 'small muted' }, `Too few days to say. Needs ${need.join(' and ')}.`); }
  const scale = o.max || Math.max(...b.rows.map((r) => r.avg || 0), 1); const gap = Math.abs(b.gap) / scale;
  if (gap < 0.06) return h('p', { class: 'small' }, `${o.name} is about the same either way.`);
  const hi = b.gap > 0 ? b.rows.at(-1) : b.rows[0]; const lo = b.gap > 0 ? b.rows[0] : b.rows.at(-1);
  return h('p', { class: 'small' }, h('b', {}, `${o.name} is higher with “${hi.name.toLowerCase()}”`), `: ${o.say(hi.avg)} against ${o.say(lo.avg)}.`);
}

function group(b, o) {
  const top = o.max || Math.max(...b.rows.map((r) => r.avg || 0), 1);
  return h('section', { class: 'affect', 'aria-label': b.name }, h('h3', {}, b.name), b.rows.map((r) => h('div', { class: `bucket ${r.few ? 'few' : ''}` }, h('div', { class: 'row' }, h('span', { class: 'grow small' }, r.name), h('span', { class: 'figure' }, r.avg === null ? '–' : o.say(r.avg)), h('span', { class: 'label' }, `${r.n} d`)),
    h('div', { class: 'meter' }, h('div', { style: { width: `${((r.avg || 0) / top) * 100}%` } })))), verdict(b, o));
}

/** days: { date: {...} } from the last year. */
export function affects(days, value = 'mood') {
  const box = h('div', { class: 'affects' }); let now = value;
  const draw = () => { const o = OUTCOMES.find((x) => x.id === now); fill(box, buckets(days, o).map((b) => group(b, o))); };
  const pick = segmented({ label: 'Compare', options: OUTCOMES.map((o) => [o.id, o.name]), value, onChange: (v) => { now = v; draw(); } });
  draw();
  return h('div', {}, h('div', { class: 'row affects-head' }, h('span', { class: 'small muted grow' }, 'Averages from your last 12 months. Things that go together don’t have to cause each other. Medicine is never part of this.'), pick), box);
}
