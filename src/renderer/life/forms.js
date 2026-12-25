// The small forms of Life: a plan, a habit, how loudly it reminds you, and the preview of what a
// typed line was understood as.
import { h, fill, toast } from '../ui/dom.js';
import { sheet, segmented } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { cleanRule, describeRule, weekday } from '../../shared/recurrence.js';

export const reason = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
export const act = (fn) => async (...a) => { try { return await fn(...a); } catch (err) { toast(reason(err), 6000); return undefined; } };
export const field = (label, control, hint) => h('label', { class: 'f' }, h('span', {}, label), control, hint ? h('small', { class: 'muted' }, hint) : null);
export const LEVELS = [['quiet', 'Quiet', 'Shows in the app only'], ['nudge', 'Nudge', 'One notification with a sound'], ['nag', 'Nag', 'Repeats, louder each time, until it’s done or snoozed'], ['never', 'Never stop', 'The full alarm. It rings until you answer']];
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
export const nice = (date) => new Date(`${date}T12:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' });
export const loadText = (l) => { const about = (n) => howLong(Math.max(5, Math.round(n / 5) * 5)); return !l?.why ? '' : `About ${about(l.likely)} planned${l.unknown ? `, and ${l.unknown} more without a length` : ''}. ${l.why === 'time' ? (l.left ? `Until bed you have ${howLong(l.left)}.` : 'It’s past your bedtime.') : `On most days you finish under ${about(l.usual)}.`}`; };
export const howLong = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);

export function levelPick(value = 'quiet', { max = 4 } = {}) {
  const hint = h('small', { class: 'muted' });
  const say = (v) => { hint.textContent = LEVELS.find(([id]) => id === v)[2]; box.value = v; };
  const box = h('div', { class: 'f' });
  const seg = segmented({ label: 'How much it may annoy you', options: LEVELS.slice(0, max).map(([v, t]) => [v, t]), value, onChange: say });
  box.append(h('span', {}, 'How much it may annoy you'), seg, hint);
  say(value);
  return box;
}

/** After something is set to "Never stop": more than three and you'd start ignoring them all. */
export async function warnNever() {
  const { never } = await window.api.life.today();
  if (never > 3) await sheet((close) => [h('h2', {}, `${never} things now never stop ringing`), h('p', {}, 'With this many, you’ll start to ignore all of them, including your medicine. Keep “Never stop” for the few that truly can’t be missed.'), h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => close() }, 'I understand'))], { label: 'Too many alarms' });
}

/** Repeats: [select + details]. box.rule() gives the rule or null. */
export function repeatPick(rule, date, { times = false, none = 'Doesn’t repeat' } = {}) {
  const days = new Set(rule?.days?.length ? rule.days : [weekday(date)]);
  const every = h('input', { type: 'number', min: 1, max: 366, value: rule?.every || 1, 'aria-label': 'Every how many' });
  const count = h('input', { type: 'number', min: 1, max: 7, value: rule?.times || 3, 'aria-label': 'Times a week' });
  const kind = h('select', {}, [none && ['', none], ['daily', 'Every day'], ['weekly', 'On days of the week'], times ? ['times', 'Some times a week, any day'] : null, ['monthly', 'Every month'], ['yearly', 'Every year']].filter(Boolean).map(([v, t]) => h('option', { value: v, selected: v === (rule?.freq || '') }, t)));
  const more = h('div', { class: 'more' });
  const draw = () => {
    const unit = { daily: 'days', weekly: 'weeks', monthly: 'months', yearly: 'years' }[kind.value];
    fill(more, kind.value === 'weekly' ? h('div', { class: 'chips', style: { marginBottom: '8px' } }, DAYS.map(([d, t]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(days.has(d)), onclick: (e) => { days.has(d) ? days.delete(d) : days.add(d); e.currentTarget.setAttribute('aria-pressed', String(days.has(d))); } }, t))) : null,
      unit ? h('div', { class: 'row' }, 'Every', every, unit) : kind.value === 'times' ? h('div', { class: 'row' }, count, 'times a week') : null);
  };
  kind.addEventListener('change', draw); draw();
  return Object.assign(h('div', { class: 'f' }, h('span', {}, 'Repeats'), kind, more), { rule: () => (kind.value ? cleanRule({ freq: kind.value, every: Number(every.value), days: [...days], times: Number(count.value) }) : null) });
}

export const askScope = (verb) => sheet((close) => [h('h2', {}, `${verb} which ones?`), h('p', { class: 'muted' }, 'This plan repeats.'),
  h('div', { class: 'menu' }, [['one', 'Only this one'], ['following', 'This one and the ones after it'], ['all', 'All of them']].map(([v, t], i) => h('button', { type: 'button', autofocus: i === 0, onclick: () => close(v) }, t))),
  h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))], { label: `${verb} which ones?` });

export const undoToast = (text, undo) => toast([text, ' ', h('button', { class: 'btn small', type: 'button', style: { marginLeft: '10px' }, onclick: (e) => { e.currentTarget.closest('.toast').remove(); act(undo)(); } }, 'Undo')], 7000);

/** The notes linked to a plan or goal, and a button to write one. */
export function aboutRow(kind, id, title, close = () => {}) {
  const life = window.api.life; const box = h('div', { class: 'chips', style: { margin: '10px 0' } }); const go = (n) => { close(); location.hash = `#/life/notes?id=${n}`; };
  life.notesAbout(kind, id).then((xs) => fill(box, xs.map((n) => h('button', { class: 'chip', type: 'button', onclick: () => go(n.id) }, icon('notes'), ' ', n.title || n.preview || 'Untitled')), h('button', { class: 'chip', type: 'button', onclick: act(async () => go(await life.addNote({ title, link: { kind, id } }))) }, icon('plus'), ' Write a note'))).catch(() => {});
  return box;
}

/** Adds a plan (p = { date, time?, title? }) or changes one (p.id set). */
export function planForm(p) { // p.form: what the small panel already had in its fields
  const life = window.api.life; const isNew = !p.id; const f = { title: p.title || '', date: p.on || p.date, time: p.time || '', durationMin: p.durationMin, ...p.form };
  const title = h('input', { type: 'text', value: f.title, maxlength: 300, required: true, autofocus: true, autocomplete: 'off' });
  const date = h('input', { type: 'date', value: f.date, required: true }); const time = h('input', { type: 'time', value: f.time || '' });
  const long = h('select', {}, [['', 'Not set'], ...[15, 30, 45, 60, 75, 90, 120, 180, 240, 360, 480].concat(f.durationMin && ![15, 30, 45, 60, 75, 90, 120, 180, 240, 360, 480].includes(f.durationMin) ? [f.durationMin] : []).sort((a, b) => a - b).map((m) => [m, howLong(m)])].map(([v, t]) => h('option', { value: v, selected: v === (f.durationMin || '') }, t)));
  const repeat = repeatPick(p.rule, p.on || p.date); const until = h('input', { type: 'date', value: p.until || '' });
  const level = levelPick(p.annoy || 'quiet'); const notes = h('textarea', { maxlength: 5000, style: { minHeight: '56px' } }, p.notes || '');
  const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => {
    const save = async (e) => {
      e.preventDefault();
      try {
        const x = { title: title.value, date: date.value, time: time.value || null, durationMin: long.value ? Number(long.value) : null, rule: repeat.rule(), until: until.value || null, annoy: level.value, notes: notes.value };
        let id;
        if (isNew) id = await life.addPlan({ ...x, goalId: p.goalId });
        else {
          const old = { title: p.title, date: p.on, time: p.time, durationMin: p.durationMin, rule: p.rule, until: p.until, annoy: p.annoy, notes: p.notes || '' };
          const patch = Object.fromEntries(Object.entries(x).filter(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify(old[k] ?? null)));
          if (!Object.keys(patch).length) { close(); return; }
          const scope = p.repeats && !('rule' in patch) && !('until' in patch) ? await askScope('Change') : 'all';
          if (!scope) return;
          ({ id } = await life.editPlan(p.id, p.date, patch, scope));
        }
        close(id);
        if (x.annoy === 'never' && p.annoy !== 'never') warnNever();
      } catch (err) { msg.textContent = reason(err); msg.hidden = false; }
    };
    const remove = act(async () => {
      const scope = p.repeats ? await askScope('Delete') : 'all';
      if (!scope) return;
      const n = await life.removePlan(p.id, p.date, scope); close(true);
      undoToast('Deleted.', () => life.undo(n));
    });
    return h('form', { class: 'med-form', onsubmit: save }, h('h2', {}, isNew ? 'New plan' : 'Change this plan'), field('What', title),
      h('div', { class: 'two three' }, field('Day', date), field('Time', time), field('How long', long)), h('div', { class: 'two' }, repeat, field('Until (optional)', until)), level,
      h('details', { open: Boolean(p.notes) }, h('summary', {}, 'Details'), notes), isNew ? null : aboutRow('plan', p.id, p.title, close), msg,
      h('div', { class: 'actions' }, isNew ? null : h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: remove }, 'Delete'), h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Add' : 'Save')));
  }, { cls: 'wide', label: isNew ? 'New plan' : 'Change this plan' });
}

export function habitForm(x, today) {
  const life = window.api.life; const isNew = !x?.id;
  const name = h('input', { type: 'text', value: x?.name || '', maxlength: 120, required: true, autofocus: !x?.askSmall, autocomplete: 'off' });
  const repeat = repeatPick(x?.rule || { freq: 'daily', every: 1 }, today, { times: true, none: null });
  const at = h('input', { type: 'time', value: x?.remindAt || '' }); const level = levelPick(x?.annoy || 'quiet');
  const small = h('input', { type: 'text', value: x?.small || '', maxlength: 120, autocomplete: 'off', placeholder: 'One page, two minutes…', autofocus: Boolean(x?.askSmall) });
  const gym = h('input', { type: 'number', min: 1, max: 600, value: x?.gymMinutes || '', placeholder: '–' });
  const msg = h('p', { class: 'g-msg bad', role: 'alert', hidden: true });
  return sheet((close) => h('form', { class: 'med-form', onsubmit: async (e) => {
    e.preventDefault();
    try {
      const v = { name: name.value, rule: repeat.rule(), remindAt: at.value || null, annoy: level.value, gymMinutes: gym.value ? Number(gym.value) : null, small: small.value };
      if (isNew) await life.addHabit(v); else await life.editHabit(x.id, v);
      if (v.gymMinutes) await life.me({ gymTick: true }); // setting minutes here is the switch
      close(true);
      if (v.annoy === 'never' && x?.annoy !== 'never') warnNever();
    } catch (err) { msg.textContent = reason(err); msg.hidden = false; }
  } }, h('h2', {}, isNew ? 'New habit' : 'Change this habit'), field('Habit', name), repeat, h('div', { class: 'two' }, field('Remind me at', at), field('A smaller version (optional)', small, 'For hard days. It counts, and keeps your run going.')), level,
  h('details', { open: Boolean(x?.gymMinutes) }, h('summary', {}, 'Tick it by itself'), field('After this many minutes of training in Gym', gym, 'Leave it empty to always tick it yourself.')), msg,
  h('div', { class: 'actions' }, isNew ? null : h('button', { class: 'btn danger', type: 'button', style: { marginRight: 'auto' }, onclick: act(async () => { await life.archiveHabit(x.id); close(true); undoToast('Removed. Its history is kept.', () => life.archiveHabit(x.id, false)); }) }, 'Remove'),
    h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Add' : 'Save'))), { cls: 'wide', label: 'Habit' });
}

const KINDS = [['plan', 'Plan'], ['repeat', 'Repeating plan'], ['habit', 'Habit'], ['medicine', 'Medicine (draft)'], ['list', 'The List']];

/** One understood line, with everything editable. row.item() gives what will be saved. */
export function captureRow(r, { onRemove } = {}) {
  const x = { ...r };
  const title = h('input', { type: 'text', class: 'grow', value: x.title, 'aria-label': 'What', maxlength: 300, oninput: (e) => { x.title = e.target.value; } });
  const kind = h('select', { 'aria-label': `Kind of “${x.title}”`, onchange: (e) => { x.kind = e.target.value; if (x.kind === 'repeat' && !x.rule) x.rule = { freq: 'weekly', every: 1, days: [weekday(x.date)] }; draw(); } }, KINDS.map(([v, t]) => h('option', { value: v, selected: v === x.kind }, t)));
  const details = h('div', { class: 'cap-details' });
  let repeat = null;
  function draw() {
    const date = h('input', { type: 'date', value: x.date, 'aria-label': 'Day', onchange: (e) => { x.date = e.target.value || x.date; } });
    const time = h('input', { type: 'time', value: x.time || '', 'aria-label': 'Time', onchange: (e) => { x.time = e.target.value || null; } });
    const long = h('input', { type: 'number', min: 5, max: 1440, step: 5, value: x.durationMin || '', placeholder: '–', 'aria-label': 'Minutes', onchange: (e) => { x.durationMin = e.target.value ? Number(e.target.value) : null; } });
    repeat = ['repeat', 'habit'].includes(x.kind) ? repeatPick(x.rule?.freq === 'hours' ? null : x.rule || { freq: 'daily', every: 1 }, x.date, { times: x.kind === 'habit', none: null }) : null;
    fill(details, x.kind === 'plan' || x.kind === 'repeat' ? h('div', { class: 'row' }, date, time, long, h('span', { class: 'small muted' }, 'min')) : null, repeat,
      x.kind === 'medicine' ? h('p', { class: 'small muted', style: { margin: 0 } }, [x.medicine?.strength, x.medicine?.amount, x.rule ? describeRule(x.rule, x.date) : null, x.medicine?.times?.join(', ') || x.time, x.medicine?.instructions].filter(Boolean).join(' · ') || 'No details found.', ' It’s saved as a draft and doesn’t ring until you check it in Meds.') : null);
  }
  draw();
  return Object.assign(h('div', { class: `cap-row ${x.unsure?.length ? 'unsure' : ''}` }, h('div', { class: 'row' }, kind, title, onRemove ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Leave out “${x.title}”`, onclick: onRemove }, icon('close')) : null),
    x.unsure?.length ? h('p', { class: 'ask' }, 'Please check: ', x.unsure.join(' ')) : null, details),
  { item: () => ({ ...x, rule: repeat ? repeat.rule() : x.rule }) });
}

export const savedText = (n) => { const part = (k, one, many) => (n[k] ? `${n[k]} ${n[k] === 1 ? one : many}` : null); return `Saved: ${[part('plan', 'plan', 'plans'), part('repeat', 'repeating plan', 'repeating plans'), part('habit', 'habit', 'habits'), part('list', 'thing on The List', 'things on The List'), part('medicine', 'medicine draft. Check it in Meds', 'medicine drafts. Check them in Meds')].filter(Boolean).join(', ')}.`; };

/** The preview for a brain dump. Resolves true once saved. */
export function sortSheet(items) {
  return sheet((close) => {
    const list = h('div', { class: 'cap-list' });
    const rows = items.map((r) => { const el = captureRow(r, { onRemove: () => { rows.splice(rows.indexOf(el), 1); el.remove(); if (!rows.length) close(); } }); return el; });
    list.append(...rows);
    const doubts = items.filter((r) => r.unsure?.length).length;
    return h('form', { onsubmit: act(async (e) => { e.preventDefault(); const r = await window.api.life.save(rows.map((x) => x.item())); close(true); toast(savedText(r.n), 5000); }) },
      h('h2', {}, 'Is this right?'), h('p', { class: 'muted' }, doubts ? `Nothing is saved yet. ${doubts === 1 ? 'One line needs' : `${doubts} lines need`} a look.` : 'Nothing is saved yet. Change anything you like.'), list,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Back'), h('button', { class: 'btn primary', type: 'submit', autofocus: true }, 'Save all')));
  }, { cls: 'wide', label: 'Check before saving' });
}
