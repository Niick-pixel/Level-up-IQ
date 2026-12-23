// The Forty score as a card: the number, the shape, the lowest part and one thing to do about it.
import { h } from './dom.js';
import { sheet, pill, nothing } from './kit.js';
import { radarChart } from './charts.js';
import { PARTS } from '../../shared/score.js';

const say = (r) => r.parts.map((p) => `${p.name} ${p.value ?? 'not enough days yet'}`).join(', ');

const explain = (r) => sheet((close) => [h('h2', {}, 'How the score is made'),
  h('p', { class: 'muted' }, 'The plain average of these parts, over the last four weeks. A part counts once there’s enough of it; nothing is guessed.'),
  h('div', { class: 'scroll' }, r.parts.map((p) => h('div', { class: 'score-part' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, p.name), h('span', { class: 'figure' }, p.value === null ? '–' : String(p.value))),
    h('div', { class: 'meter' }, h('div', { style: { width: `${p.value ?? 0}%` } })), h('div', { class: 'small muted' }, p.why, p.value === null ? ' Not enough yet.' : '')))),
  h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'Close'))], { label: 'How the score is made', cls: 'wide' });

export const scoreCard = (r) => r.score === null ? nothing(`${r.known} of ${PARTS} parts have enough days.`, pill('How?', () => explain(r), { 'aria-label': 'How the score is made' })) : h('div', { class: 'score' },
  h('div', { class: 'score-top' }, h('div', { class: 'figure' }, String(r.score)), h('div', { class: 'label' }, 'out of 100, last four weeks'), pill('How?', () => explain(r), { cls: 'ghost', 'aria-label': 'How the score is made' })),
  radarChart(r.parts, `Forty score: ${say(r)}`),
  r.low ? h('p', { class: 'score-low' }, h('b', {}, `Lowest: ${r.low.name}, ${r.low.value}. `), r.low.raise) : null);
