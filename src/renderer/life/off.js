// Days off: ill, on holiday, or just a rest. Habits wait; medicine and plans go on.
import { h, fill, plural } from '../ui/dom.js';
import { sheet, iconButton } from '../ui/kit.js';
import { act, field, nice, undoToast } from './forms.js';

const life = window.api.life;
const WHY = ['Holiday', 'Ill', 'Rest'];
export const offText = (off) => `Day off${off?.why ? `: ${off.why.toLowerCase()}` : ''}`;
const span = (r) => (r.from === r.to ? nice(r.from) : `${nice(r.from)} to ${nice(r.to)}`);

export async function daysOff(today, from = today) {
  let ranges = await life.daysOff();
  await sheet((close) => {
    const a = h('input', { type: 'date', value: from, required: true, autofocus: true, 'aria-label': 'First day off' }); const b = h('input', { type: 'date', value: from, required: true, 'aria-label': 'Last day off' });
    a.addEventListener('change', () => { if (a.value && b.value < a.value) b.value = a.value; });
    let why = ''; const chips = WHY.map((w) => h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: () => { why = why === w ? '' : w; chips.forEach((c, i) => c.setAttribute('aria-pressed', String(WHY[i] === why))); } }, w));
    const list = h('div', { class: 'items scroll' });
    const show = async () => { ranges = await life.daysOff(); fill(list, ranges.map((r) => h('div', { class: 'item' }, h('span', { class: 'name' }, span(r), h('span', { class: 'label' }, [r.why, r.days > 1 && plural(r.days, 'day')].filter(Boolean).join(', '))),
      iconButton('close', `Not off after all: ${span(r)}`, act(async () => { const gone = await life.dropDaysOff(r.from, r.to); undoToast('Not a day off any more.', async () => { await life.addDaysOff(r.from, r.to, r.why); }); if (gone) await show(); }), { class: 'icon-btn mini' })))); };
    show();
    return h('form', { class: 'med-form', onsubmit: act(async (e) => { e.preventDefault(); const { days, added } = await life.addDaysOff(a.value, b.value, why); close(true); undoToast(days === 1 ? `${nice(a.value)} is a day off. Your runs wait.` : `${plural(days, 'day')} off. Your runs wait.`, () => life.putBackDaysOff(added)); }) },
      h('h2', {}, 'Days off'), h('p', { class: 'muted' }, 'Ill, away, or resting? No habit is due on a day off: your runs wait, and the day leaves the percentages. What you do anyway still counts. Medicine and plans go on as usual.'),
      h('div', { class: 'two' }, field('From', a), field('To', b)), h('div', { class: 'row chips', role: 'group', 'aria-label': 'Why (optional)', style: { margin: '10px 0' } }, chips), list,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Close'), h('button', { class: 'btn primary', type: 'submit' }, 'Take off')));
  }, { label: 'Days off' });
}
