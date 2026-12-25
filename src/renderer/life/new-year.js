// A new year in five short steps. Nothing is saved until the last one, and what you typed waits if you leave.
import { h, fill, plural, toast } from '../ui/dom.js';
import { segmented, pill, iconButton, checkCircle } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { pageHead } from '../ui/board.js';
import { act, undoToast } from './forms.js';
import { wheelPair } from './year.js';

const life = window.api.life;
const NAMES = ['Look back', 'Your word', 'Goals', 'Where you stand', 'First steps'];
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);

export async function renderNewYear(view) {
  const d = await life.newYear(); if (!d.year) { location.hash = '#/life/year'; return null; }
  const y = d.year; const key = `newyear.${y}`; let gone = false; let step = 0; let x = null;
  try { x = JSON.parse(localStorage.getItem(key)); } catch { /* starts fresh */ }
  x ||= { step: 0, word: d.now.word, goals: [...d.now.goals.map((g) => ({ ...g, what: 'keep' })), ...d.old.open.map((g) => ({ from: g.id, title: g.title, next: g.next, what: '', steps: true, projects: true }))], main: null, wheel: null, map: false };
  // what changed since you last typed here: a goal reached or removed doesn't come back from the draft
  x.goals = x.goals.filter((g) => (g.id ? d.now.goals.some((n) => n.id === g.id) : g.from ? d.old.open.some((o) => o.id === g.from) : true));
  x.goals.push(...d.now.goals.filter((n) => !x.goals.some((g) => g.id === n.id)).map((g) => ({ ...g, what: 'keep' })), ...d.old.open.filter((o) => !x.goals.some((g) => g.from === o.id)).map((g) => ({ from: g.id, title: g.title, next: g.next, what: '', steps: true, projects: true })));
  step = Math.min(NAMES.length - 1, x.step || 0);
  const keep = () => { try { localStorage.setItem(key, JSON.stringify({ ...x, step })); } catch { /* fine */ } }; const forget = () => { try { localStorage.removeItem(key); } catch { /* fine */ } };
  const along = () => x.goals.filter((g) => ['keep', 'rewrite'].includes(g.what) && g.title.trim()); const room = () => 5 - (d.now.all - d.now.goals.length) - along().length;
  const typed = (o, k, more = {}) => h('input', { type: 'text', value: o[k] || '', maxlength: 200, oninput: (e) => { o[k] = e.target.value; keep(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }, ...more });
  const card = h('section', { class: 'lg-card review-card new-year' });

  const lookBack = () => {
    const o = d.old; const tile = (name, v) => (v ? h('div', { class: 'stat-tile lg-inset' }, h('div', { class: 'label' }, name), h('div', { class: 'figure' }, String(v))) : null);
    const tiles = [tile('Things done', o.things), tile('Days with something done', o.days), tile('Pages read', o.pages)].filter(Boolean);
    return [h('h2', {}, `Your ${y - 1}`), o.word ? h('p', {}, 'Your word was ', h('b', {}, o.word), '.') : null, tiles.length ? h('div', { class: 'stat-tiles wide' }, tiles) : h('p', { class: 'muted' }, 'There isn’t much here yet. That’s fine: this is about what comes next.'),
      o.reached.length ? [h('h3', {}, 'You reached'), h('ul', { class: 'plain-list' }, o.reached.map((t) => h('li', { class: 'done' }, t)))] : null,
      o.habit ? h('p', { class: 'muted' }, `Your most kept habit: ${o.habit.name}, on ${plural(o.habit.n, 'day')}.`) : null, h('p', { class: 'small muted' }, `Everything from ${y - 1} stays where it is.`)];
  };
  const word = () => [h('h2', {}, `One word for ${y}`), h('p', { class: 'muted' }, 'Something to come back to when you have to choose. You’ll see it on the Year page and on Today.'), typed(x, 'word', { class: 'big-word', maxlength: 60, placeholder: 'Steady, bold, less…', 'aria-label': `My word for ${y}`, autofocus: true, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); go(1); } } })];
  const goals = () => {
    const row = (g) => { const o = d.old.open.find((v) => v.id === g.from); const name = g.what === 'rewrite' || !g.from ? typed(g, 'title', { 'aria-label': g.from ? `New words for “${o.title}”` : 'Goal' }) : h('b', {}, g.title);
      return h('div', { class: `item ny-goal ${g.what === 'drop' ? 'done' : ''}`, 'data-goal': g.from || g.id || '' }, h('span', { class: 'name' }, name, g.from && g.what !== 'drop' ? h('span', { class: 'label' }, [g.what === 'rewrite' && g.title !== o.title ? `Was “${o.title}”` : null, o.done ? `${o.done} done` : null, o.steps ? `${plural(o.steps, 'open step')} ${g.what ? 'come' : 'can come'} along`.replace(/^1 open step come/, '1 open step comes') : null, o.projects.length ? `with ${list(o.projects.map((p) => `“${p}”`))}` : null].filter(Boolean).join(', ')) : g.id ? h('span', { class: 'label' }, `Already in ${y}`) : null),
        g.from ? segmented({ label: `“${g.title}”`, options: [['keep', 'Keep'], ['rewrite', 'Rewrite'], ['drop', 'Let go']], value: g.what, onChange: (v) => { if (v !== 'drop' && !['keep', 'rewrite'].includes(g.what) && room() < 1) { toast('Five goals is the limit. Let one go first.', 4000); paint(); return; } if (g.what === 'rewrite' && v === 'keep') g.title = o.title; g.what = v; keep(); paint(v === 'rewrite' ? `[data-goal="${g.from}"] input` : null); } })
          : g.id ? null : iconButton('close', `Remove “${g.title || 'this goal'}”`, () => { x.goals.splice(x.goals.indexOf(g), 1); keep(); paint(); }, { class: 'icon-btn mini' })); };
    const add = h('input', { type: 'text', placeholder: x.goals.length ? 'Something new' : 'What would make it a good year?', 'aria-label': 'New goal', maxlength: 200, 'data-add': '1' });
    return [h('h2', {}, d.old.open.length ? `What comes along to ${y}?` : `What do you want from ${y}?`), h('p', { class: 'muted' }, d.old.open.length ? `Up to five. What you let go stays in ${y - 1}, exactly as it is.` : 'Up to five. One or two is often better.'), h('div', { class: 'items' }, x.goals.map(row)),
      room() > 0 ? h('form', { class: 'quick', onsubmit: (e) => { e.preventDefault(); const t = add.value.trim(); if (!t) return; x.goals.push({ title: t, next: '', what: 'keep' }); keep(); paint('[data-add]'); } }, add, h('button', { class: 'btn', type: 'submit' }, 'Add')) : h('p', { class: 'small muted' }, 'That’s five. Fewer goals get more of you.')];
  };
  const wheel = () => { const w = wheelPair({ scores: x.wheel || d.wheel, before: d.before, onSave: (v) => { x.wheel = v; keep(); } });
    return [h('h2', {}, 'Where do you stand today?'), h('p', { class: 'muted' }, 'Move only what you want to say something about. Leave it and nothing is saved.'), h('div', { class: 'wheel-pair' }, w.el, h('div', {}, w.list, w.sum))]; };
  const first = () => { const gs = along(); const min = d.today;
    return [h('h2', {}, gs.length ? 'The first small step for each' : `That’s ${y}, ready`), gs.length ? h('p', { class: 'muted' }, 'So small that you can start on any day. Give it a day and it’s on your plan.') : h('p', { class: 'muted' }, 'No goals is an answer too. You can add one on the Year page any time.'),
      h('div', { class: 'items' }, gs.map((g) => h('div', { class: 'item ny-step' }, h('span', { class: 'name' }, h('b', {}, g.title), typed(g, 'next', { placeholder: 'Find the number, open the folder…', 'aria-label': `First step for “${g.title}”` })), h('input', { type: 'date', min, value: g.day || '', 'aria-label': `Day for the first step of “${g.title}”`, onchange: (e) => { g.day = e.target.value; keep(); } }),
        gs.length > 1 ? h('button', { class: 'chip', type: 'button', 'aria-pressed': String(x.main === x.goals.indexOf(g)), onclick: () => { const i = x.goals.indexOf(g); x.main = x.main === i ? null : i; keep(); paint(); } }, 'Main') : null))),
      gs.length ? h('label', { class: 'row check-line', style: { marginTop: '14px' } }, h('input', { type: 'checkbox', class: 'switch', checked: x.map, onchange: (e) => { x.map = e.target.checked; keep(); } }), `Put them on my ${y} focus map too, to think further`) : null]; };
  const steps = [lookBack, word, goals, wheel, first];

  const save = act(async () => {
    const gs = along(); await life.saveNewYear({ word: x.word, wheel: x.wheel, map: x.map, goals: gs, main: gs.length === 1 ? 0 : gs.indexOf(x.goals[x.main]) });
    const was = JSON.stringify({ ...x, step }); forget(); location.hash = `#/life/year?y=${y}`;
    undoToast(`${y} is set up.`, async () => { await life.undoNewYear(); try { localStorage.setItem(key, was); } catch { /* fine */ } location.hash = '#/life/new-year'; });
  });
  function go(by) { const to = step + by; if (to < 0) return; if (to >= steps.length) { save(); return; } step = to; keep(); paint(); }
  function paint(focus = null) {
    if (gone) return; const undecided = step === 2 && x.goals.some((g) => g.from && !g.what);
    fill(card, h('div', { class: 'review-steps five-steps', role: 'group', 'aria-label': 'Steps' }, NAMES.map((n, i) => h('button', { type: 'button', class: i < step ? 'past' : '', 'aria-current': i === step ? 'step' : null, onclick: () => { step = i; keep(); paint(); } }, h('i', {}), h('span', { class: 'label' }, n)))), h('div', { class: 'review-body' }, steps[step]()),
      h('div', { class: 'actions' }, undecided ? h('span', { class: 'small muted', style: { marginRight: 'auto', alignSelf: 'center' } }, `What you don’t choose stays in ${y - 1}.`) : null, step ? h('button', { class: 'btn', type: 'button', onclick: () => go(-1) }, 'Back') : null, h('button', { class: 'btn primary', type: 'button', onclick: () => go(1) }, step === steps.length - 1 ? 'Finish' : 'Next')));
    (card.querySelector(focus || '.review-body [autofocus]') || card.querySelector('.actions .primary')).focus({ preventScroll: true });
  }
  view.append(h('div', { class: 'life review fills' }, pageHead(`Your ${y}`, 'About five minutes. Nothing is saved until you finish.', pill('Later', () => { keep(); location.hash = '#/life/home'; })), card));
  paint();
  return () => { gone = true; };
}

/** The card on Home, from 15 December to the end of January, until it's done or you say no. */
export function newYearCard(o) {
  if (!o) return null; let begun = false; try { begun = Boolean(localStorage.getItem(`newyear.${o.year}`)); } catch { /* fine */ }
  const when = o.days ? (o.days === 1 ? `${o.year} starts tomorrow` : `${o.year} is ${o.days} days away`) : `${o.year} is here`;
  return h('div', { class: 'lg-card ask-card ny-card' }, icon('year'), h('div', { class: 'grow' }, h('b', {}, `${when}.`), h('div', { class: 'small muted' }, begun ? 'You started setting it up. Your answers are still there.' : `Your word, which goals come along, and the first steps. About five minutes; ${o.year - 1} stays as it is.`)),
    h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await life.newYearNever(); undoToast('It won’t ask again. The Year page still has it.', () => life.newYearLater()); }) }, 'No thanks'), h('button', { class: 'btn small', type: 'button', onclick: act(() => life.newYearLater()) }, 'In a few days'), h('a', { class: 'btn small primary', href: '#/life/new-year' }, begun ? 'Continue' : `Set up ${o.year}`));
}
